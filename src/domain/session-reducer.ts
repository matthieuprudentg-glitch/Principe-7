import type { Clock } from './clock.js';
import { computeAllChapterBadges, isGoldExamPassed } from './mastery-badges.js';
import {
  addOrResetToErrorPile,
  advanceSrsOnCorrect,
  getDuePileItems,
} from './spaced-repetition.js';
import { isAnswerCorrect } from './state-factory.js';
import { recordDailyAnswer } from './streak-engine.js';
import type { ChapterNumber, Language, Question } from './types/question.js';
import type { ExamAttemptSummary, QuestionProgress, UserProgressState } from './types/progress.js';

export interface AnswerQuizParams {
  state: UserProgressState;
  allQuestions: readonly Question[];
  question: Question;
  selectedIds: readonly string[];
  language: Language;
  isOffline: boolean;
  clock: Clock;
}

export interface AnswerQuizResult {
  state: UserProgressState;
  isCorrect: boolean;
  justValidatedToday: boolean;
  earnedFreeze: boolean;
  pileJustCleared: boolean;
}

/**
 * Records a quiz answer in practice/daily/pile/defi/express modes:
 * - Updates question progress & recent attempts
 * - Updates spaced-repetition pile (wrong -> J+1, correct when due -> advance/graduate)
 * - Counts toward daily goal & streak
 * - Updates chapter badge highest earned tier
 * - Detects when the due error pile reaches zero
 */
export function applyQuizAnswer(params: AnswerQuizParams): AnswerQuizResult {
  const { state, allQuestions, question, selectedIds, language, isOffline, clock } = params;
  const now = clock.nowMs();
  const isCorrect = isAnswerCorrect(selectedIds, question.bonnes_reponses);

  const dueBefore = getDuePileItems(state.questionPile, clock).length;

  const prev = state.questions[question.id];
  const attempt = {
    isCorrect,
    guessed: false,
    answeredAtMs: now,
    language,
  };

  const nextQProgress: QuestionProgress = {
    questionId: question.id,
    lastCorrect: isCorrect,
    lastGuessed: false,
    lastAnsweredAtMs: now,
    totalAttempts: (prev?.totalAttempts ?? 0) + 1,
    correctCount: (prev?.correctCount ?? 0) + (isCorrect ? 1 : 0),
    guessedCount: prev?.guessedCount ?? 0,
    recentAttempts: [...(prev?.recentAttempts ?? []), attempt].slice(-10),
  };

  const nextPile = isCorrect
    ? advanceSrsOnCorrect(state.questionPile, question.id, clock).nextPile
    : addOrResetToErrorPile(state.questionPile, question.id, clock);

  const dueAfter = getDuePileItems(nextPile, clock).length;
  const pileJustCleared = dueBefore > 0 && dueAfter === 0;

  let nextState: UserProgressState = {
    ...state,
    updatedAtMs: now,
    questions: {
      ...state.questions,
      [question.id]: nextQProgress,
    },
    questionPile: nextPile,
    pileClearedCount: state.pileClearedCount + (pileJustCleared ? 1 : 0),
  };

  if (pileJustCleared && !nextState.secretBadges.first_pile_cleared) {
    nextState = {
      ...nextState,
      secretBadges: {
        ...nextState.secretBadges,
        first_pile_cleared: now,
      },
    };
  }

  const dailyResult = recordDailyAnswer(nextState, 'quiz', isOffline, clock);
  nextState = dailyResult.state;

  // Update highest earned chapter badges
  const badges = computeAllChapterBadges(allQuestions, nextState);
  const highestChapterBadge = { ...nextState.highestChapterBadge };
  for (const b of badges) {
    highestChapterBadge[b.chapter] = b.highestTierEarned;
  }

  nextState = {
    ...nextState,
    highestChapterBadge,
  };

  return {
    state: nextState,
    isCorrect,
    justValidatedToday: dailyResult.justValidatedToday,
    earnedFreeze: dailyResult.earnedFreeze,
    pileJustCleared,
  };
}

/**
 * Marks the most recent correct answer on a question as "J'ai deviné":
 * - Question is no longer considered mastered
 * - Placed into the spaced-repetition error pile at J+1
 */
