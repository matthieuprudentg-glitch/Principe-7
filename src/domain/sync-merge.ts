import { z } from 'zod';
import { ALL_CHAPTERS, ALL_SECRET_BADGES } from './state-factory.js';
import { maxBadgeTier } from './mastery-badges.js';
import type { ChapterNumber } from './types/question.js';
import type {
  DailyActivity,
  ExamAttemptSummary,
  QuestionProgress,
  SecretBadgeId,
  SrsEntry,
  UserProgressState,
} from './types/progress.js';
import { CURRENT_SCHEMA_VERSION, type ExportEnvelope } from './types/sync.js';

const srsEntrySchema = z.object({
  itemId: z.string().min(1).max(64),
  stage: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  addedAtMs: z.number().int().nonnegative(),
  lastReviewedAtMs: z.number().int().nonnegative(),
});

const questionAttemptSchema = z.object({
  isCorrect: z.boolean(),
  guessed: z.boolean(),
  answeredAtMs: z.number().int().nonnegative(),
  language: z.enum(['fr', 'en']),
});

const questionProgressSchema = z.object({
  questionId: z.string().min(1).max(64),
  lastCorrect: z.boolean(),
  lastGuessed: z.boolean(),
  lastAnsweredAtMs: z.number().int().nonnegative(),
  totalAttempts: z.number().int().nonnegative(),
  correctCount: z.number().int().nonnegative(),
  guessedCount: z.number().int().nonnegative(),
  recentAttempts: z.array(questionAttemptSchema).max(50),
});

const dailyActivitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  answersCount: z.number().int().nonnegative(),
  quizAnswersCount: z.number().int().nonnegative(),
  flashcardAnswersCount: z.number().int().nonnegative(),
  goalAtDate: z.union([z.literal(10), z.literal(20), z.literal(30)]),
  validated: z.boolean(),
  validatedOffline: z.boolean(),
  activeHours: z.array(z.number().int().min(0).max(23)).max(24),
});

const badgeTierSchema = z.enum(['none', 'bronze', 'silver', 'gold']);

const chapterScoreSchema = z.object({
  correct: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});

const examAttemptSummarySchema = z.object({
  id: z.string().min(1).max(120),
  startedAtMs: z.number().int().nonnegative(),
  finishedAtMs: z.number().int().nonnegative(),
  language: z.enum(['fr', 'en']),
  mode: z.enum(['official_series', 'official_shuffled']),
  seriesName: z.string().max(120).nullable(),
  questionIds: z.array(z.string().min(1).max(64)).max(100),
  score: z.number().int().nonnegative(),
  totalQuestions: z.number().int().nonnegative(),
  passed: z.boolean(),
  chapterScores: z.object({
    1: chapterScoreSchema,
    2: chapterScoreSchema,
    3: chapterScoreSchema,
    4: chapterScoreSchema,
    5: chapterScoreSchema,
    6: chapterScoreSchema,
  }),
});

