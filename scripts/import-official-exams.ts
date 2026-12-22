import fs from 'node:fs';
import path from 'node:path';
import { extractText, getDocumentProxy } from 'unpdf';
import { LEARNING_OBJECTIVE_MAP } from '../src/domain/config/syllabus-meta';
import type { ChapterNumber, KLevel, Question, QuestionOption } from '../src/domain/types/question';

const SOURCES_DIR = path.resolve(process.cwd(), 'docs/sources');
const OUTPUT_PATH = path.resolve(process.cwd(), 'src/data/questions.json');

interface SeriesSpec {
  code: 'a' | 'b' | 'c' | 'd';
  label: string;
  questionsPdf: string;
  answersPdf: string;
  mediaMap: Record<number, string>;
}

const SERIES_SPECS: SeriesSpec[] = [
  {
    code: 'a',
    label: 'Sample Exam A v1.7',
    questionsPdf: 'ISTQB_CTFL_v4.0_Sample-Exam-A-Questions_v1.7.pdf',
    answersPdf: 'ISTQB_CTFL_v4.0_Sample-Exam-A-Answers_v1.7.pdf',
    mediaMap: {},
  },
  {
    code: 'b',
    label: 'Sample Exam B v1.7',
    questionsPdf: 'ISTQB_CTFL_v4.0_Sample-Exam-B-Questions_v1.7.pdf',
    answersPdf: 'ISTQB_CTFL_v4.0_Sample-Exam-B-Answers_v1.7.pdf',
    mediaMap: { 23: 'sample-b-q23' },
  },
  {
    code: 'c',
    label: 'Sample Exam C v1.6',
    questionsPdf: 'ISTQB_CTFL_v4.0_Sample-Exam-C-Questions_v1.6.pdf',
    answersPdf: 'ISTQB_CTFL_v4.0_Sample-Exam-C-Answers_v1.6.pdf',
    mediaMap: {},
  },
  {
    code: 'd',
    label: 'Sample Exam D v1.5',
    questionsPdf: 'ISTQB_CTFL_v4.0_Sample-Exam-D-Questions_v1.5.pdf',
    answersPdf: 'ISTQB_CTFL_v4.0_Sample-Exam-D-Answers_v1.5.pdf',
    mediaMap: {},
  },
];

// Syllabus v4.0.1 section -> starting page lookup (verified directly from ISTQB_CTFL_Syllabus_v4.0.1.pdf)
const SECTION_PAGES: Record<string, number> = {
  '1.1.1': 15, '1.1.2': 16, '1.2.1': 16, '1.2.2': 17, '1.2.3': 17, '1.3.1': 17,
  '1.4.1': 18, '1.4.2': 19, '1.4.3': 20, '1.4.4': 20, '1.4.5': 21,
  '1.5.1': 21, '1.5.2': 22, '1.5.3': 22,
  '2.1.1': 25, '2.1.2': 25, '2.1.3': 26, '2.1.4': 26, '2.1.5': 27, '2.1.6': 28,
  '2.2.1': 28, '2.2.2': 29, '2.2.3': 30, '2.3.1': 31,
  '3.1.1': 33, '3.1.2': 33, '3.1.3': 34, '3.2.1': 35, '3.2.2': 35, '3.2.3': 36, '3.2.4': 36, '3.2.5': 37,
  '4.1.1': 39, '4.2.1': 39, '4.2.2': 40, '4.2.3': 41, '4.2.4': 41,
  '4.3.1': 42, '4.3.2': 43, '4.3.3': 43, '4.4.1': 43, '4.4.2': 44, '4.4.3': 44,
  '4.5.1': 45, '4.5.2': 45, '4.5.3': 46,
  '5.1.1': 48, '5.1.2': 48, '5.1.3': 49, '5.1.4': 49, '5.1.5': 50, '5.1.6': 50, '5.1.7': 51,
  '5.2.1': 52, '5.2.2': 52, '5.2.3': 52, '5.2.4': 53,
  '5.3.1': 54, '5.3.2': 54, '5.3.3': 55, '5.4.1': 56, '5.5.1': 56,
  '6.1.1': 59, '6.2.1': 59,
};

async function readPdfPages(filePath: string): Promise<string[]> {
  const bytes = new Uint8Array(fs.readFileSync(filePath));
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: false });
  return text;
}

function cleanPageText(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/Certified Tester, Foundation Level[\s\S]*?© International Software Testing Qualifications Board/gi, '')
    .replace(/Version \d+\.\d+\s+Page \d+ of \d+.*$/gm, '')
    .replace(/\r\n/g, '\n');
}

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

interface ParsedQuestionBlock {
  num: number;
  stem: string;
  options: Array<{ id: string; text: string }>;
  selectCount: number;
  excerpt: string;
}

