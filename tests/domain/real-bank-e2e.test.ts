import { describe, expect, it } from 'vitest';
import questionsJson from '../../src/data/questions.json';
import flashcardsJson from '../../src/data/flashcards.json';
import { FakeClock } from '../../src/domain/clock';
import { OFFICIAL_EXAM_CONFIG } from '../../src/domain/config/exam-config';
import { LEARNING_OBJECTIVES } from '../../src/domain/config/syllabus-meta';
import { buildAdaptiveSession } from '../../src/domain/adaptive-engine';
import { createActiveExam, gradeExam, setExamAnswer } from '../../src/domain/exam-engine';
import { computeObjectiveMosaic } from '../../src/domain/mastery-badges';
import { applyCompletedExam, applyFlashcardReview, applyQuizAnswer } from '../../src/domain/session-reducer';
import { createInitialProgressState, isAnswerCorrect } from '../../src/domain/state-factory';
import type { Flashcard } from '../../src/domain/types/flashcard';
import type { Question } from '../../src/domain/types/question';

const REAL_QUESTIONS = questionsJson as unknown as Question[];
const REAL_FLASHCARDS = flashcardsJson as unknown as Flashcard[];

describe('real 160-question official ISTQB bank end-to-end logic', () => {
  it('contains exact 4x ISTQB official chapter & K-level quotas and 64/64 LO coverage', () => {
    expect(REAL_QUESTIONS).toHaveLength(160);
    expect(REAL_FLASHCARDS.length).toBeGreaterThanOrEqual(90);

    const mosaic = computeObjectiveMosaic(REAL_QUESTIONS, createInitialProgressState(new FakeClock('2026-12-01T10:00:00Z', 60)));
    expect(mosaic).toHaveLength(LEARNING_OBJECTIVES.length);
    expect(mosaic.every((cell) => cell.totalQuestions >= 1)).toBe(true);

    // Every choix_multiple question grades exact set match only
    const multis = REAL_QUESTIONS.filter((q) => q.type === 'choix_multiple');
    expect(multis.length).toBe(7);
    for (const q of multis) {
      expect(isAnswerCorrect([q.bonnes_reponses[0]!], q.bonnes_reponses)).toBe(false);
      expect(isAnswerCorrect([...q.bonnes_reponses].reverse(), q.bonnes_reponses)).toBe(true);
    }
  });

  it('generates 3 consecutive official shuffled exams with exact quotas and zero overlap across last 2', () => {
    const clock = new FakeClock('2026-12-01T09:00:00Z', 60);
    let state = createInitialProgressState(clock);
    const qMap = new Map(REAL_QUESTIONS.map((q) => [q.id, q]));

    const examQuestionSets: Set<string>[] = [];

    for (let run = 0; run < 3; run += 1) {
      let exam = createActiveExam({
        allQuestions: REAL_QUESTIONS,
        examHistory: state.examHistory,
        language: run === 1 ? 'en' : 'fr',
        mode: 'official_shuffled',
        clock,
        rng: () => ((run * 13 + 7) % 100) / 100,
      });

      expect(exam.questionIds).toHaveLength(40);
      expect(exam.durationMs).toBe((run === 1 ? 75 : 60) * 60_000);

      const chCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      const kCounts: Record<string, number> = { K1: 0, K2: 0, K3: 0 };
      for (const id of exam.questionIds) {
        const q = qMap.get(id)!;
        chCounts[q.chapitre] = (chCounts[q.chapitre] ?? 0) + 1;
        kCounts[q.niveau] = (kCounts[q.niveau] ?? 0) + 1;
        // Answer every question right
        for (const ans of q.bonnes_reponses) {
          exam = setExamAnswer(exam, q, ans);
        }
      }

      expect(chCounts).toEqual(OFFICIAL_EXAM_CONFIG.chapterDistribution);
      expect(kCounts).toEqual(OFFICIAL_EXAM_CONFIG.kLevelDistribution);

      const currentSet = new Set(exam.questionIds);
      for (const prevSet of examQuestionSets) {
        const overlap = exam.questionIds.filter((id) => prevSet.has(id));
        expect(overlap).toHaveLength(0);
      }
      examQuestionSets.push(currentSet);

      clock.advanceMinutes(30);
      const graded = gradeExam(exam, REAL_QUESTIONS, clock);
      expect(graded.detail.passed).toBe(true);
      state = applyCompletedExam(state, graded.summary, clock);
      clock.advanceDays(1);
    }

    // 3 consecutive passed exams including 1 in English unlocks all 3 exam secret badges
    expect(state.secretBadges.first_exam_passed).not.toBeNull();
    expect(state.secretBadges.exam_passed_en).not.toBeNull();
    expect(state.secretBadges.three_exams_streak).not.toBeNull();
  });

  it('runs adaptive session and flashcard review cleanly on the real bank', () => {
    const clock = new FakeClock('2026-12-10T10:00:00Z', 60);
    let state = createInitialProgressState(clock);

    const session = buildAdaptiveSession(REAL_QUESTIONS, state, clock, { count: 10 });
    expect(session).toHaveLength(10);

    for (const q of session) {
      state = applyQuizAnswer({
        state,
        allQuestions: REAL_QUESTIONS,
        question: q,
        selectedIds: q.bonnes_reponses,
        language: 'fr',
        isOffline: true,
        clock,
      }).state;
    }

    // Review 10 flashcards offline -> reaches daily goal (20) offline!
    for (let i = 0; i < 10; i += 1) {
      state = applyFlashcardReview(state, REAL_FLASHCARDS[i]!.id, true, true, clock).state;
    }

    expect(state.dailyActivity['2026-12-10']?.answersCount).toBe(20);
    expect(state.dailyActivity['2026-12-10']?.validated).toBe(true);
    expect(state.secretBadges.goal_validated_offline).not.toBeNull();
  });
});
