import { diffDateKeys, type Clock } from './clock.js';
import type { UserProgressState } from './types/progress.js';

export const QUIET_HOURS_START = 22; // 22:00 inclusive
export const QUIET_HOURS_END = 8; // 08:00 exclusive (allowed: 8..21)
export const LEARNING_PHASE_DAYS = 7;

export interface NotificationDecision {
  shouldSend: boolean;
  reason:
    | 'disabled'
    | 'learning_phase'
    | 'quiet_hours'
    | 'goal_already_met'
    | 'not_preferred_hour'
    | 'send';
  preferredHour: number | null;
}

export function isWithinQuietHours(localHour: number): boolean {
  return localHour >= QUIET_HOURS_START || localHour < QUIET_HOURS_END;
}

/**
 * Learns the user's preferred local hour for each day of week (0=Sunday..6=Saturday)
 * from observed daily activity hours, clamped to non-quiet hours [8..21].
 */
export function computeHabitualHoursByWeekday(
  state: UserProgressState,
  clock: Clock
): Record<number, number | null> {
  const buckets: Record<number, Record<number, number>> = {
    0: {},
    1: {},
    2: {},
    3: {},
    4: {},
    5: {},
    6: {},
  };

  for (const act of Object.values(state.dailyActivity)) {
    const parts = act.date.split('-').map(Number);
    const noonUtc = Date.UTC(parts[0] ?? 1970, (parts[1] ?? 1) - 1, parts[2] ?? 1, 12, 0, 0);
    const dow = clock.localDayOfWeek(noonUtc);
    const dayBucket = buckets[dow];
    if (!dayBucket) continue;

    for (const hour of act.activeHours) {
      if (!isWithinQuietHours(hour)) {
        dayBucket[hour] = (dayBucket[hour] ?? 0) + 1;
      }
    }
  }

  const result: Record<number, number | null> = {};
  for (let dow = 0; dow <= 6; dow += 1) {
    const dayBucket = buckets[dow] ?? {};
    let bestHour: number | null = null;
    let bestCount = 0;

    for (const [hourStr, count] of Object.entries(dayBucket)) {
      const hour = Number(hourStr);
      if (count > bestCount || (count === bestCount && bestHour !== null && hour < bestHour)) {
        bestCount = count;
        bestHour = hour;
      }
    }
    result[dow] = bestHour;
  }

  return result;
}

/**
 * Decides whether an adaptive push notification should be sent right now:
 * 1. Notifications must be enabled in settings.
 * 2. Silent first week: no notification during the first 7 days since account/profile creation.
 * 3. Strict quiet hours: NEVER between 22:00 and 08:00 local time.
 * 4. Auto-cancel if today's daily goal is already validated.
 * 5. Send once the learned habitual hour for today's weekday has passed (fallback 18:00 if no history yet).
 */
export function evaluateNotificationTrigger(
  state: UserProgressState,
  clock: Clock
): NotificationDecision {
  if (!state.settings.notificationsEnabled) {
    return { shouldSend: false, reason: 'disabled', preferredHour: null };
  }

  const now = clock.nowMs();
  const todayKey = clock.localDateKey(now);
  const createdKey = clock.localDateKey(state.createdAtMs);
  const daysSinceStart = diffDateKeys(createdKey, todayKey);

  if (daysSinceStart < LEARNING_PHASE_DAYS) {
    return { shouldSend: false, reason: 'learning_phase', preferredHour: null };
  }

  const currentHour = clock.localHour(now);
  if (isWithinQuietHours(currentHour)) {
    return { shouldSend: false, reason: 'quiet_hours', preferredHour: null };
  }

  const todayActivity = state.dailyActivity[todayKey];
  if (todayActivity?.validated) {
    return { shouldSend: false, reason: 'goal_already_met', preferredHour: null };
  }

  const dow = clock.localDayOfWeek(now);
  const habitual = computeHabitualHoursByWeekday(state, clock);
  const preferredHour = habitual[dow] ?? 18; // sensible evening default outside quiet hours

  // Le cron ne passe qu'une fois par jour : on envoie dès que l'heure habituelle est passée.
  if (currentHour < preferredHour) {
    return { shouldSend: false, reason: 'not_preferred_hour', preferredHour };
  }

  return { shouldSend: true, reason: 'send', preferredHour };
}

/**
 * Generic, warm, privacy-safe notification payload (zero personal data on lock screen).
 */
export const GENERIC_NOTIFICATION_PAYLOAD = {
  title: 'Principe 7',
  body: 'Quelques questions disponibles pour avancer tranquillement aujourd\'hui.',
} as const;
