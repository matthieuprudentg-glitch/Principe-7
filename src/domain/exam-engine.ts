import type { Clock } from './clock.js';
import { OFFICIAL_EXAM_CONFIG } from './config/exam-config.js';
import { ALL_CHAPTERS, isAnswerCorrect } from './state-factory.js';
import type { ActiveExamState, ExamMode, ExamResultDetail } from './types/exam.js';
import type { ChapterNumber, KLevel, Language, Question } from './types/question.js';
import type { ExamAttemptSummary } from './types/progress.js';

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Selects questions for an official shuffled mock exam respecting:
 * - Chapter quotas: [8, 6, 4, 11, 9, 2]
 * - K-level quotas: [8 K1, 24 K2, 8 K3]
 * - Avoids questions from the last 2 completed exams whenever the bank allows it.
 * Falls back gracefully if the current question bank is smaller than full quotas.
 */
export function selectOfficialShuffledQuestions(
  allQuestions: readonly Question[],
  examHistory: readonly ExamAttemptSummary[],
  rng: () => number = Math.random
): Question[] {
  const recentExams = [...examHistory]
    .sort((a, b) => b.finishedAtMs - a.finishedAtMs)
    .slice(0, OFFICIAL_EXAM_CONFIG.avoidLastExamsCount);

  const recentQuestionIds = new Set<string>();
  for (const exam of recentExams) {
    for (const qId of exam.questionIds) {
      recentQuestionIds.add(qId);
    }
  }

  const remainingChapter: Record<ChapterNumber, number> = {
    ...OFFICIAL_EXAM_CONFIG.chapterDistribution,
  };
  const remainingK: Record<KLevel, number> = { ...OFFICIAL_EXAM_CONFIG.kLevelDistribution };
  const selected: Question[] = [];
  const selectedIds = new Set<string>();

  const sortFreshFirst = (pool: Question[]): Question[] => [
    ...shuffleArray(
      pool.filter((q) => !selectedIds.has(q.id) && !recentQuestionIds.has(q.id)),
      rng
    ),
    ...shuffleArray(
      pool.filter((q) => !selectedIds.has(q.id) && recentQuestionIds.has(q.id)),
      rng
    ),
  ];

  const takeQuestion = (q: Question): void => {
    selected.push(q);
    selectedIds.add(q.id);
    remainingChapter[q.chapitre] = Math.max(0, remainingChapter[q.chapitre] - 1);
    remainingK[q.niveau] = Math.max(0, remainingK[q.niveau] - 1);
  };

  // Phase 1: Pick constrained K-levels first (K3 -> K1 -> K2) using round-robin across chapters
  // that have remaining chapter quota and available questions of that K-level.
  // Round-robin ensures no early chapter starves later chapters of their K1/K3 slots.
  const kOrder: KLevel[] = ['K3', 'K1', 'K2'];
  for (const kLevel of kOrder) {
    const chapterPools = new Map<ChapterNumber, Question[]>();
    for (const ch of ALL_CHAPTERS) {
      chapterPools.set(
        ch,
        sortFreshFirst(allQuestions.filter((q) => q.chapitre === ch && q.niveau === kLevel))
      );
    }

    let madeProgress = true;
    while (remainingK[kLevel] > 0 && madeProgress) {
      madeProgress = false;
      for (const ch of ALL_CHAPTERS) {
        if (remainingK[kLevel] <= 0) break;
        if (remainingChapter[ch] <= 0) continue;
        const pool = chapterPools.get(ch);
        if (!pool || pool.length === 0) continue;

        // Avoid taking a K1/K3 if this chapter still needs space for already-guaranteed K2?
        // Since K3 and K1 are smaller quotas (8 each), round-robin balances them cleanly.
        const nextQ = pool.shift();
        if (nextQ && !selectedIds.has(nextQ.id)) {
          takeQuestion(nextQ);
          madeProgress = true;
        }
      }
    }
  }

  // Phase 2: Fill any remaining chapter quotas (in case the bank lacks a specific K-level)
  for (const ch of ALL_CHAPTERS) {
    if (remainingChapter[ch] <= 0) continue;
    const pool = sortFreshFirst(allQuestions.filter((q) => q.chapitre === ch));
    for (const q of pool) {
      if (remainingChapter[ch] <= 0) break;
      takeQuestion(q);
    }
  }

  // Phase 3: Backfill up to totalQuestions if some chapters had fewer questions than their quota
  if (selected.length < OFFICIAL_EXAM_CONFIG.totalQuestions) {
    const rest = sortFreshFirst(allQuestions.filter((q) => !selectedIds.has(q.id)));
    for (const q of rest) {
      if (selected.length >= OFFICIAL_EXAM_CONFIG.totalQuestions) break;
      takeQuestion(q);
    }
  }

  return shuffleArray(selected, rng);
}

export interface CreateExamParams {
  allQuestions: readonly Question[];
  examHistory: readonly ExamAttemptSummary[];
  language: Language;
  mode: ExamMode;
  seriesName?: string | null;
  heartsEnabled?: boolean;
  clock: Clock;
  rng?: () => number;
}

