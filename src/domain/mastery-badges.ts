import { addDaysToDateKey, diffDateKeys, type Clock } from './clock.js';
import { CHAPTER_WEIGHTS } from './config/exam-config.js';
import { LEARNING_OBJECTIVES } from './config/syllabus-meta.js';
import { isQuestionMastered } from './adaptive-engine.js';
import { ALL_CHAPTERS } from './state-factory.js';
import type { ChapterNumber, Question } from './types/question.js';
import type { BadgeTier, ChapterBadgeState, UserProgressState } from './types/progress.js';

const TIER_RANK: Record<BadgeTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function maxBadgeTier(a: BadgeTier, b: BadgeTier): BadgeTier {
  return TIER_RANK[a] >= TIER_RANK[b] ? a : b;
}

/**
 * Chapter badge thresholds:
 * - Bronze: >= 40% mastered
 * - Silver: >= 70% mastered
 * - Gold: >= 90% mastered AND chapter exam of min(20, chapterQuestions.length) passed at >= 85%
 * Earned badges stay acquired, but become tarnished if current mastery drops below the earned tier.
 */
export function computeChapterBadge(
  chapter: ChapterNumber,
  questions: readonly Question[],
  state: UserProgressState
): ChapterBadgeState {
  const chQuestions = questions.filter((q) => q.chapitre === chapter);
  const total = chQuestions.length;
  const mastered = chQuestions.filter((q) => isQuestionMastered(state.questions[q.id])).length;
  const masteryRatio = total > 0 ? mastered / total : 0;
  const goldExamPassed = state.chapterGoldExamsPassed[chapter] === true;

  let currentTier: BadgeTier = 'none';
  if (masteryRatio >= 0.9 && goldExamPassed) {
    currentTier = 'gold';
  } else if (masteryRatio >= 0.7) {
    currentTier = 'silver';
  } else if (masteryRatio >= 0.4) {
    currentTier = 'bronze';
  }

  const highestTierEarned = maxBadgeTier(state.highestChapterBadge[chapter], currentTier);
  const tarnished = TIER_RANK[currentTier] < TIER_RANK[highestTierEarned];

  return {
    chapter,
    highestTierEarned,
    currentTier,
    tarnished,
    masteryRatio,
    goldExamPassed,
  };
}

export function computeAllChapterBadges(
  questions: readonly Question[],
  state: UserProgressState
): ChapterBadgeState[] {
  return ALL_CHAPTERS.map((ch) => computeChapterBadge(ch, questions, state));
}

export function getGoldExamQuestionCount(chapterQuestionCount: number): number {
  return Math.min(20, chapterQuestionCount);
}

export function isGoldExamPassed(correctCount: number, totalCount: number): boolean {
  if (totalCount <= 0) return false;
  return correctCount / totalCount >= 0.85;
}

export type MosaicCellStatus = 'unseen' | 'fragile' | 'progressing' | 'mastered';

export interface MosaicCell {
  objectiveId: string;
  chapter: ChapterNumber;
  kLevel: 'K1' | 'K2' | 'K3';
  titleFr: string;
  titleEn: string;
  totalQuestions: number;
  answeredQuestions: number;
  masteredQuestions: number;
  masteryRatio: number;
  status: MosaicCellStatus;
}

/**
 * Produces the 64-cell mosaic (one per official v4.0.1 Learning Objective).
 */
export function computeObjectiveMosaic(
  questions: readonly Question[],
  state: UserProgressState
): MosaicCell[] {
  return LEARNING_OBJECTIVES.map((lo) => {
    const loQuestions = questions.filter((q) => q.objectif === lo.id);
    const totalQuestions = loQuestions.length;
    let answeredQuestions = 0;
    let masteredQuestions = 0;

    for (const q of loQuestions) {
      const p = state.questions[q.id];
      if (p && p.totalAttempts > 0) {
        answeredQuestions += 1;
        if (isQuestionMastered(p)) masteredQuestions += 1;
      }
    }

    const masteryRatio = totalQuestions > 0 ? masteredQuestions / totalQuestions : 0;
    let status: MosaicCellStatus = 'unseen';
    if (answeredQuestions > 0) {
      if (masteryRatio >= 0.8) status = 'mastered';
      else if (masteryRatio >= 0.45) status = 'progressing';
      else status = 'fragile';
    }

    return {
      objectiveId: lo.id,
      chapter: lo.chapter,
      kLevel: lo.kLevel,
      titleFr: lo.titleFr,
      titleEn: lo.titleEn,
      totalQuestions,
      answeredQuestions,
      masteredQuestions,
      masteryRatio,
      status,
    };
  });
}

export interface ExamReadinessReport {
  score: number; // 0..100
  weightedChapterMastery: number; // 0..100
  recentExamsAverage: number | null; // 0..100
  recentExamsCount: number;
  statusLabel: 'en_construction' | 'proche' | 'solide';
  explanationFr: string;
}

