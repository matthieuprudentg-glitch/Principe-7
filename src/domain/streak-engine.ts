import { addDaysToDateKey, diffDateKeys, type Clock } from './clock.js';
import type {
  DailyActivity,
  DailyGoalOption,
  DayCalendarStatus,
  StreakState,
  UserProgressState,
} from './types/progress.js';

export const MAX_FREEZES = 2;
export const DAYS_FOR_FREEZE = 7;

/**
 * Applies any pending daily goal reduction whose effectiveDate <= today.
 */
export function resolveActiveDailyGoal(state: UserProgressState, clock: Clock): UserProgressState {
  const pending = state.settings.pendingDailyGoal;
  if (!pending) return state;

  const todayKey = clock.localDateKey();
  if (diffDateKeys(pending.effectiveDate, todayKey) >= 0) {
    return {
      ...state,
      settings: {
        ...state.settings,
        dailyGoal: pending.value,
        pendingDailyGoal: null,
      },
      updatedAtMs: clock.nowMs(),
    };
  }
  return state;
}

/**
 * Updates the daily goal (10, 20, or 30).
 * - Raising the goal takes effect immediately.
 * - Lowering the goal takes effect TOMORROW (prevents gaming today's streak).
 */
export function updateDailyGoal(
  state: UserProgressState,
  newGoal: DailyGoalOption,
  clock: Clock
): UserProgressState {
  const resolved = resolveActiveDailyGoal(state, clock);
  const currentGoal = resolved.settings.dailyGoal;
  const todayKey = clock.localDateKey();

  if (newGoal >= currentGoal) {
    return {
      ...resolved,
      settings: {
        ...resolved.settings,
        dailyGoal: newGoal,
        pendingDailyGoal: null,
      },
      updatedAtMs: clock.nowMs(),
    };
  }

  // Lowering takes effect tomorrow
  return {
    ...resolved,
    settings: {
      ...resolved.settings,
      pendingDailyGoal: {
        value: newGoal,
        effectiveDate: addDaysToDateKey(todayKey, 1),
      },
    },
    updatedAtMs: clock.nowMs(),
  };
}

/**
 * Evaluates all elapsed days up to yesterday (in local time), consuming freezes
 * automatically for missed days when available, or resetting streak when out of freezes.
 * A frozen day preserves the streak WITHOUT extending it, and resets the 7-day freeze counter.
 */
export function evaluateStreakUpToToday(
  state: UserProgressState,
  clock: Clock
): UserProgressState {
  const resolved = resolveActiveDailyGoal(state, clock);
  const todayKey = clock.localDateKey();
  const yesterdayKey = addDaysToDateKey(todayKey, -1);

  const streak: StreakState = {
    ...resolved.streak,
    frozenDates: [...resolved.streak.frozenDates],
  };

  if (!streak.lastEvaluatedDate) {
    return {
      ...resolved,
      streak: {
        ...streak,
        lastEvaluatedDate: yesterdayKey,
      },
    };
  }

  let cursor = addDaysToDateKey(streak.lastEvaluatedDate, 1);
  while (diffDateKeys(cursor, yesterdayKey) >= 0) {
    const activity = resolved.dailyActivity[cursor];
    const validated = activity?.validated === true;

    if (!validated) {
      if (streak.currentStreak > 0 && streak.freezesAvailable > 0) {
        streak.freezesAvailable -= 1;
        if (!streak.frozenDates.includes(cursor)) {
          streak.frozenDates.push(cursor);
        }
        // Preserves currentStreak without extending it; consecutive validated days reset
        streak.consecutiveValidatedForFreeze = 0;
      } else {
        streak.currentStreak = 0;
        streak.consecutiveValidatedForFreeze = 0;
      }
    }

    streak.lastEvaluatedDate = cursor;
    cursor = addDaysToDateKey(cursor, 1);
  }

  return {
    ...resolved,
    streak,
  };
}

export interface RecordActivityResult {
  state: UserProgressState;
  justValidatedToday: boolean;
  earnedFreeze: boolean;
}

/**
 * Records a quiz answer or flashcard review toward today's daily goal.
 * Handles streak increment, 7-day freeze reward (capped at 2), and offline validation flag.
 */