export function markLastAnswerAsGuessed(
  state: UserProgressState,
  questionId: string,
  clock: Clock
): UserProgressState {
  const prev = state.questions[questionId];
  if (!prev || !prev.lastCorrect || prev.lastGuessed) return state;

  const now = clock.nowMs();
  const updatedRecent = [...prev.recentAttempts];
  const lastIdx = updatedRecent.length - 1;
  if (lastIdx >= 0 && updatedRecent[lastIdx]) {
    updatedRecent[lastIdx] = {
      ...updatedRecent[lastIdx]!,
      guessed: true,
    };
  }

  return {
    ...state,
    updatedAtMs: now,
    questions: {
      ...state.questions,
      [questionId]: {
        ...prev,
        lastGuessed: true,
        guessedCount: prev.guessedCount + 1,
        recentAttempts: updatedRecent,
      },
    },
    questionPile: addOrResetToErrorPile(state.questionPile, questionId, clock),
  };
}

/**
 * Records a flashcard self-evaluation ("Je savais" or "À revoir").
 * Counts toward daily goal, NOT toward chapter mastery.
 */
export function applyFlashcardReview(
  state: UserProgressState,
  flashcardId: string,
  knewIt: boolean,
  isOffline: boolean,
  clock: Clock
): { state: UserProgressState; justValidatedToday: boolean; earnedFreeze: boolean } {
  const nextPile = knewIt
    ? advanceSrsOnCorrect(state.flashcardPile, flashcardId, clock).nextPile
    : addOrResetToErrorPile(state.flashcardPile, flashcardId, clock);

  const nextState: UserProgressState = {
    ...state,
    updatedAtMs: clock.nowMs(),
    flashcardPile: nextPile,
    flashcardReviewedCount: state.flashcardReviewedCount + 1,
  };

  return recordDailyAnswer(nextState, 'flashcard', isOffline, clock);
}

/**
 * Records a completed mock exam in history and unlocks related secret badges
 * (first_exam_passed, exam_passed_en, three_exams_streak).
 */
export function applyCompletedExam(
  state: UserProgressState,
  summary: ExamAttemptSummary,
  clock: Clock
): UserProgressState {
  const now = clock.nowMs();
  const nextHistory = [...state.examHistory, summary];
  const nextSecretBadges = { ...state.secretBadges };

  if (summary.passed) {
    if (!nextSecretBadges.first_exam_passed) {
      nextSecretBadges.first_exam_passed = now;
    }
    if (summary.language === 'en' && !nextSecretBadges.exam_passed_en) {
      nextSecretBadges.exam_passed_en = now;
    }
    const lastThree = nextHistory.slice(-3);
    if (lastThree.length === 3 && lastThree.every((e) => e.passed) && !nextSecretBadges.three_exams_streak) {
      nextSecretBadges.three_exams_streak = now;
    }
  }

  return {
    ...state,
    updatedAtMs: now,
    examHistory: nextHistory,
    secretBadges: nextSecretBadges,
  };
}

/**
 * Records a chapter gold exam attempt (min(20, chapterQuestions.length) questions, >= 85% to pass).
 */
export function applyChapterGoldExamResult(
  state: UserProgressState,
  allQuestions: readonly Question[],
  chapter: ChapterNumber,
  correctCount: number,
  totalCount: number,
  clock: Clock
): { state: UserProgressState; passed: boolean } {
  const passed = isGoldExamPassed(correctCount, totalCount);
  if (!passed) return { state, passed: false };

  const updated: UserProgressState = {
    ...state,
    updatedAtMs: clock.nowMs(),
    chapterGoldExamsPassed: {
      ...state.chapterGoldExamsPassed,
      [chapter]: true,
    },
  };

  const badges = computeAllChapterBadges(allQuestions, updated);
  const highestChapterBadge = { ...updated.highestChapterBadge };
  for (const b of badges) {
    highestChapterBadge[b.chapter] = b.highestTierEarned;
  }

  return {
    state: {
      ...updated,
      highestChapterBadge,
    },
    passed: true,
  };
}

export function recordPerfectSession(state: UserProgressState, clock: Clock): UserProgressState {
  if (state.secretBadges.perfect_session) return state;
  const now = clock.nowMs();
  return {
    ...state,
    updatedAtMs: now,
    secretBadges: {
      ...state.secretBadges,
      perfect_session: now,
    },
  };
}
