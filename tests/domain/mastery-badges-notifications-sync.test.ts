import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../src/domain/clock';
import { LEARNING_OBJECTIVES } from '../../src/domain/config/syllabus-meta';
import {
  computeChapterBadge,
  computeExamCountdown,
  computeExamReadiness,
  computeObjectiveMosaic,
  computeWeekComparison,
} from '../../src/domain/mastery-badges';
import { evaluateNotificationTrigger } from '../../src/domain/notification-scheduler';
import {
  applyChapterGoldExamResult,
  applyQuizAnswer,
  markLastAnswerAsGuessed,
} from '../../src/domain/session-reducer';
import { createInitialProgressState } from '../../src/domain/state-factory';
import { recordDailyAnswer } from '../../src/domain/streak-engine';
import {
  createExportJson,
  mergeProgressStates,
  parseAndValidateImportJson,
} from '../../src/domain/sync-merge';
import type { Question } from '../../src/domain/types/question';

function makeCh1Questions(n: number): Question[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `c1-${i + 1}`,
    chapitre: 1,
    objectif: 'FL-1.1.1',
    niveau: 'K1',
    type: 'choix_unique',
    serie_officielle: 'Sample Exam B v1.7',
    enonce: { fr: `Q${i + 1}`, en: `Q${i + 1}` },
    media: null,
    options: [
      { id: 'a', texte: { fr: 'A', en: 'A' }, pourquoi: { fr: 'Oui', en: 'Yes' } },
      { id: 'b', texte: { fr: 'B', en: 'B' }, pourquoi: { fr: 'Non', en: 'No' } },
    ],
    bonnes_reponses: ['a'],
    explication: { fr: 'Exp', en: 'Exp' },
    source: { section: '1.1.1', page: 15, extrait: 'test' },
  }));
}