export function recordDailyAnswer(
  state: UserProgressState,
  kind: 'quiz' | 'flashcard',
  isOffline: boolean,
  clock: Clock
): RecordActivityResult {
  const evaluated = evaluateStreakUpToToday(state, clock);
  const now = clock.nowMs();
  const todayKey = clock.localDateKey(now);
  const hour = clock.localHour(now);
  const activeGoal = evaluated.settings.dailyGoal;

  const existing: DailyActivity = evaluated.dailyActivity[todayKey] ?? {
    date: todayKey,
    answersCount: 0,
    quizAnswersCount: 0,
    flashcardAnswersCount: 0,
    goalAtDate: activeGoal,
    validated: false,
    validatedOffline: false,
    activeHours: [],
  };

  const nextAnswersCount = existing.answersCount + 1;
  const nextActiveHours = existing.activeHours.includes(hour)
    ? existing.activeHours
    : [...existing.activeHours, hour];

  const wasValidated = existing.validated;
  const isNowValidated = wasValidated || nextAnswersCount >= existing.goalAtDate;
  const justValidatedToday = !wasValidated && isNowValidated;

  const updatedActivity: DailyActivity = {
    ...existing,
    answersCount: nextAnswersCount,
    quizAnswersCount: existing.quizAnswersCount + (kind === 'quiz' ? 1 : 0),
    flashcardAnswersCount: existing.flashcardAnswersCount + (kind === 'flashcard' ? 1 : 0),
    validated: isNowValidated,
    validatedOffline: existing.validatedOffline || (justValidatedToday && isOffline),
    activeHours: nextActiveHours,
  };

  const nextStreak: StreakState = {
    ...evaluated.streak,
    frozenDates: [...evaluated.streak.frozenDates],
  };

  let earnedFreeze = false;

  if (justValidatedToday) {
    nextStreak.currentStreak += 1;
    if (nextStreak.currentStreak > nextStreak.longestStreak) {
      nextStreak.longestStreak = nextStreak.currentStreak;
    }
    nextStreak.consecutiveValidatedForFreeze += 1;
    if (nextStreak.consecutiveValidatedForFreeze >= DAYS_FOR_FREEZE) {
      nextStreak.consecutiveValidatedForFreeze = 0;
      if (nextStreak.freezesAvailable < MAX_FREEZES) {
        nextStreak.freezesAvailable += 1;
        earnedFreeze = true;
      }
    }
    nextStreak.lastEvaluatedDate = todayKey;
  }

  const nextSecretBadges = { ...evaluated.secretBadges };
  if (justValidatedToday) {
    if (nextStreak.currentStreak >= 7 && !nextSecretBadges.streak_7) {
      nextSecretBadges.streak_7 = now;
    }
    if (nextStreak.currentStreak >= 30 && !nextSecretBadges.streak_30) {
      nextSecretBadges.streak_30 = now;
    }
    if (nextStreak.currentStreak >= 100 && !nextSecretBadges.streak_100) {
      nextSecretBadges.streak_100 = now;
    }
    if (isOffline && !nextSecretBadges.goal_validated_offline) {
      nextSecretBadges.goal_validated_offline = now;
    }
  }

  return {
    state: {
      ...evaluated,
      updatedAtMs: now,
      dailyActivity: {
        ...evaluated.dailyActivity,
        [todayKey]: updatedActivity,
      },
      streak: nextStreak,
      secretBadges: nextSecretBadges,
    },
    justValidatedToday,
    earnedFreeze,
  };
}

/**
 * Returns the calendar status for each day in a trailing window (e.g., last 35 days).
 */
export function getCalendarDays(
  state: UserProgressState,
  daysCount: number,
  clock: Clock
): Array<{ date: string; status: DayCalendarStatus; answersCount: number }> {
  const todayKey = clock.localDateKey();
  const frozenSet = new Set(state.streak.frozenDates);
  const createdKey = clock.localDateKey(state.createdAtMs);
  const days: Array<{ date: string; status: DayCalendarStatus; answersCount: number }> = [];

  for (let i = daysCount - 1; i >= 0; i -= 1) {
    const dateKey = addDaysToDateKey(todayKey, -i);
    const activity = state.dailyActivity[dateKey];
    const answersCount = activity?.answersCount ?? 0;

    let status: DayCalendarStatus;
    if (activity?.validated) {
      status = 'validated';
    } else if (frozenSet.has(dateKey)) {
      status = 'frozen';
    } else if (dateKey === todayKey || diffDateKeys(createdKey, dateKey) < 0) {
      status = 'pending';
    } else {
      status = 'missed';
    }

    days.push({ date: dateKey, status, answersCount });
  }

  return days;
}
