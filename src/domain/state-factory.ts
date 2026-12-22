import type { Clock } from './clock.js';
import type { ChapterNumber } from './types/question.js';
import type {
  BadgeTier,
  SecretBadgeId,
  UserProgressState,
  UserSettings,
} from './types/progress.js';
import { CURRENT_SCHEMA_VERSION } from './types/sync.js';

export const ALL_CHAPTERS: readonly ChapterNumber[] = [1, 2, 3, 4, 5, 6] as const;

export const ALL_SECRET_BADGES: readonly SecretBadgeId[] = [
  'first_pile_cleared',
  'streak_7',
  'streak_30',
  'streak_100',
  'perfect_session',
  'first_exam_passed',
  'exam_passed_en',
  'three_exams_streak',
  'goal_validated_offline',
] as const;

export function createDefaultSettings(): UserSettings {
  return {
    dailyGoal: 20,
    pendingDailyGoal: null,
    examDate: null,
    homeLayout: 'focus_pouce',
    theme: 'system',
    animationsEnabled: true,
    hapticsEnabled: true,
    notificationsEnabled: false,
    preferredTrainingLanguage: 'en',
  };
}

export function createInitialProgressState(clock: Clock): UserProgressState {
  const now = clock.nowMs();
  const chapterGoldExamsPassed: Record<ChapterNumber, boolean> = {
    1: false,
    2: false,
    3: false,
    4: false,
    5: false,
    6: false,
  };
  const highestChapterBadge: Record<ChapterNumber, BadgeTier> = {
    1: 'none',
    2: 'none',
    3: 'none',
    4: 'none',
    5: 'none',
    6: 'none',
  };
  const secretBadges: Record<SecretBadgeId, number | null> = {
    first_pile_cleared: null,
    streak_7: null,
    streak_30: null,
    streak_100: null,
    perfect_session: null,
    first_exam_passed: null,
    exam_passed_en: null,
    three_exams_streak: null,
    goal_validated_offline: null,
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAtMs: now,
    updatedAtMs: now,
    settings: createDefaultSettings(),
    questions: {},
    questionPile: {},
    flashcardPile: {},
    flashcardReviewedCount: 0,
    dailyActivity: {},
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      freezesAvailable: 0,
      consecutiveValidatedForFreeze: 0,
      frozenDates: [],
      lastEvaluatedDate: null,
    },
    chapterGoldExamsPassed,
    highestChapterBadge,
    secretBadges,
    examHistory: [],
    bestDefiStreak: 0,
    pileClearedCount: 0,
  };
}

/**
 * Exact set comparison for both single-choice and multiple-choice questions.
 */
export function isAnswerCorrect(selectedIds: readonly string[], correctIds: readonly string[]): boolean {
  const selected = new Set(selectedIds);
  const correct = new Set(correctIds);
  if (selected.size !== correct.size) return false;
  for (const id of correct) {
    if (!selected.has(id)) return false;
  }
  return true;
}