export const userProgressStateSchema = z.object({
  schemaVersion: z.number().int().min(1),
  createdAtMs: z.number().int().nonnegative(),
  updatedAtMs: z.number().int().nonnegative(),
  settings: z.object({
    dailyGoal: z.union([z.literal(10), z.literal(20), z.literal(30)]),
    pendingDailyGoal: z
      .object({
        value: z.union([z.literal(10), z.literal(20), z.literal(30)]),
        effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .nullable(),
    examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    homeLayout: z.enum(['focus_pouce', 'liste_compacte']),
    theme: z.enum(['light', 'dark', 'system']),
    animationsEnabled: z.boolean(),
    hapticsEnabled: z.boolean(),
    notificationsEnabled: z.boolean(),
    preferredTrainingLanguage: z.enum(['fr', 'en']),
  }),
  questions: z
    .record(z.string().max(64), questionProgressSchema)
    .refine((r) => Object.keys(r).length <= 1000, 'Trop de questions.'),
  questionPile: z
    .record(z.string().max(64), srsEntrySchema)
    .refine((r) => Object.keys(r).length <= 1000, 'Pile de questions trop grande.'),
  flashcardPile: z
    .record(z.string().max(64), srsEntrySchema)
    .refine((r) => Object.keys(r).length <= 1000, 'Pile de flashcards trop grande.'),
  flashcardReviewedCount: z.number().int().nonnegative(),
  dailyActivity: z
    .record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dailyActivitySchema)
    .refine((r) => Object.keys(r).length <= 2000, 'Historique journalier trop grand.'),
  streak: z.object({
    currentStreak: z.number().int().nonnegative(),
    longestStreak: z.number().int().nonnegative(),
    freezesAvailable: z.number().int().min(0).max(2),
    consecutiveValidatedForFreeze: z.number().int().min(0).max(7),
    frozenDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(1000),
    lastEvaluatedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  }),
  chapterGoldExamsPassed: z.object({
    1: z.boolean(),
    2: z.boolean(),
    3: z.boolean(),
    4: z.boolean(),
    5: z.boolean(),
    6: z.boolean(),
  }),
  highestChapterBadge: z.object({
    1: badgeTierSchema,
    2: badgeTierSchema,
    3: badgeTierSchema,
    4: badgeTierSchema,
    5: badgeTierSchema,
    6: badgeTierSchema,
  }),
  secretBadges: z.object({
    first_pile_cleared: z.number().int().nullable(),
    streak_7: z.number().int().nullable(),
    streak_30: z.number().int().nullable(),
    streak_100: z.number().int().nullable(),
    perfect_session: z.number().int().nullable(),
    first_exam_passed: z.number().int().nullable(),
    exam_passed_en: z.number().int().nullable(),
    three_exams_streak: z.number().int().nullable(),
    goal_validated_offline: z.number().int().nullable(),
  }),
  examHistory: z.array(examAttemptSummarySchema).max(500),
  bestDefiStreak: z.number().int().nonnegative(),
  pileClearedCount: z.number().int().nonnegative(),
});

export const exportEnvelopeSchema = z.object({
  app: z.literal('istqb-fondation-pwa'),
  schemaVersion: z.number().int().min(1),
  exportedAtMs: z.number().int().nonnegative(),
  state: userProgressStateSchema,
});

function mergeQuestionProgress(a: QuestionProgress, b: QuestionProgress): QuestionProgress {
  const latest = a.lastAnsweredAtMs >= b.lastAnsweredAtMs ? a : b;

  // Deduplicate attempts by answeredAtMs + language, keep 10 most recent
  const attemptMap = new Map<string, QuestionProgress['recentAttempts'][number]>();
  for (const att of [...a.recentAttempts, ...b.recentAttempts]) {
    attemptMap.set(`${att.answeredAtMs}:${att.language}`, att);
  }
  const mergedRecent = [...attemptMap.values()]
    .sort((x, y) => x.answeredAtMs - y.answeredAtMs)
    .slice(-10);

  return {
    questionId: latest.questionId,
    lastCorrect: latest.lastCorrect,
    lastGuessed: latest.lastGuessed,
    lastAnsweredAtMs: latest.lastAnsweredAtMs,
    totalAttempts: Math.max(a.totalAttempts, b.totalAttempts, mergedRecent.length),
    correctCount: Math.max(a.correctCount, b.correctCount),
    guessedCount: Math.max(a.guessedCount, b.guessedCount),
    recentAttempts: mergedRecent,
  };
}

function mergeSrsPile(
  pileA: Record<string, SrsEntry>,
  pileB: Record<string, SrsEntry>,
  questionsA: Record<string, QuestionProgress>,
  questionsB: Record<string, QuestionProgress>
): Record<string, SrsEntry> {
  const keys = new Set([...Object.keys(pileA), ...Object.keys(pileB)]);
  const merged: Record<string, SrsEntry> = {};

  for (const id of keys) {
    const a = pileA[id];
    const b = pileB[id];
    if (a && b) {
      merged[id] = a.lastReviewedAtMs >= b.lastReviewedAtMs ? a : b;
    } else {
      const only = (a ?? b)!;
      // Check if the other side graduated this item more recently via a non-guessed correct answer
      const otherQ = a ? questionsB[id] : questionsA[id];
      if (otherQ && otherQ.lastAnsweredAtMs > only.lastReviewedAtMs && otherQ.lastCorrect && !otherQ.lastGuessed) {
        continue;
      }
      merged[id] = only;
    }
  }
  return merged;
}

function mergeDailyActivity(
  a: Record<string, DailyActivity>,
  b: Record<string, DailyActivity>
): Record<string, DailyActivity> {
  const dates = new Set([...Object.keys(a), ...Object.keys(b)]);
  const merged: Record<string, DailyActivity> = {};

  for (const date of dates) {
    const da = a[date];
    const db = b[date];
    if (!da && db) {
      merged[date] = db;
    } else if (da && !db) {
      merged[date] = da;
    } else if (da && db) {
      // Cumulative activity without double-counting identical device totals:
      // take max per counter if same day synced repeatedly, or sum distinct hours;
      // specifically preserve cumulative growth safely by taking max of quiz + flashcard counts
      // when timestamps overlap, and summing if completely disjoint hours.
      const hoursA = new Set(da.activeHours);
      const disjoint =
        da.activeHours.length > 0 &&
        db.activeHours.length > 0 &&
        db.activeHours.every((h) => !hoursA.has(h));

      const quizAnswersCount = disjoint
        ? da.quizAnswersCount + db.quizAnswersCount
        : Math.max(da.quizAnswersCount, db.quizAnswersCount);
      const flashcardAnswersCount = disjoint
        ? da.flashcardAnswersCount + db.flashcardAnswersCount
        : Math.max(da.flashcardAnswersCount, db.flashcardAnswersCount);
      const answersCount = quizAnswersCount + flashcardAnswersCount;
      const goalAtDate = Math.min(da.goalAtDate, db.goalAtDate) as 10 | 20 | 30;
      const activeHours = [...new Set([...da.activeHours, ...db.activeHours])].sort((x, y) => x - y);

      merged[date] = {
        date,
        answersCount,
        quizAnswersCount,
        flashcardAnswersCount,
        goalAtDate,
        validated: da.validated || db.validated || answersCount >= goalAtDate,
        validatedOffline: da.validatedOffline || db.validatedOffline,
        activeHours,
      };
    }
  }

  return merged;
}

/**
 * Lossless, deterministic merge of two UserProgressState snapshots (local + remote).
 * - Most recent answer wins per question
 * - Daily activity merges cumulatively across devices
 * - Exam history is unioned by exam ID
 * - Badges & gold exams are monotonically preserved (never lost)
 */
export function mergeProgressStates(
  local: UserProgressState,
  remote: UserProgressState
): UserProgressState {
  const newer = local.updatedAtMs >= remote.updatedAtMs ? local : remote;

  const questions: Record<string, QuestionProgress> = {};
  const allQIds = new Set([...Object.keys(local.questions), ...Object.keys(remote.questions)]);
  for (const qId of allQIds) {
    const lq = local.questions[qId];
    const rq = remote.questions[qId];
    if (lq && rq) questions[qId] = mergeQuestionProgress(lq, rq);
    else questions[qId] = (lq ?? rq)!;
  }

  const questionPile = mergeSrsPile(
    local.questionPile,
    remote.questionPile,
    local.questions,
    remote.questions
  );
  const flashcardPile = mergeSrsPile(local.flashcardPile, remote.flashcardPile, {}, {});
  const dailyActivity = mergeDailyActivity(local.dailyActivity, remote.dailyActivity);

  const examMap = new Map<string, ExamAttemptSummary>();
  for (const e of [...remote.examHistory, ...local.examHistory]) {
    examMap.set(e.id, e);
  }
  const examHistory = [...examMap.values()].sort((a, b) => a.finishedAtMs - b.finishedAtMs);

  const chapterGoldExamsPassed = {} as Record<ChapterNumber, boolean>;
  const highestChapterBadge = {} as Record<ChapterNumber, UserProgressState['highestChapterBadge'][ChapterNumber]>;
  for (const ch of ALL_CHAPTERS) {
    chapterGoldExamsPassed[ch] =
      local.chapterGoldExamsPassed[ch] || remote.chapterGoldExamsPassed[ch];
    highestChapterBadge[ch] = maxBadgeTier(
      local.highestChapterBadge[ch],
      remote.highestChapterBadge[ch]
    );
  }

  const secretBadges = {} as Record<SecretBadgeId, number | null>;
  for (const id of ALL_SECRET_BADGES) {
    const l = local.secretBadges[id];
    const r = remote.secretBadges[id];
    if (l !== null && r !== null) secretBadges[id] = Math.min(l, r);
    else secretBadges[id] = l ?? r;
  }

  const frozenDates = [
    ...new Set([...local.streak.frozenDates, ...remote.streak.frozenDates]),
  ].sort();

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAtMs: Math.min(local.createdAtMs, remote.createdAtMs),
    updatedAtMs: Math.max(local.updatedAtMs, remote.updatedAtMs),
    settings: { ...newer.settings },
    questions,
    questionPile,
    flashcardPile,
    flashcardReviewedCount: Math.max(local.flashcardReviewedCount, remote.flashcardReviewedCount),
    dailyActivity,
    streak: {
      currentStreak: Math.max(local.streak.currentStreak, remote.streak.currentStreak),
      longestStreak: Math.max(local.streak.longestStreak, remote.streak.longestStreak),
      freezesAvailable: Math.min(
        2,
        Math.max(local.streak.freezesAvailable, remote.streak.freezesAvailable)
      ),
      consecutiveValidatedForFreeze: Math.max(
        local.streak.consecutiveValidatedForFreeze,
        remote.streak.consecutiveValidatedForFreeze
      ),
      frozenDates,
      lastEvaluatedDate:
        [local.streak.lastEvaluatedDate, remote.streak.lastEvaluatedDate]
          .filter((d): d is string => d !== null)
          .sort()
          .at(-1) ?? null,
    },
    chapterGoldExamsPassed,
    highestChapterBadge,
    secretBadges,
    examHistory,
    bestDefiStreak: Math.max(local.bestDefiStreak, remote.bestDefiStreak),
    pileClearedCount: Math.max(local.pileClearedCount, remote.pileClearedCount),
  };
}