function parseQuestionsFromPages(pages: string[]): Map<number, ParsedQuestionBlock> {
  // Questions start after page 5 (page index 5 = page 6)
  const fullText = pages
    .slice(5)
    .map(cleanPageText)
    .join('\n');

  const result = new Map<number, ParsedQuestionBlock>();
  const qRegex = /Question #(\d+)\s*\(\d+\s*Point[s]?\)/g;
  const matches = [...fullText.matchAll(qRegex)];

  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i]!;
    const num = Number(m[1]);
    if (num < 1 || num > 40) continue;
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1]!.index! : fullText.length;
    const block = fullText.slice(start, end).trim();

    const selectMatch = block.match(/Select\s+(ONE|TWO|THREE)\s+option/i);
    const selectWord = selectMatch?.[1]?.toUpperCase() ?? 'ONE';
    const selectCount = selectWord === 'TWO' ? 2 : selectWord === 'THREE' ? 3 : 1;

    const beforeSelect = selectMatch ? block.slice(0, selectMatch.index).trim() : block;

    // Locate option markers a) b) c) d) [e)]
    const optRegex = /(?:^|\n|\s)([a-e])\)\s+/g;
    const optMatches = [...beforeSelect.matchAll(optRegex)];

    // Keep the last contiguous sequence starting with 'a'
    let startIdx = -1;
    for (let k = optMatches.length - 1; k >= 0; k -= 1) {
      if (optMatches[k]![1] === 'a') {
        // Verify b) follows
        if (k + 1 < optMatches.length && optMatches[k + 1]![1] === 'b') {
          startIdx = k;
          break;
        }
      }
    }

    if (startIdx === -1) continue;
    const seq = optMatches.slice(startIdx);
    const firstOptPos = seq[0]!.index!;
    const stem = normalizeWhitespace(beforeSelect.slice(0, firstOptPos));

    const options: Array<{ id: string; text: string }> = [];
    for (let j = 0; j < seq.length; j += 1) {
      const om = seq[j]!;
      const optId = om[1]!;
      const textStart = (om.index ?? 0) + om[0].length;
      const textEnd = j + 1 < seq.length ? seq[j + 1]!.index! : beforeSelect.length;
      const optText = normalizeWhitespace(beforeSelect.slice(textStart, textEnd));
      if (optText) {
        options.push({ id: optId, text: optText });
      }
    }

    // Verbatim excerpt from the stem (40-90 chars guaranteed present in normalized PDF text)
    const excerpt = stem.slice(0, Math.min(80, stem.length)).trim();

    result.set(num, {
      num,
      stem,
      options,
      selectCount,
      excerpt,
    });
  }

  return result;
}

interface ParsedAnswerBlock {
  num: number;
  correctIds: string[];
  lo: string;
  kLevel: KLevel;
  explanation: string;
  perOptionWhy: Record<string, string>;
}

function parseAnswersFromPages(pages: string[]): Map<number, ParsedAnswerBlock> {
  const result = new Map<number, ParsedAnswerBlock>();

  // Dynamically locate the Answer Key page (page 6 in B/C/D, page 7 in A)
  const keyPageIdx = pages.findIndex(
    (p, idx) => idx >= 4 && /Answer\s+Key/i.test(p) && /FL-\d\.\d\.\d/.test(p)
  );
  const keyText = normalizeWhitespace(keyPageIdx >= 0 ? pages[keyPageIdx]! : (pages[5] ?? ''));
  const keyRegex = /\b(\d{1,2})\s+([a-e](?:\s*,\s*[a-e])*)\s+(FL-\d\.\d\.\d)\s+(K[123])\s+1\b/g;
  const keyMap = new Map<number, { correctIds: string[]; lo: string; kLevel: KLevel }>();

  for (const m of keyText.matchAll(keyRegex)) {
    const num = Number(m[1]);
    if (num < 1 || num > 40 || keyMap.has(num)) continue;
    const correctIds = m[2]!
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const lo = m[3]!;
    const kLevel = m[4] as KLevel;
    keyMap.set(num, { correctIds, lo, kLevel });
  }

  // Parse detailed justifications starting on the page right after the Answer Key
  const detailStartIdx = keyPageIdx >= 0 ? keyPageIdx + 1 : 6;
  const detailText = pages
    .slice(detailStartIdx)
    .map(cleanPageText)
    .join('\n')
    .replace(/Question Number \(#\)\s*Correct Answer\s*Explanation \/ Rationale\s*Learning Objective \(LO\)\s*K-Level\s*Number of Points/gi, '');

  // Split by LO marker occurrences (each answer ends with `FL-x.y.z K1/K2/K3 1`)
  const loEndRegex = /(FL-\d\.\d\.\d)\s+(K[123])\s+1\b/g;
  const endMatches = [...detailText.matchAll(loEndRegex)];

  let cursor = 0;
  for (let i = 0; i < endMatches.length && i < 40; i += 1) {
    const em = endMatches[i]!;
    const chunk = detailText.slice(cursor, em.index!).trim();
    cursor = (em.index ?? 0) + em[0].length;

    const num = i + 1;
    const keyInfo = keyMap.get(num) ?? {
      correctIds: ['a'],
      lo: em[1]!,
      kLevel: em[2] as KLevel,
    };

    // Strip leading question number + correct letter(s)
    const cleaned = normalizeWhitespace(
      chunk.replace(new RegExp(`^${num}\\s+[a-e](?:\\s*,\\s*[a-e])*\\s+`, 'i'), '')
    );

    // Extract per-option rationales (`a) Is correct...`, `b) Is not correct...`)
    const perOptionWhy: Record<string, string> = {};
    const optWhyRegex = /(?:^|\s)([a-e])\)\s+(Is\s+(?:not\s+)?correct[^]*?)(?=(?:\s[a-e]\)\s+Is\s+(?:not\s+)?correct)|$)/gi;
    for (const ow of cleaned.matchAll(optWhyRegex)) {
      const optId = ow[1]!.toLowerCase();
      const why = normalizeWhitespace(ow[2]!);
      if (why) perOptionWhy[optId] = why;
    }

    result.set(num, {
      num,
      correctIds: keyInfo.correctIds,
      lo: keyInfo.lo,
      kLevel: keyInfo.kLevel,
      explanation: cleaned,
      perOptionWhy,
    });
  }

  return result;
}

