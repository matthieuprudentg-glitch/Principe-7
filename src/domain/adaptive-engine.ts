import { diffDateKeys, type Clock } from './clock.js';
import { LEARNING_OBJECTIVES } from './config/syllabus-meta.js';
import { getDuePileItems } from './spaced-repetition.js';
import type { ChapterNumber, KLevel, Question } from './types/question.js';
import type { QuestionProgress, UserProgressState } from './types/progress.js';

export interface MasteryScore {
  id: string;
  /** 0..100 score combining recent accuracy, guess penalty, and recency decay. */
  score: number;
  answeredCount: number;
  totalQuestions: number;
  masteredCount: number;
  lastAnsweredAtMs: number | null;
}

export interface AdaptiveProfile {
  byChapter: Record<ChapterNumber, MasteryScore>;
  byObjective: Record<string, MasteryScore>;
  byKLevel: Record<KLevel, MasteryScore>;
  weakestObjectives: MasteryScore[];
  strongestObjectives: MasteryScore[];
}

export function isQuestionMastered(progress: QuestionProgress | undefined): boolean {
  if (!progress) return false;
  return progress.lastCorrect && !progress.lastGuessed;
}

/**
 * Computes a 0..100 score for a single question based on:
 * - Recent attempts accuracy (last 5 attempts)
 * - Penalty for "J'ai deviné" answers (worth 0.35 instead of 1.0)
 * - Mild recency decay after 14 days without review (up to -15 pts over 60 days)
 */
export function computeQuestionStrength(
  progress: QuestionProgress | undefined,
  clock: Clock
): number {
  if (!progress || progress.totalAttempts === 0) return 0;

  const recent = progress.recentAttempts.slice(-5);
  let weightedSum = 0;
  let weightTotal = 0;

  recent.forEach((attempt, idx) => {
    const recencyWeight = idx + 1; // more recent attempts weigh slightly more
    weightTotal += recencyWeight;
    if (attempt.isCorrect) {
      weightedSum += recencyWeight * (attempt.guessed ? 0.35 : 1);
    }
  });

  const baseScore = weightTotal > 0 ? (weightedSum / weightTotal) * 100 : 0;

  const todayKey = clock.localDateKey();
  const lastKey = clock.localDateKey(progress.lastAnsweredAtMs);
  const daysSince = Math.max(0, diffDateKeys(lastKey, todayKey));
  const decay = daysSince <= 14 ? 0 : Math.min(15, ((daysSince - 14) / 46) * 15);

  return Math.max(0, Math.round(baseScore - decay));
}

function aggregateGroup(
  id: string,
  groupQuestions: readonly Question[],
  progressMap: Record<string, QuestionProgress>,
  clock: Clock
): MasteryScore {
  const totalQuestions = groupQuestions.length;
  let answeredCount = 0;
  let masteredCount = 0;
  let strengthSum = 0;
  let lastAnsweredAtMs: number | null = null;

  for (const q of groupQuestions) {
    const p = progressMap[q.id];
    if (p && p.totalAttempts > 0) {
      answeredCount += 1;
      strengthSum += computeQuestionStrength(p, clock);
      if (isQuestionMastered(p)) masteredCount += 1;
      if (lastAnsweredAtMs === null || p.lastAnsweredAtMs > lastAnsweredAtMs) {
        lastAnsweredAtMs = p.lastAnsweredAtMs;
      }
    }
  }

  // Score reflects both accuracy on answered items and coverage of the group
  const avgAnswered = answeredCount > 0 ? strengthSum / answeredCount : 0;
  const coverageFactor = totalQuestions > 0 ? answeredCount / totalQuestions : 0;
  const score = Math.round(avgAnswered * (0.65 + 0.35 * coverageFactor));

  return {
    id,
    score,
    answeredCount,
    totalQuestions,
    masteredCount,
    lastAnsweredAtMs,
  };
}

export function computeAdaptiveProfile(
  questions: readonly Question[],
  state: UserProgressState,
  clock: Clock
): AdaptiveProfile {
  const byChapter = {} as Record<ChapterNumber, MasteryScore>;
  for (const ch of [1, 2, 3, 4, 5, 6] as ChapterNumber[]) {
    const chQuestions = questions.filter((q) => q.chapitre === ch);
    byChapter[ch] = aggregateGroup(String(ch), chQuestions, state.questions, clock);
  }

  const byKLevel = {} as Record<KLevel, MasteryScore>;
  for (const k of ['K1', 'K2', 'K3'] as KLevel[]) {
    const kQuestions = questions.filter((q) => q.niveau === k);
    byKLevel[k] = aggregateGroup(k, kQuestions, state.questions, clock);
  }

  const byObjective: Record<string, MasteryScore> = {};
  for (const lo of LEARNING_OBJECTIVES) {
    const loQuestions = questions.filter((q) => q.objectif === lo.id);
    byObjective[lo.id] = aggregateGroup(lo.id, loQuestions, state.questions, clock);
  }

  // Top 3 weakest & top 3 strongest among objectives that have at least 1 question in the bank
  const populatedObjectives = Object.values(byObjective).filter((m) => m.totalQuestions > 0);
  const answeredObjectives = populatedObjectives.filter((m) => m.answeredCount > 0);

  const weakestSource = answeredObjectives.length >= 3 ? answeredObjectives : populatedObjectives;
  const weakestObjectives = [...weakestSource]
    .sort((a, b) => a.score - b.score || a.answeredCount - b.answeredCount || a.id.localeCompare(b.id))
    .slice(0, 3);

  const strongestObjectives = [...answeredObjectives]
    .sort((a, b) => b.score - a.score || b.masteredCount - a.masteredCount || a.id.localeCompare(b.id))
    .slice(0, 3);

  return {
    byChapter,
    byObjective,
    byKLevel,
    weakestObjectives,
    strongestObjectives,
  };
}

