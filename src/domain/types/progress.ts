import type { ChapterNumber, Language } from './question.js';

export type DailyGoalOption = 10 | 20 | 30;
export type HomeLayoutPreference = 'focus_pouce' | 'liste_compacte';
export type ThemePreference = 'light' | 'dark' | 'system';

/**
 * Spaced-repetition interval steps in days:
 * Stage 0 => J+1, Stage 1 => J+3, Stage 2 => J+7, Stage 3 => J+14.
 * A correct answer when due at Stage 3 exits the error pile.
 */
export type SrsStage = 0 | 1 | 2 | 3;

export interface SrsEntry {
  itemId: string;
  stage: SrsStage;
  dueDate: string; // YYYY-MM-DD local date
  addedAtMs: number;
  lastReviewedAtMs: number;
}

export interface QuestionAttempt {
  isCorrect: boolean;
  guessed: boolean;
  answeredAtMs: number;
  language: Language;
}

export interface QuestionProgress {
  questionId: string;
  lastCorrect: boolean;
  lastGuessed: boolean;
  lastAnsweredAtMs: number;
  totalAttempts: number;
  correctCount: number;
  guessedCount: number;
  /** Recent sliding window (most recent last, up to 10 attempts). */
  recentAttempts: QuestionAttempt[];
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD local
  answersCount: number; // includes quiz answers + flashcards
  quizAnswersCount: number;
  flashcardAnswersCount: number;
  goalAtDate: DailyGoalOption;
  validated: boolean;
  validatedOffline: boolean;
  /** Local hours (0-23) when the user was active on this date. */
  activeHours: number[];
}

export type DayCalendarStatus = 'validated' | 'frozen' | 'missed' | 'pending';

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  freezesAvailable: number; // max 2
  consecutiveValidatedForFreeze: number; // 0..6, +1 freeze at 7
  frozenDates: string[]; // YYYY-MM-DD
  lastEvaluatedDate: string | null;
}

export type BadgeTier = 'none' | 'bronze' | 'silver' | 'gold';

export interface ChapterBadgeState {
  chapter: ChapterNumber;
  highestTierEarned: BadgeTier;
  currentTier: BadgeTier;
  tarnished: boolean;
  masteryRatio: number; // 0..1
  goldExamPassed: boolean;
}

export type SecretBadgeId =
  | 'first_pile_cleared'
  | 'streak_7'
  | 'streak_30'
  | 'streak_100'
  | 'perfect_session'
  | 'first_exam_passed'
  | 'exam_passed_en'
  | 'three_exams_streak'
  | 'goal_validated_offline';

export interface UserSettings {
  dailyGoal: DailyGoalOption;
  pendingDailyGoal: {
    value: DailyGoalOption;
    effectiveDate: string; // YYYY-MM-DD (tomorrow when lowered)
  } | null;
  examDate: string | null; // YYYY-MM-DD optional
  homeLayout: HomeLayoutPreference;
  theme: ThemePreference;
  animationsEnabled: boolean;
  hapticsEnabled: boolean;
  notificationsEnabled: boolean;
  preferredTrainingLanguage: Language;
}

export interface ExamAttemptSummary {
  id: string;
  startedAtMs: number;
  finishedAtMs: number;
  language: Language;
  mode: 'official_series' | 'official_shuffled';
  seriesName: string | null;
  questionIds: string[];
  score: number;
  totalQuestions: number;
  passed: boolean;
  chapterScores: Record<ChapterNumber, { correct: number; total: number }>;
}

export interface UserProgressState {
  schemaVersion: number;
  createdAtMs: number;
  updatedAtMs: number;
  settings: UserSettings;
  questions: Record<string, QuestionProgress>;
  questionPile: Record<string, SrsEntry>;
  flashcardPile: Record<string, SrsEntry>;
  flashcardReviewedCount: number;
  dailyActivity: Record<string, DailyActivity>;
  streak: StreakState;
  chapterGoldExamsPassed: Record<ChapterNumber, boolean>;
  highestChapterBadge: Record<ChapterNumber, BadgeTier>;
  secretBadges: Record<SecretBadgeId, number | null>; // unlocked timestamp or null
  examHistory: ExamAttemptSummary[];
  /** Best streak achieved in Defi mode. */
  bestDefiStreak: number;
  /** Number of times the user cleared the due error pile to zero. */
  pileClearedCount: number;
}
