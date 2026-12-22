import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../src/domain/clock';
import { createInitialProgressState } from '../../src/domain/state-factory';
import {
  evaluateStreakUpToToday,
  getCalendarDays,
  recordDailyAnswer,
  updateDailyGoal,
} from '../../src/domain/streak-engine';
import type { UserProgressState } from '../../src/domain/types/progress';

function answerNTimes(
  state: UserProgressState,
  n: number,
  clock: FakeClock,
  isOffline = false
): UserProgressState {
  let s = state;
  for (let i = 0; i < n; i += 1) {
    s = recordDailyAnswer(s, 'quiz', isOffline, clock).state;
  }
  return s;
}

describe('streak-engine (objectif quotidien, serie et gel)', () => {
  it('defers lowering the daily goal until tomorrow, while raising takes effect immediately', () => {
    const clock = new FakeClock('2026-04-01T09:00:00Z', 120);
    let state = createInitialProgressState(clock);
    expect(state.settings.dailyGoal).toBe(20);

    // Lowering to 10 takes effect tomorrow (2026-04-02)
    state = updateDailyGoal(state, 10, clock);
    expect(state.settings.dailyGoal).toBe(20);
    expect(state.settings.pendingDailyGoal).toEqual({
      value: 10,
      effectiveDate: '2026-04-02',
    });

    // Today still requires 20 answers
    state = answerNTimes(state, 10, clock);
    expect(state.dailyActivity['2026-04-01']?.validated).toBe(false);

    // Tomorrow, goal automatically drops to 10
    clock.advanceDays(1);
    state = evaluateStreakUpToToday(state, clock);
    expect(state.settings.dailyGoal).toBe(10);
    expect(state.settings.pendingDailyGoal).toBeNull();

    // Raising to 30 takes effect immediately
    state = updateDailyGoal(state, 30, clock);
    expect(state.settings.dailyGoal).toBe(30);
  });

  it('earns 1 freeze per 7 consecutive validated days (max 2) and consumes automatically without extending streak', () => {
    const clock = new FakeClock('2026-05-01T10:00:00Z', 120);
    let state = createInitialProgressState(clock);
    // Use goal 10 starting next day
    state = updateDailyGoal(state, 10, clock);
    clock.advanceDays(1); // 2026-05-02

    // 7 consecutive validated days -> streak 7, 1 freeze earned, streak_7 badge unlocked
    for (let day = 0; day < 7; day += 1) {
      state = answerNTimes(state, 10, clock);
      if (day < 6) clock.advanceDays(1);
    }
    expect(state.streak.currentStreak).toBe(7);
    expect(state.streak.freezesAvailable).toBe(1);
    expect(state.secretBadges.streak_7).not.toBeNull();

    // 14 more days -> cap freezes at 2 (never exceeds 2)
    for (let day = 0; day < 14; day += 1) {
      clock.advanceDays(1);
      state = answerNTimes(state, 10, clock);
    }
    expect(state.streak.currentStreak).toBe(21);
    expect(state.streak.freezesAvailable).toBe(2);

    // Miss 1 day (skip 2026-05-23, open app on 2026-05-24)
    clock.advanceDays(2);
    state = evaluateStreakUpToToday(state, clock);
    expect(state.streak.currentStreak).toBe(21); // preserved, NOT extended
    expect(state.streak.freezesAvailable).toBe(1); // 1 consumed automatically
    expect(state.streak.frozenDates).toContain('2026-05-23');

    const calendar = getCalendarDays(state, 3, clock);
    expect(calendar.find((d) => d.date === '2026-05-23')?.status).toBe('frozen');

    // Miss 2 more days when only 1 freeze remains -> streak resets to 0
    clock.advanceDays(3); // skips 24, 25, 26 -> now 27
    state = evaluateStreakUpToToday(state, clock);
    expect(state.streak.freezesAvailable).toBe(0);
    expect(state.streak.currentStreak).toBe(0);
  });

  it('unlocks offline goal secret badge when daily goal is validated offline', () => {
    const clock = new FakeClock('2026-06-01T14:00:00Z', 120);
    let state = createInitialProgressState(clock);
    state = answerNTimes(state, 20, clock, true);
    expect(state.dailyActivity['2026-06-01']?.validatedOffline).toBe(true);
    expect(state.secretBadges.goal_validated_offline).not.toBeNull();
  });
});
