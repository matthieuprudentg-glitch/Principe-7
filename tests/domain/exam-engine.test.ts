import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../src/domain/clock';
import { OFFICIAL_EXAM_CONFIG } from '../../src/domain/config/exam-config';
import {
  createActiveExam,
  getExamRemainingMs,
  gradeExam,
  isExamTimedOut,
  setExamAnswer,
  toggleEliminatedOption,
  toggleFlaggedQuestion,
} from '../../src/domain/exam-engine';
import type { ChapterNumber, KLevel, Question } from '../../src/domain/types/question';

function buildFullBank(setsCount = 3): Question[] {
  const bank: Question[] = [];
  // Each set has exact ISTQB chapter & K-level distribution:
  // Ch1: 8 (2 K1, 6 K2), Ch2: 6 (2 K1, 4 K2), Ch3: 4 (2 K1, 2 K2),
  // Ch4: 11 (6 K2, 5 K3), Ch5: 9 (1 K1, 5 K2, 3 K3), Ch6: 2 (1 K1, 1 K2)
  // Total per set: 8 K1, 24 K2, 8 K3 = 40 questions
  const spec: Array<[ChapterNumber, KLevel, number]> = [
    [1, 'K1', 2], [1, 'K2', 6],
    [2, 'K1', 2], [2, 'K2', 4],
    [3, 'K1', 2], [3, 'K2', 2],
    [4, 'K2', 6], [4, 'K3', 5],
    [5, 'K1', 1], [5, 'K2', 5], [5, 'K3', 3],
    [6, 'K1', 1], [6, 'K2', 1],
  ];

  for (let s = 1; s <= setsCount; s += 1) {
    let idx = 1;
    for (const [ch, k, count] of spec) {
      for (let i = 0; i < count; i += 1) {
        const isMulti = idx === 4;
        bank.push({
          id: `s${s}-q${idx}`,
          chapitre: ch,
          objectif: `FL-${ch}.1.1`,
          niveau: k,
          type: isMulti ? 'choix_multiple' : 'choix_unique',
          serie_officielle: `Sample Exam ${s}`,
          enonce: { fr: `FR ${s}-${idx}`, en: `EN ${s}-${idx}` },
          media: null,
          options: isMulti
            ? [
                { id: 'a', texte: { fr: 'A', en: 'A' }, pourquoi: { fr: 'R', en: 'R' } },
                { id: 'b', texte: { fr: 'B', en: 'B' }, pourquoi: { fr: 'R', en: 'R' } },
                { id: 'c', texte: { fr: 'C', en: 'C' }, pourquoi: { fr: 'R', en: 'R' } },
                { id: 'd', texte: { fr: 'D', en: 'D' }, pourquoi: { fr: 'R', en: 'R' } },
                { id: 'e', texte: { fr: 'E', en: 'E' }, pourquoi: { fr: 'R', en: 'R' } },
              ]
            : [
                { id: 'a', texte: { fr: 'A', en: 'A' }, pourquoi: { fr: 'R', en: 'R' } },
                { id: 'b', texte: { fr: 'B', en: 'B' }, pourquoi: { fr: 'R', en: 'R' } },
                { id: 'c', texte: { fr: 'C', en: 'C' }, pourquoi: { fr: 'R', en: 'R' } },
                { id: 'd', texte: { fr: 'D', en: 'D' }, pourquoi: { fr: 'R', en: 'R' } },
              ],
          bonnes_reponses: isMulti ? ['b', 'e'] : ['a'],
          explication: { fr: 'Exp FR', en: 'Exp EN' },
          source: { section: `${ch}.1.1`, page: 15, extrait: 'test' },
        });
        idx += 1;
      }
    }
  }
  return bank;
}

describe('exam-engine (examen blanc FR 60min / EN 75min)', () => {
  it('respects official ISTQB quotas, real-clock timer, 1-click elimination, and avoids last 2 exams', () => {
    const bank = buildFullBank(3);
    const clock = new FakeClock('2026-08-01T09:00:00Z', 120);

    const examFr = createActiveExam({
      allQuestions: bank,
      examHistory: [],
      language: 'fr',
      mode: 'official_shuffled',
      clock,
      rng: () => 0.42,
    });

    expect(examFr.questionIds).toHaveLength(40);
    expect(examFr.durationMs).toBe(60 * 60_000);
    expect(examFr.heartsEnabled).toBe(false);

    // Verify exact chapter & K-level quotas
    const qMap = new Map(bank.map((q) => [q.id, q]));
    const chCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    const kCounts: Record<string, number> = { K1: 0, K2: 0, K3: 0 };
    for (const id of examFr.questionIds) {
      const q = qMap.get(id)!;
      chCounts[q.chapitre] = (chCounts[q.chapitre] ?? 0) + 1;
      kCounts[q.niveau] = (kCounts[q.niveau] ?? 0) + 1;
    }
    expect(chCounts).toEqual(OFFICIAL_EXAM_CONFIG.chapterDistribution);
    expect(kCounts).toEqual(OFFICIAL_EXAM_CONFIG.kLevelDistribution);

    // 1-click elimination & flagging
    const firstId = examFr.questionIds[0]!;
    let updated = toggleEliminatedOption(examFr, firstId, 'b');
    expect(updated.eliminated[firstId]).toEqual(['b']);
    updated = toggleEliminatedOption(updated, firstId, 'b');
    expect(updated.eliminated[firstId]).toEqual([]);

    updated = toggleFlaggedQuestion(updated, firstId);
    expect(updated.flagged).toContain(firstId);

    // Real-clock timer survives app close
    clock.advanceMinutes(35);
    expect(getExamRemainingMs(updated, clock)).toBe(25 * 60_000);
    expect(isExamTimedOut(updated, clock)).toBe(false);
    clock.advanceMinutes(25);
    expect(isExamTimedOut(updated, clock)).toBe(true);

    // Answer 26 questions right (including multiple-choice) -> passed
    for (let i = 0; i < 26; i += 1) {
      const q = qMap.get(updated.questionIds[i]!)!;
      for (const ans of q.bonnes_reponses) {
        updated = setExamAnswer(updated, q, ans);
      }
    }
    const graded = gradeExam(updated, bank, clock);
    expect(graded.detail.score).toBe(26);
    expect(graded.detail.passed).toBe(true);

    // English exam gets 75 minutes and avoids questions from previous exam
    const examEn = createActiveExam({
      allQuestions: bank,
      examHistory: [graded.summary],
      language: 'en',
      mode: 'official_shuffled',
      clock,
      rng: () => 0.17,
    });
    expect(examEn.durationMs).toBe(75 * 60_000);
    const prevSet = new Set(graded.summary.questionIds);
    const overlap = examEn.questionIds.filter((id) => prevSet.has(id));
    expect(overlap).toHaveLength(0);
  });
});