describe('mastery, badges, mosaic, notifications, and sync-merge', () => {
  it('handles Bronze/Silver/Gold thresholds, tarnish, and 64-LO mosaic', () => {
    const clock = new FakeClock('2026-09-01T10:00:00Z', 120);
    const questions = makeCh1Questions(10);
    let state = createInitialProgressState(clock);

    // 4/10 mastered -> Bronze
    for (let i = 0; i < 4; i += 1) {
      state = applyQuizAnswer({
        state,
        allQuestions: questions,
        question: questions[i]!,
        selectedIds: ['a'],
        language: 'fr',
        isOffline: false,
        clock,
      }).state;
    }
    expect(computeChapterBadge(1, questions, state).currentTier).toBe('bronze');

    // 9/10 mastered without Gold exam -> Silver
    for (let i = 4; i < 9; i += 1) {
      state = applyQuizAnswer({
        state,
        allQuestions: questions,
        question: questions[i]!,
        selectedIds: ['a'],
        language: 'fr',
        isOffline: false,
        clock,
      }).state;
    }
    expect(computeChapterBadge(1, questions, state).currentTier).toBe('silver');

    // Pass chapter Gold exam (>= 85%) -> Gold!
    const goldRes = applyChapterGoldExamResult(state, questions, 1, 9, 10, clock);
    state = goldRes.state;
    expect(goldRes.passed).toBe(true);
    expect(computeChapterBadge(1, questions, state).currentTier).toBe('gold');
    expect(computeChapterBadge(1, questions, state).tarnished).toBe(false);

    // Drop mastery below 90% via "J'ai deviné" -> Gold stays highestTierEarned but becomes tarnished
    state = markLastAnswerAsGuessed(state, 'c1-1', clock);
    const afterDrop = computeChapterBadge(1, questions, state);
    expect(afterDrop.highestTierEarned).toBe('gold');
    expect(afterDrop.currentTier).toBe('silver');
    expect(afterDrop.tarnished).toBe(true);

    // 64-LO mosaic always has exact 64 official v4.0.1 objectives
    const mosaic = computeObjectiveMosaic(questions, state);
    expect(mosaic).toHaveLength(64);
    expect(LEARNING_OBJECTIVES).toHaveLength(64);

    // Readiness report explains calculation without claiming guarantee
    const readiness = computeExamReadiness(questions, state);
    expect(readiness.explanationFr).toContain('pas une garantie');

    // Exam countdown
    state.settings.examDate = '2026-09-11';
    const countdown = computeExamCountdown(questions, state, clock);
    expect(countdown?.daysRemaining).toBe(10);
  });

  it('enforces notification 7-day learning phase, 22h-8h quiet hours, habitual hour, and goal cancellation', () => {
    // Created 2026-10-01 18:00 local (UTC+2 -> 16:00Z)
    const clock = new FakeClock('2026-10-01T16:00:00Z', 120);
    let state = createInitialProgressState(clock);
    state.settings.notificationsEnabled = true;

    // Day 0..6: learning phase -> never send
    expect(evaluateNotificationTrigger(state, clock).reason).toBe('learning_phase');

    // Record habitual activity at 19:00 local on Thursday (2026-10-01 is Thursday)
    clock.setIsoUtc('2026-10-01T17:00:00Z'); // 19:00 local
    state = recordDailyAnswer(state, 'quiz', false, clock).state;

    // Jump to Day 7 (next Thursday 2026-10-08) at 23:00 local -> quiet hours!
    clock.setIsoUtc('2026-10-08T21:00:00Z'); // 23:00 local
    expect(evaluateNotificationTrigger(state, clock).reason).toBe('quiet_hours');

    // 07:00 local -> quiet hours!
    clock.setIsoUtc('2026-10-08T05:00:00Z'); // 07:00 local
    expect(evaluateNotificationTrigger(state, clock).reason).toBe('quiet_hours');

    // 14:00 local -> not preferred hour (learned 19:00 for Thursday)
    clock.setIsoUtc('2026-10-08T12:00:00Z');
    const notPref = evaluateNotificationTrigger(state, clock);
    expect(notPref.reason).toBe('not_preferred_hour');
    expect(notPref.preferredHour).toBe(19);

    // 19:00 local -> send!
    clock.setIsoUtc('2026-10-08T17:00:00Z');
    expect(evaluateNotificationTrigger(state, clock).shouldSend).toBe(true);

    // Once today's goal is reached -> auto-cancel!
    for (let i = 0; i < 20; i += 1) {
      state = recordDailyAnswer(state, 'quiz', false, clock).state;
    }
    expect(evaluateNotificationTrigger(state, clock).reason).toBe('goal_already_met');

    // Week comparison
    const weekCmp = computeWeekComparison(state, clock);
    expect(weekCmp.currentWeekAnswers).toBe(20);
    expect(weekCmp.previousWeekAnswers).toBe(1);
  });

  it('merges two devices without data loss and validates versioned JSON import/export', () => {
    const clock = new FakeClock('2026-11-01T08:00:00Z', 60);
    const questions = makeCh1Questions(2);

    // Device A answers c1-1 at 09:00 local
    let deviceA = createInitialProgressState(clock);
    deviceA = applyQuizAnswer({
      state: deviceA,
      allQuestions: questions,
      question: questions[0]!,
      selectedIds: ['b'], // wrong
      language: 'fr',
      isOffline: true,
      clock,
    }).state;

    // Device B answers c1-1 correctly later at 15:00 local and answers c1-2
    clock.advanceHours(6);
    let deviceB = createInitialProgressState(clock);
    deviceB = applyQuizAnswer({
      state: deviceB,
      allQuestions: questions,
      question: questions[0]!,
      selectedIds: ['a'], // right & newer
      language: 'en',
      isOffline: false,
      clock,
    }).state;
    deviceB = applyQuizAnswer({
      state: deviceB,
      allQuestions: questions,
      question: questions[1]!,
      selectedIds: ['a'],
      language: 'en',
      isOffline: false,
      clock,
    }).state;

    const merged = mergeProgressStates(deviceA, deviceB);
    expect(merged.questions['c1-1']?.lastCorrect).toBe(true); // newer answer wins
    expect(merged.questions['c1-2']?.lastCorrect).toBe(true);
    expect(merged.dailyActivity['2026-11-01']?.answersCount).toBe(3); // disjoint hours cumulative

    const exported = createExportJson(merged, clock.nowMs());
    const reimported = parseAndValidateImportJson(exported);
    expect(reimported.ok).toBe(true);
    if (reimported.ok) {
      expect(reimported.state.questions['c1-1']?.lastCorrect).toBe(true);
    }

    const bad = parseAndValidateImportJson('{"app":"wrong"}');
    expect(bad.ok).toBe(false);
  });
});
