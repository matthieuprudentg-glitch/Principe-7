export type Language = 'fr' | 'en';
export type ChapterNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type KLevel = 'K1' | 'K2' | 'K3';
export type QuestionType = 'choix_unique' | 'choix_multiple';

export interface BilingualText {
  fr: string;
  en: string;
}

export interface QuestionOption {
  id: string;
  texte: BilingualText;
  pourquoi: BilingualText;
}

export interface QuestionSource {
  section: string;
  page: number;
  extrait: string;
}

export interface Question {
  id: string;
  chapitre: ChapterNumber;
  objectif: string;
  niveau: KLevel;
  type: QuestionType;
  serie_officielle: string;
  enonce: BilingualText;
  media: string | null;
  options: QuestionOption[];
  bonnes_reponses: string[];
  explication: BilingualText;
  source: QuestionSource;
}
