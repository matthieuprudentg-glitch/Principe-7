import type { ChapterNumber, KLevel } from '../types/question.js';

export interface OfficialExamConfig {
  totalQuestions: number;
  pointsPerQuestion: number;
  passingScore: number;
  negativePoints: boolean;
  durationMinutes: {
    fr: number;
    en: number;
  };
  chapterDistribution: Record<ChapterNumber, number>;
  kLevelDistribution: Record<KLevel, number>;
  avoidLastExamsCount: number;
}

/**
 * Official ISTQB Certified Tester Foundation Level v4.0 / v4.0.1 exam structure.
 * - 40 questions, 1 point each, passing score 26/40 (65%), no negative points.
 * - FR: 60 minutes. EN (non-native extension): 75 minutes.
 * - Chapter quotas: Ch1=8, Ch2=6, Ch3=4, Ch4=11, Ch5=9, Ch6=2 (total 40).
 * - Cognitive level quotas: K1=8, K2=24, K3=8 (total 40).
 */
export const OFFICIAL_EXAM_CONFIG: OfficialExamConfig = {
  totalQuestions: 40,
  pointsPerQuestion: 1,
  passingScore: 26,
  negativePoints: false,
  durationMinutes: {
    fr: 60,
    en: 75,
  },
  chapterDistribution: {
    1: 8,
    2: 6,
    3: 4,
    4: 11,
    5: 9,
    6: 2,
  },
  kLevelDistribution: {
    K1: 8,
    K2: 24,
    K3: 8,
  },
  avoidLastExamsCount: 2,
};

export const CHAPTER_WEIGHTS: Record<ChapterNumber, number> = {
  1: 8 / 40,
  2: 6 / 40,
  3: 4 / 40,
  4: 11 / 40,
  5: 9 / 40,
  6: 2 / 40,
};
