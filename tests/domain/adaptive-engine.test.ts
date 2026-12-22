import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../src/domain/clock';
import { buildAdaptiveSession, computeAdaptiveProfile } from '../../src/domain/adaptive-engine';
import { createInitialProgressState } from '../../src/domain/state-factory';
import { applyQuizAnswer } from '../../src/domain/session-reducer';
import type { ChapterNumber, KLevel, Question } from '../../src/domain/types/question';

function makeQuestion(id: string, chapitre: ChapterNumber, objectif: string, niveau: KLevel): Question {
  return {
    id,
    chapitre,
    objectif,
    niveau,
    type: 'choix_unique',
    serie_officielle: 'Test Series',
    enonce: { fr: `Q ${id}`, en: `Q ${id}` },
    media: null,
    options: [
      { id: 'a', texte: { fr: 'A', en: 'A' }, pourquoi: { fr: 'Oui', en: 'Yes' } },
      { id: 'b', texte: { fr: 'B', en: 'B' }, pourquoi: { fr: 'Non', en: 'No' } },
    ],
    bonnes_reponses: ['a'],
    explication: { fr: 'Exp', en: 'Exp' },
    source: { section: '1.1', page: 15, extrait: 'test' },
  };
}

describe('adaptive-engine (points forts / points faibles & 40/40/20)', () => {
  it('builds a 10-question session with 4 due errors, 4 weak questions, and 2 oldest mastered questions', () => {
    const clock = new FakeClock('2026-07-01T10:00:00Z', 120);
    const questions: Question[] = [
      // 5 due-error questions
      ...Array.from({ length: 5 }, (_, i) => makeQuestion(`due-${i}`, 1, 'FL-1.1.1', 'K1')),
      // 5 weak/unseen questions
      ...Array.from({ length: 5 }, (_, i) => makeQuestion(`weak-${i}`, 4, 'FL-4.2.1', 'K3')),
      // 5 mastered questions (different timestamps)
      ...Array.from({ length: 5 }, (_, i) => makeQuestion(`strong-${i}`, 2, 'FL-2.1.1', 'K2')),
    ];

    let state = createInitialProgressState(clock);

    // Master strong-0..strong-4 on staggered days (strong-0 and strong-1 are oldest)
    for (let i = 0; i < 5; i += 1) {
      state = applyQuizAnswer({
        state,
        allQuestions: questions,
        question: questions[10 + i]!,
        selectedIds: ['a'],
        language: 'fr',
        isOffline: false,
        clock,
      }).state;
      clock.advanceDays(1);
    }

    // Fail due-0..due-4 so they become due tomorrow
    for (let i = 0; i < 5; i += 1) {
      state = applyQuizAnswer({
        state,
        allQuestions: questions,
        question: questions[i]!,
        selectedIds: ['b'],
        language: 'fr',
        isOffline: false,
        clock,
      }).state;
    }

    // Advance 1 day so due-0..due-4 are due today
    clock.advanceDays(1);

    const session = buildAdaptiveSession(questions, state, clock, { count: 10 });
    expect(session).toHaveLength(10);

    const duePicked = session.filter((q) => q.id.startsWith('due-'));
    const weakPicked = session.filter((q) => q.id.startsWith('weak-'));
    const strongPicked = session.filter((q) => q.id.startsWith('strong-'));

    expect(duePicked).toHaveLength(4);
    expect(weakPicked).toHaveLength(4);
    expect(strongPicked).toHaveLength(2);
    // Oldest mastered questions picked first for consolidation
    expect(strongPicked.map((q) => q.id)).toEqual(['strong-0', 'strong-1']);

    const profile = computeAdaptiveProfile(questions, state, clock);
    expect(profile.strongestObjectives[0]?.id).toBe('FL-2.1.1');
    expect(profile.weakestObjectives.some((o) => o.id === 'FL-1.1.1' || o.id === 'FL-4.2.1')).toBe(true);
  });
});
