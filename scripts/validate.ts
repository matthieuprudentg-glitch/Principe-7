import fs from 'node:fs';
import path from 'node:path';
import { extractText, getDocumentProxy } from 'unpdf';
import { z } from 'zod';
import { LEARNING_OBJECTIVES } from '../src/domain/config/syllabus-meta';

const QUESTIONS_PATH = path.resolve(process.cwd(), 'src/data/questions.json');
const FLASHCARDS_PATH = path.resolve(process.cwd(), 'src/data/flashcards.json');
const SOURCES_DIR = path.resolve(process.cwd(), 'docs/sources');

const bilingualSchema = z.object({
  fr: z.string().min(1),
  en: z.string().min(1),
});

const questionSchema = z.object({
  id: z.string().regex(/^c[1-6]-[a-z0-9]+$/),
  chapitre: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
  objectif: z.string().regex(/^FL-[1-6]\.\d+\.\d+$/),
  niveau: z.enum(['K1', 'K2', 'K3']),
  type: z.enum(['choix_unique', 'choix_multiple']),
  serie_officielle: z.string().min(3),
  enonce: bilingualSchema,
  media: z.string().nullable(),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        texte: bilingualSchema,
        pourquoi: bilingualSchema,
      })
    )
    .min(4),
  bonnes_reponses: z.array(z.string().min(1)).min(1),
  explication: bilingualSchema,
  source: z.object({
    section: z.string().min(3),
    page: z.number().int().positive(),
    extrait: z.string().min(5),
  }),
});

const flashcardSchema = z.object({
  id: z.string().min(2),
  chapitre: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
  terme: bilingualSchema,
  definition: bilingualSchema,
  source: z.object({
    type: z.enum(['syllabus', 'glossaire']),
    section: z.string().optional(),
    page: z.number().int().positive().optional(),
    reference: z.string().min(3),
  }),
  v401_ajout: z.boolean().optional(),
});

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

async function buildNormalizedPdfCorpus(): Promise<string> {
  if (!fs.existsSync(SOURCES_DIR)) return '';
  const files = fs.readdirSync(SOURCES_DIR).filter((f) => f.toLowerCase().endsWith('.pdf'));
  const parts: string[] = [];

  for (const file of files) {
    const bytes = new Uint8Array(fs.readFileSync(path.join(SOURCES_DIR, file)));
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    parts.push(normalizeText(text));
  }
  return parts.join(' ');
}

async function main(): Promise<void> {
  const errors: string[] = [];

  // 1. Validate questions.json
  const rawQuestions = JSON.parse(fs.readFileSync(QUESTIONS_PATH, 'utf8')) as unknown;
  const qParsed = z.array(questionSchema).safeParse(rawQuestions);
  if (!qParsed.success) {
    console.error('Question schema errors:', qParsed.error.issues.slice(0, 10));
    process.exit(1);
  }
  const questions = qParsed.data;

  // 2. Validate flashcards.json
  const rawCards = JSON.parse(fs.readFileSync(FLASHCARDS_PATH, 'utf8')) as unknown;
  const fParsed = z.array(flashcardSchema).safeParse(rawCards);
  if (!fParsed.success) {
    console.error('Flashcard schema errors:', fParsed.error.issues.slice(0, 10));
    process.exit(1);
  }
  const flashcards = fParsed.data;

  // 3. Unique IDs, option-answer consistency, no duplicate stems
  const seenQIds = new Set<string>();
  const seenStems = new Set<string>();
  const validLOs = new Set(LEARNING_OBJECTIVES.map((lo) => lo.id));
  const coveredLOs = new Set<string>();

  for (const q of questions) {
    if (seenQIds.has(q.id)) errors.push(`Duplicate question ID: ${q.id}`);
    seenQIds.add(q.id);

    const dedupeKey = (q.enonce.en + '|' + q.options.map((o) => o.texte.en).join('|'))
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (seenStems.has(dedupeKey)) errors.push(`Duplicate question content: ${q.id}`);
    seenStems.add(dedupeKey);

    if (!validLOs.has(q.objectif)) errors.push(`Unknown LO ${q.objectif} on ${q.id}`);
    coveredLOs.add(q.objectif);

    const optIds = new Set(q.options.map((o) => o.id));
    for (const ans of q.bonnes_reponses) {
      if (!optIds.has(ans)) errors.push(`Answer ${ans} not in options for ${q.id}`);
    }
    if (q.type === 'choix_unique' && q.bonnes_reponses.length !== 1) {
      errors.push(`choix_unique must have 1 answer on ${q.id}`);
    }
    if (q.type === 'choix_multiple' && q.bonnes_reponses.length < 2) {
      errors.push(`choix_multiple must have >= 2 answers on ${q.id}`);
    }
  }

  const seenCardIds = new Set<string>();
  for (const c of flashcards) {
    if (seenCardIds.has(c.id)) errors.push(`Duplicate flashcard ID: ${c.id}`);
    seenCardIds.add(c.id);
  }

  // 4. Verify every source.extrait exists in normalized PDF corpus
  const corpus = await buildNormalizedPdfCorpus();
  let missingExcerpts = 0;
  for (const q of questions) {
    const needle = normalizeText(q.source.extrait);
    if (!corpus.includes(needle)) {
      missingExcerpts += 1;
      errors.push(`Excerpt not found in PDFs for ${q.id}: "${q.source.extrait.slice(0, 50)}"`);
    }
  }

  // 5. Coverage report of the 64 LOs
  const uncoveredLOs = LEARNING_OBJECTIVES.filter((lo) => !coveredLOs.has(lo.id)).map((lo) => lo.id);

  console.log(`Validated ${questions.length} questions and ${flashcards.length} flashcards.`);
  console.log(`LO coverage: ${coveredLOs.size}/${LEARNING_OBJECTIVES.length} official objectives.`);
  if (uncoveredLOs.length > 0) {
    console.log(`Uncovered LOs (logged in docs/a-verifier.md): ${uncoveredLOs.join(', ')}`);
  }
  console.log(`PDF excerpt verification: ${questions.length - missingExcerpts}/${questions.length} matched.`);

  if (errors.length > 0) {
    console.error(`Validation failed with ${errors.length} error(s):`);
    for (const err of errors.slice(0, 15)) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log('ALL VALIDATION CHECKS PASSED.');
}

void main();