export function createActiveExam(params: CreateExamParams): ActiveExamState {
  const {
    allQuestions,
    examHistory,
    language,
    mode,
    seriesName = null,
    heartsEnabled = false,
    clock,
    rng = Math.random,
  } = params;

  let chosen: Question[];
  if (mode === 'official_series' && seriesName) {
    chosen = allQuestions.filter((q) => q.serie_officielle === seriesName);
  } else {
    chosen = selectOfficialShuffledQuestions(allQuestions, examHistory, rng);
  }

  const optionOrder: Record<string, string[]> = {};
  for (const q of chosen) {
    optionOrder[q.id] = shuffleArray(
      q.options.map((o) => o.id),
      rng
    );
  }

  const now = clock.nowMs();
  const durationMinutes = OFFICIAL_EXAM_CONFIG.durationMinutes[language];

  return {
    id: `exam-${now}-${Math.floor(rng() * 10000)}`,
    language,
    mode,
    seriesName: mode === 'official_series' ? seriesName : null,
    heartsEnabled,
    heartsRemaining: heartsEnabled ? 3 : 0,
    startedAtMs: now,
    durationMs: durationMinutes * 60_000,
    questionIds: chosen.map((q) => q.id),
    optionOrder,
    answers: {},
    flagged: [],
    eliminated: {},
    currentIndex: 0,
    finished: false,
    finishedAtMs: null,
  };
}

/**
 * Computes remaining milliseconds based on real wall-clock time (survives app close/reload).
 */
export function getExamRemainingMs(exam: ActiveExamState, clock: Clock): number {
  if (exam.finished) return 0;
  const elapsed = Math.max(0, clock.nowMs() - exam.startedAtMs);
  return Math.max(0, exam.durationMs - elapsed);
}

export function isExamTimedOut(exam: ActiveExamState, clock: Clock): boolean {
  return !exam.finished && getExamRemainingMs(exam, clock) === 0;
}

/**
 * One-click toggle to visually strike through / restore an option as eliminated.
 */
export function toggleEliminatedOption(
  exam: ActiveExamState,
  questionId: string,
  optionId: string
): ActiveExamState {
  const current = exam.eliminated[questionId] ?? [];
  const exists = current.includes(optionId);
  const next = exists ? current.filter((id) => id !== optionId) : [...current, optionId];

  return {
    ...exam,
    eliminated: {
      ...exam.eliminated,
      [questionId]: next,
    },
  };
}

export function toggleFlaggedQuestion(exam: ActiveExamState, questionId: string): ActiveExamState {
  const exists = exam.flagged.includes(questionId);
  return {
    ...exam,
    flagged: exists ? exam.flagged.filter((id) => id !== questionId) : [...exam.flagged, questionId],
  };
}

export function setExamAnswer(
  exam: ActiveExamState,
  question: Question,
  optionId: string
): ActiveExamState {
  const current = exam.answers[question.id] ?? [];
  let next: string[];

  if (question.type === 'choix_unique') {
    next = [optionId];
  } else {
    next = current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId];
  }

  return {
    ...exam,
    answers: {
      ...exam.answers,
      [question.id]: next,
    },
  };
}

export function gradeExam(
  exam: ActiveExamState,
  allQuestions: readonly Question[],
  clock: Clock
): { finishedExam: ActiveExamState; detail: ExamResultDetail; summary: ExamAttemptSummary } {
  const questionMap = new Map(allQuestions.map((q) => [q.id, q]));
  const chapterScores: Record<ChapterNumber, { correct: number; total: number }> = {
    1: { correct: 0, total: 0 },
    2: { correct: 0, total: 0 },
    3: { correct: 0, total: 0 },
    4: { correct: 0, total: 0 },
    5: { correct: 0, total: 0 },
    6: { correct: 0, total: 0 },
  };

  let score = 0;
  const questionResults: ExamResultDetail['questionResults'] = [];

  for (const qId of exam.questionIds) {
    const q = questionMap.get(qId);
    if (!q) continue;
    const selectedIds = exam.answers[qId] ?? [];
    const correct = isAnswerCorrect(selectedIds, q.bonnes_reponses);
    chapterScores[q.chapitre].total += 1;
    if (correct) {
      score += OFFICIAL_EXAM_CONFIG.pointsPerQuestion;
      chapterScores[q.chapitre].correct += 1;
    }
    questionResults.push({
      questionId: qId,
      selectedIds,
      correctIds: q.bonnes_reponses,
      isCorrect: correct,
    });
  }

  const totalQuestions = questionResults.length;
  // Proportional passing threshold if bank has < 40 questions in early test mode, exact 26/40 otherwise
  const passingScore =
    totalQuestions === OFFICIAL_EXAM_CONFIG.totalQuestions
      ? OFFICIAL_EXAM_CONFIG.passingScore
      : Math.ceil(totalQuestions * 0.65);

  const passed = score >= passingScore;
  const finishedAtMs = exam.finishedAtMs ?? clock.nowMs();
  const durationUsedMs = Math.min(exam.durationMs, Math.max(0, finishedAtMs - exam.startedAtMs));

  const finishedExam: ActiveExamState = {
    ...exam,
    finished: true,
    finishedAtMs,
  };

  const summary: ExamAttemptSummary = {
    id: exam.id,
    startedAtMs: exam.startedAtMs,
    finishedAtMs,
    language: exam.language,
    mode: exam.mode,
    seriesName: exam.seriesName,
    questionIds: [...exam.questionIds],
    score,
    totalQuestions,
    passed,
    chapterScores,
  };

  return {
    finishedExam,
    detail: {
      score,
      totalQuestions,
      passed,
      passingScore,
      durationUsedMs,
      chapterScores,
      questionResults,
    },
    summary,
  };
}
