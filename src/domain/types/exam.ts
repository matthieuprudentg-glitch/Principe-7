import type { ChapterNumber, Language } from './question.js';

export type ExamMode = 'official_series' | 'official_shuffled';

export interface ActiveExamState {
  id: string;
  language: Language;
  mode: ExamMode;
  seriesName: string | null;
  heartsEnabled: boolean;
  heartsRemaining: number;
  startedAtMs: number;
  durationMs: number;
  questionIds: string[];
  /** Shuffled option order per questionId for display consistency on resume. */
  optionOrder: Record<string, string[]>;
  /** Selected option IDs per questionId. */
  answers: Record<string, string[]>;
  /** Flagged questionIds for review. */
  flagged: string[];
  /** Eliminated (struck-through) option IDs per questionId (1-click toggle). */
  eliminated: Record<string, string[]>;
  currentIndex: number;
  finished: boolean;
  finishedAtMs: number | null;
}

export interface ExamResultDetail {
  score: number;
  totalQuestions: number;
  passed: boolean;
  passingScore: number;
  durationUsedMs: number;
  chapterScores: Record<ChapterNumber, { correct: number; total: number }>;
  questionResults: Array<{
    questionId: string;
    selectedIds: string[];
    correctIds: string[];
    isCorrect: boolean;
  }>;
}