/**
 * Exam readiness indicator combining:
 * - Weighted chapter mastery (official ISTQB chapter weights: 8/6/4/11/9/2) -> 60% weight (or 100% if no mock exam taken yet)
 * - Average of the last 3 mock exams -> 40% weight
 * Explicitly explains the formula and never presents it as a guarantee.
 */
export function computeExamReadiness(
  questions: readonly Question[],
  state: UserProgressState
): ExamReadinessReport {
  let weightedMastery = 0;
  for (const ch of ALL_CHAPTERS) {
    const chQuestions = questions.filter((q) => q.chapitre === ch);
    const mastered = chQuestions.filter((q) => isQuestionMastered(state.questions[q.id])).length;
    const ratio = chQuestions.length > 0 ? mastered / chQuestions.length : 0;
    weightedMastery += ratio * CHAPTER_WEIGHTS[ch];
  }
  const weightedChapterMastery = Math.round(weightedMastery * 100);

  const recentExams = [...state.examHistory]
    .sort((a, b) => b.finishedAtMs - a.finishedAtMs)
    .slice(0, 3);

  const recentExamsCount = recentExams.length;
  const recentExamsAverage =
    recentExamsCount > 0
      ? Math.round(
          (recentExams.reduce((acc, e) => acc + e.score / Math.max(1, e.totalQuestions), 0) /
            recentExamsCount) *
            100
        )
      : null;

  const score =
    recentExamsAverage === null
      ? Math.round(weightedChapterMastery * 0.6) // caps until at least 1 mock exam is completed
      : Math.round(weightedChapterMastery * 0.6 + recentExamsAverage * 0.4);

  const statusLabel: ExamReadinessReport['statusLabel'] =
    score >= 75 && recentExamsCount >= 2 ? 'solide' : score >= 55 ? 'proche' : 'en_construction';

  const explanationFr =
    recentExamsAverage === null
      ? `Calcul basé à 60 % sur ta maîtrise pondérée par chapitre (${weightedChapterMastery} %) et à 40 % sur tes 3 derniers examens blancs (aucun réalisé pour le moment). Cet indicateur est un repère personnel, pas une garantie de réussite.`
      : `Calcul basé à 60 % sur ta maîtrise pondérée par chapitre (${weightedChapterMastery} %) et à 40 % sur la moyenne de tes ${recentExamsCount} dernier(s) examen(s) blanc(s) (${recentExamsAverage} %). Cet indicateur est un repère personnel, pas une garantie de réussite.`;

  return {
    score,
    weightedChapterMastery,
    recentExamsAverage,
    recentExamsCount,
    statusLabel,
    explanationFr,
  };
}

export interface WeekComparison {
  currentWeekAnswers: number;
  previousWeekAnswers: number;
  currentWeekValidatedDays: number;
  previousWeekValidatedDays: number;
  deltaAnswers: number;
}

export function computeWeekComparison(state: UserProgressState, clock: Clock): WeekComparison {
  const todayKey = clock.localDateKey();
  let currentWeekAnswers = 0;
  let previousWeekAnswers = 0;
  let currentWeekValidatedDays = 0;
  let previousWeekValidatedDays = 0;

  for (let i = 0; i < 7; i += 1) {
    const curKey = addDaysToDateKey(todayKey, -i);
    const prevKey = addDaysToDateKey(todayKey, -(i + 7));
    const curAct = state.dailyActivity[curKey];
    const prevAct = state.dailyActivity[prevKey];

    if (curAct) {
      currentWeekAnswers += curAct.answersCount;
      if (curAct.validated) currentWeekValidatedDays += 1;
    }
    if (prevAct) {
      previousWeekAnswers += prevAct.answersCount;
      if (prevAct.validated) previousWeekValidatedDays += 1;
    }
  }

  return {
    currentWeekAnswers,
    previousWeekAnswers,
    currentWeekValidatedDays,
    previousWeekValidatedDays,
    deltaAnswers: currentWeekAnswers - previousWeekAnswers,
  };
}

export interface ExamCountdown {
  examDate: string;
  daysRemaining: number;
  unmasteredQuestions: number;
  recommendedDailyPace: number;
}

export function computeExamCountdown(
  questions: readonly Question[],
  state: UserProgressState,
  clock: Clock
): ExamCountdown | null {
  const examDate = state.settings.examDate;
  if (!examDate) return null;

  const todayKey = clock.localDateKey();
  const daysRemaining = diffDateKeys(todayKey, examDate);
  const unmasteredQuestions = questions.filter((q) => !isQuestionMastered(state.questions[q.id])).length;

  const effectiveDays = Math.max(1, daysRemaining);
  // Recommend covering unmastered questions plus a 30% review margin
  const recommendedDailyPace = Math.max(
    10,
    Math.ceil((unmasteredQuestions * 1.3) / effectiveDays)
  );

  return {
    examDate,
    daysRemaining,
    unmasteredQuestions,
    recommendedDailyPace,
  };
}
