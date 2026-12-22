import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../src/domain/clock';
import {
  addOrResetToErrorPile,
  advanceSrsOnCorrect,
  countItemsDueTomorrow,
  getDuePileItems,
} from '../../src/domain/spaced-repetition';
import { createInitialProgressState } from '../../src/domain/state-factory';
import { applyQuizAnswer, markLastAnswerAsGuessed } from '../../src/domain/session-reducer';
import { isQuestionMastered } from '../../src/domain/adaptive-engine';
import type { Question } from '../../src/domain/types/question';

const sampleQuestion: Question = {
  id: 'c1-001',
  chapitre: 1,
  objectif: 'FL-1.1.1',
  niveau: 'K1',
  type: 'choix_unique',
  serie_officielle: 'Sample Exam B v1.7',
  enonce: { fr: 'Question FR', en: 'Question EN' },
  media: null,
  options: [
    { id: 'a', texte: { fr: 'A', en: 'A' }, pourquoi: { fr: 'Non', en: 'No' } },
    { id: 'b', texte: { fr: 'B', en: 'B' }, pourquoi: { fr: 'Oui', en: 'Yes' } },
  ],
  bonnes_reponses: ['b'],
  explication: { fr: 'Exp FR', en: 'Exp EN' },
  source: { section: '1.1.1', page: 15, extrait: 'test' },
};

describe('spaced-repetition (pile d erreurs)', () => {
  it('progresses through J+1 -> J+3 -> J+7 -> J+14 -> exit when answered on due dates', () => {
    const clock = new FakeClock('2026-03-01T10:00:00Z', 60);
    let pile = addOrResetToErrorPile({}, 'q1', clock);

    expect(pile['q1']?.stage).toBe(0);
    expect(pile['q1']?.dueDate).toBe('2026-03-02');
    expect(getDuePileItems(pile, clock)).toHaveLength(0);
    expect(countItemsDueTomorrow(pile, clock)).toBe(1);

    // Day +1 (2026-03-02): due -> stage 1 (J+3 => 2026-03-05)
    clock.advanceDays(1);
    expect(getDuePileItems(pile, clock)).toHaveLength(1);
    let res = advanceSrsOnCorrect(pile, 'q1', clock);
    pile = res.nextPile;
    expect(res.advanced).toBe(true);
    expect(res.graduated).toBe(false);
    expect(pile['q1']?.stage).toBe(1);
    expect(pile['q1']?.dueDate).toBe('2026-03-05');

    // Day +3 (2026-03-05): due -> stage 2 (J+7 => 2026-03-12)
    clock.advanceDays(3);
    res = advanceSrsOnCorrect(pile, 'q1', clock);
    pile = res.nextPile;
    expect(pile['q1']?.stage).toBe(2);
    expect(pile['q1']?.dueDate).toBe('2026-03-12');

    // Day +7 (2026-03-12): due -> stage 3 (J+14 => 2026-03-26)
    clock.advanceDays(7);
    res = advanceSrsOnCorrect(pile, 'q1', clock);
    pile = res.nextPile;
    expect(pile['q1']?.stage).toBe(3);
    expect(pile['q1']?.dueDate).toBe('2026-03-26');

    // Day +14 (2026-03-26): due -> exits pile!
    clock.advanceDays(14);
    res = advanceSrsOnCorrect(pile, 'q1', clock);
    pile = res.nextPile;
    expect(res.graduated).toBe(true);
    expect(pile['q1']).toBeUndefined();
  });

  it('does NOT advance stage when answered before due date', () => {
    const clock = new FakeClock('2026-03-01T10:00:00Z', 60);
    let pile = addOrResetToErrorPile({}, 'q1', clock);
    clock.advanceDays(1);
    pile = advanceSrsOnCorrect(pile, 'q1', clock).nextPile; // now stage 1, due 2026-03-05

    // Answer 1 day early (2026-03-04)
    clock.advanceDays(2);
    const early = advanceSrsOnCorrect(pile, 'q1', clock);
    expect(early.advanced).toBe(false);
    expect(early.nextPile['q1']?.stage).toBe(1);
    expect(early.nextPile['q1']?.dueDate).toBe('2026-03-05');
  });

  it('resets to J+1 (stage 0) on wrong answer at any stage', () => {
    const clock = new FakeClock('2026-03-01T10:00:00Z', 60);
    let pile = addOrResetToErrorPile({}, 'q1', clock);
    clock.advanceDays(1);
    pile = advanceSrsOnCorrect(pile, 'q1', clock).nextPile; // stage 1
    clock.advanceDays(3);
    pile = advanceSrsOnCorrect(pile, 'q1', clock).nextPile; // stage 2
    expect(pile['q1']?.stage).toBe(2);

    // Wrong answer resets to stage 0, J+1
    pile = addOrResetToErrorPile(pile, 'q1', clock);
    expect(pile['q1']?.stage).toBe(0);
    expect(pile['q1']?.dueDate).toBe('2026-03-06');
  });

  it('places question in pile and clears mastery when marked "J ai devine"', () => {
    const clock = new FakeClock('2026-03-01T10:00:00Z', 60);
    let state = createInitialProgressState(clock);

    const answered = applyQuizAnswer({
      state,
      allQuestions: [sampleQuestion],
      question: sampleQuestion,
      selectedIds: ['b'],
      language: 'fr',
      isOffline: false,
      clock,
    });
    state = answered.state;
    expect(isQuestionMastered(state.questions['c1-001'])).toBe(true);
    expect(state.questionPile['c1-001']).toBeUndefined();

    state = markLastAnswerAsGuessed(state, 'c1-001', clock);
    expect(isQuestionMastered(state.questions['c1-001'])).toBe(false);
    expect(state.questionPile['c1-001']?.stage).toBe(0);
    expect(state.questionPile['c1-001']?.dueDate).toBe('2026-03-02');
  });
});