export interface AdaptiveSessionOptions {
  count: number;
  /** Optional deterministic RNG for tests (defaults to Math.random). */
  rng?: () => number;
}

/**
 * Composes an adaptive session (Session du jour or Express "avion") with exact target weights:
 * - Priority 1 (~40%): Due errors from spaced-repetition pile
 * - Priority 2 (~40%): Unseen or fragile questions from weakest objectives / K-levels
 * - Priority 3 (~20%): Consolidation questions from oldest strong/mastered areas
 * Backfills cleanly from remaining pools if any bucket has fewer questions than its target.
 */
export function buildAdaptiveSession(
  questions: readonly Question[],
  state: UserProgressState,
  clock: Clock,
  options: AdaptiveSessionOptions
): Question[] {
  const { count } = options;
  if (count <= 0 || questions.length === 0) return [];

  const targetCount = Math.min(count, questions.length);
  const questionMap = new Map(questions.map((q) => [q.id, q]));
  const profile = computeAdaptiveProfile(questions, state, clock);

  const dueCountTarget = Math.round(targetCount * 0.4);
  const weakCountTarget = Math.round(targetCount * 0.4);
  const strongCountTarget = Math.max(0, targetCount - dueCountTarget - weakCountTarget);

  const selectedIds = new Set<string>();
  const result: Question[] = [];

  const pick = (q: Question | undefined): boolean => {
    if (!q || selectedIds.has(q.id) || result.length >= targetCount) return false;
    selectedIds.add(q.id);
    result.push(q);
    return true;
  };

  // Priority 1 (~40%): Due errors from spaced repetition
  const dueEntries = getDuePileItems(state.questionPile, clock);
  let pickedDue = 0;
  for (const entry of dueEntries) {
    if (pickedDue >= dueCountTarget) break;
    if (pick(questionMap.get(entry.itemId))) {
      pickedDue += 1;
    }
  }

  // Priority 2 (~40%): Unseen or fragile questions from weakest objectives & K-levels
  const weakCandidates = [...questions]
    .filter((q) => !selectedIds.has(q.id))
    .map((q) => {
      const p = state.questions[q.id];
      const qStrength = computeQuestionStrength(p, clock);
      const loScore = profile.byObjective[q.objectif]?.score ?? 0;
      const kScore = profile.byKLevel[q.niveau]?.score ?? 0;
      const unseenBonus = !p ? -20 : 0; // prioritize unseen or fragile
      const weaknessRank = loScore * 0.5 + kScore * 0.25 + qStrength * 0.25 + unseenBonus;
      return { q, weaknessRank };
    })
    .sort((a, b) => a.weaknessRank - b.weaknessRank || a.q.id.localeCompare(b.q.id));

  let pickedWeak = 0;
  for (const item of weakCandidates) {
    if (pickedWeak >= weakCountTarget) break;
    if (pick(item.q)) {
      pickedWeak += 1;
    }
  }

  // Priority 3 (~20%): Consolidation from oldest strong/mastered questions
  const strongCandidates = [...questions]
    .filter((q) => !selectedIds.has(q.id))
    .filter((q) => isQuestionMastered(state.questions[q.id]))
    .sort((a, b) => {
      const aTime = state.questions[a.id]?.lastAnsweredAtMs ?? 0;
      const bTime = state.questions[b.id]?.lastAnsweredAtMs ?? 0;
      return aTime - bTime || a.id.localeCompare(b.id); // oldest first
    });

  let pickedStrong = 0;
  for (const q of strongCandidates) {
    if (pickedStrong >= strongCountTarget) break;
    if (pick(q)) {
      pickedStrong += 1;
    }
  }

  // Backfill if any bucket was short (e.g. brand-new user with 0 errors and 0 mastered)
  if (result.length < targetCount) {
    for (const item of weakCandidates) {
      if (result.length >= targetCount) break;
      pick(item.q);
    }
  }

  if (result.length < targetCount) {
    for (const q of questions) {
      if (result.length >= targetCount) break;
      pick(q);
    }
  }

  return result;
}