/**
 * Serializes user progress into a versioned JSON export envelope.
 */
export function createExportJson(state: UserProgressState, nowMs: number): string {
  const envelope: ExportEnvelope = {
    app: 'istqb-fondation-pwa',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAtMs: nowMs,
    state,
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Migrates older schema versions to CURRENT_SCHEMA_VERSION before strict Zod validation.
 */
export function migrateExportEnvelope(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const obj = raw as Record<string, unknown>;
  // Future migrations (v1 -> v2, etc.) plug in cleanly here without breaking existing exports
  if (obj.schemaVersion === 1) {
    return obj;
  }
  return obj;
}

export function parseAndValidateImportJson(
  jsonText: string
): { ok: true; state: UserProgressState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Le fichier JSON est invalide ou corrompu.' };
  }

  const migrated = migrateExportEnvelope(parsed);
  const result = exportEnvelopeSchema.safeParse(migrated);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue ? firstIssue.path.join('.') : 'racine';
    return {
      ok: false,
      error: `Format de sauvegarde non conforme (${path} : ${firstIssue?.message ?? 'invalide'}).`,
    };
  }

  if (result.data.schemaVersion > CURRENT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Cette sauvegarde provient d'une version plus récente de l'application (v${result.data.schemaVersion}).`,
    };
  }

  return { ok: true, state: result.data.state };
}
