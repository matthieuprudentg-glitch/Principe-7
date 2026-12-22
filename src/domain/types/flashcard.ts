import type { BilingualText, ChapterNumber } from './question.js';

export interface FlashcardSource {
  type: 'syllabus' | 'glossaire';
  section?: string;
  page?: number;
  reference: string;
}

export interface Flashcard {
  id: string;
  chapitre: ChapterNumber;
  terme: BilingualText;
  definition: BilingualText;
  source: FlashcardSource;
  v401_ajout?: boolean;
}