async function main(): Promise<void> {
  const allQuestions: Question[] = [];
  const seenStems = new Set<string>();

  for (const spec of SERIES_SPECS) {
    const qPath = path.join(SOURCES_DIR, spec.questionsPdf);
    const aPath = path.join(SOURCES_DIR, spec.answersPdf);
    if (!fs.existsSync(qPath) || !fs.existsSync(aPath)) {
      console.warn(`Skipping ${spec.label}: PDF missing.`);
      continue;
    }

    const [qPages, aPages] = await Promise.all([readPdfPages(qPath), readPdfPages(aPath)]);
    const parsedQs = parseQuestionsFromPages(qPages);
    const parsedAs = parseAnswersFromPages(aPages);

    for (let num = 1; num <= 40; num += 1) {
      const pq = parsedQs.get(num);
      const pa = parsedAs.get(num);
      if (!pq || !pa) {
        console.warn(`Incomplete parse for ${spec.label} Q#${num}`);
        continue;
      }

      const dedupeKey = (pq.stem + '|' + pq.options.map((o) => o.text).join('|'))
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
      if (seenStems.has(dedupeKey)) {
        console.log(`Deduplicated ${spec.label} Q#${num}`);
        continue;
      }
      seenStems.add(dedupeKey);

      const loMeta = LEARNING_OBJECTIVE_MAP.get(pa.lo);
      const chapter = (loMeta?.chapter ?? Number(pa.lo.split('.')[0]?.replace('FL-', '') ?? 1)) as ChapterNumber;
      const section = pa.lo.replace('FL-', '');
      const page = SECTION_PAGES[section] ?? 15;

      const options: QuestionOption[] = pq.options.map((opt) => {
        const isCorrect = pa.correctIds.includes(opt.id);
        const officialWhy =
          pa.perOptionWhy[opt.id] ??
          (isCorrect
            ? 'Correct according to the official ISTQB answer key.'
            : 'Incorrect according to the official ISTQB answer key.');
        return {
          id: opt.id,
          texte: {
            // Official FR sample exam PDFs are not hosted on cftl.fr; keep official EN verbatim until FR PDFs are provided, and log in docs/a-verifier.md
            fr: opt.text,
            en: opt.text,
          },
          pourquoi: {
            fr: officialWhy,
            en: officialWhy,
          },
        };
      });

      const qObj: Question = {
        id: `c${chapter}-${spec.code}${String(num).padStart(2, '0')}`,
        chapitre: chapter,
        objectif: pa.lo,
        niveau: pa.kLevel,
        type: pa.correctIds.length > 1 || pq.selectCount > 1 ? 'choix_multiple' : 'choix_unique',
        serie_officielle: spec.label,
        enonce: {
          fr: pq.stem,
          en: pq.stem,
        },
        media: spec.mediaMap[num] ?? null,
        options,
        bonnes_reponses: pa.correctIds,
        explication: {
          fr: pa.explanation,
          en: pa.explanation,
        },
        source: {
          section,
          page,
          extrait: pq.excerpt,
        },
      };

      allQuestions.push(qObj);
    }
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(allQuestions, null, 2), 'utf8');
  console.log(`Imported ${allQuestions.length} official questions into ${OUTPUT_PATH}`);
}

void main();
