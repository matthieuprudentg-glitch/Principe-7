import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Clock,
  Grid,
  Strikethrough,
  X,
} from 'lucide-react';
import { systemClock } from '../../domain/clock';
import { OFFICIAL_EXAM_CONFIG } from '../../domain/config/exam-config';
import { SYLLABUS_CHAPTERS } from '../../domain/config/syllabus-meta';
import {
  createActiveExam,
  getExamRemainingMs,
  gradeExam,
  setExamAnswer,
  toggleEliminatedOption,
  toggleFlaggedQuestion,
} from '../../domain/exam-engine';
import type { ActiveExamState, ExamMode, ExamResultDetail } from '../../domain/types/exam';
import type { Language, Question } from '../../domain/types/question';
import type { ExamAttemptSummary } from '../../domain/types/progress';
import { RichText } from '../../lib/rich-text';
import { AutoFitBox } from '../components/AutoFitBox';
import { DiagramViewer } from '../components/DiagramViewer';

interface ExamScreenProps {
  allQuestions: Question[];
  activeExam: ActiveExamState | null;
  examHistory: ExamAttemptSummary[];
  onSaveActiveExam: (exam: ActiveExamState | null) => void;
  onFinishExam: (summary: ExamAttemptSummary) => void;
  onExit: () => void;
  onHaptic: (kind: 'tap' | 'selection' | 'success' | 'error' | 'warning' | 'heavy') => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

function formatTimer(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ExamScreen: React.FC<ExamScreenProps> = ({
  allQuestions,
  activeExam,
  examHistory,
  onSaveActiveExam,
  onFinishExam,
  onExit,
  onHaptic,
}) => {
  const language: Language = 'en';
  const [mode, setMode] = useState<ExamMode>('official_shuffled');
  const [selectedSeries, setSelectedSeries] = useState<string>('');
  const [heartsEnabled, setHeartsEnabled] = useState(false);
  const [showNavGrid, setShowNavGrid] = useState(false);
  const [resultDetail, setResultDetail] = useState<ExamResultDetail | null>(null);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    activeExam ? getExamRemainingMs(activeExam, systemClock) : 0
  );

  const availableSeries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of allQuestions) {
      counts.set(q.serie_officielle, (counts.get(q.serie_officielle) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [allQuestions]);

  const questionMap = useMemo(
    () => new Map(allQuestions.map((q) => [q.id, q])),
    [allQuestions]
  );

  // Real wall-clock timer
  useEffect(() => {
    if (!activeExam || activeExam.finished) return;
    const tick = () => {
      const rem = getExamRemainingMs(activeExam, systemClock);
      setRemainingMs(rem);
      if (rem === 0) {
        const graded = gradeExam(activeExam, allQuestions, systemClock);
        onFinishExam(graded.summary);
        onSaveActiveExam(null);
        setResultDetail(graded.detail);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeExam, allQuestions, onFinishExam, onSaveActiveExam]);

  const handleStartExam = () => {
    onHaptic('heavy');
    const seriesName =
      mode === 'official_series'
        ? selectedSeries || availableSeries[0]?.name || null
        : null;
    const exam = createActiveExam({
      allQuestions,
      examHistory,
      language,
      mode,
      seriesName,
      heartsEnabled,
      clock: systemClock,
    });
    onSaveActiveExam(exam);
    setResultDetail(null);
    setReviewIndex(null);
  };

  const handleSubmitExam = () => {
    if (!activeExam) return;
    const graded = gradeExam(activeExam, allQuestions, systemClock);
    onHaptic(graded.detail.passed ? 'success' : 'warning');
    onFinishExam(graded.summary);
    onSaveActiveExam(null);
    setResultDetail(graded.detail);
  };

  // 1. Setup screen (no active exam & no result yet)
  if (!activeExam && !resultDetail) {
    return (
      <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-3 flex flex-col justify-between gap-2.5 overflow-hidden">
        <header className="flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onExit}
            aria-label="Retour"
            className="w-9 h-9 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
          <h1 className="font-headline text-[24px] leading-none">Examen blanc</h1>
          <div className="w-9" />
        </header>

        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-1">
            <span className="font-bold text-[14px]">75 minutes · 40 questions</span>
            <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
              Questions en anglais (version officielle). Temps allongé prévu pour les non-anglophones.
            </span>
          </section>

          {/* Mode: Official shuffled vs Official series */}
          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-2">
            <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
              Format officiel (réussite 26/40, sans points négatifs)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('official_shuffled')}
                className={`p-2 rounded-[10px] border-2 border-[var(--ink)] text-left ${
                  mode === 'official_shuffled'
                    ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                    : 'bg-[var(--surface-low)]'
                }`}
              >
                <span className="font-bold text-[13px] block">Aléatoire officiel</span>
                <span className="font-label text-[9px] opacity-90">Quotas 8/6/4/11/9/2</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('official_series')}
                className={`p-2 rounded-[10px] border-2 border-[var(--ink)] text-left ${
                  mode === 'official_series'
                    ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                    : 'bg-[var(--surface-low)]'
                }`}
              >
                <span className="font-bold text-[13px] block">Série officielle</span>
                <span className="font-label text-[9px] opacity-90">A, B, C ou D</span>
              </button>
            </div>

            {mode === 'official_series' && availableSeries.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {availableSeries.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => setSelectedSeries(s.name)}
                    className={`px-2 py-1 rounded-[6px] border-2 border-[var(--ink)] font-label text-[10px] font-semibold ${
                      (selectedSeries || availableSeries[0]?.name) === s.name
                        ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                        : 'bg-[var(--surface-low)]'
                    }`}
                  >
                    {s.name} ({s.count} Q)
                  </button>
                ))}
              </div>
            )}

            <label className="flex items-center justify-between pt-1">
              <span className="text-[13px] font-medium">Cœurs optionnels (3 erreurs max)</span>
              <input
                type="checkbox"
                checked={heartsEnabled}
                onChange={(e) => setHeartsEnabled(e.target.checked)}
                className="w-4 h-4 accent-[var(--primary)]"
              />
            </label>
          </section>

          {/* Compact History */}
          <section className="p-2.5 rounded-[14px] comic-card-sm bg-[var(--surface-low)] flex flex-col gap-1">
            <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
              Derniers examens ({examHistory.length})
            </span>
            {examHistory.length === 0 ? (
              <span className="text-[12px] text-[var(--on-surface-variant)]">
                Aucun examen blanc enregistré.
              </span>
            ) : (
              <div className="flex flex-col gap-1">
                {examHistory.slice(-3).reverse().map((h) => (
                  <div key={h.id} className="flex items-center justify-between text-[12px]">
                    <span className="font-label text-[10px]">
                      {h.language.toUpperCase()} · {h.seriesName ?? 'Aléatoire'}
                    </span>
                    <span
                      className={`font-label text-[11px] font-bold ${
                        h.passed ? 'text-[var(--secondary)]' : 'text-[var(--error)]'
                      }`}
                    >
                      {h.score}/{h.totalQuestions} {h.passed ? 'Réussi' : 'Échec'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>

        <button
          type="button"
          onClick={handleStartExam}
          disabled={allQuestions.length === 0}
          className="w-full py-3 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-headline text-[21px] disabled:opacity-50"
        >
          Lancer l'examen (75 min)
        </button>
      </div>
    );
  }

  // 2. Result & Full Correction Review screen
  if (resultDetail) {
    const isEn = false; // interface toujours en français, questions en anglais
    if (reviewIndex !== null) {
      const item = resultDetail.questionResults[reviewIndex];
      const q = item ? questionMap.get(item.questionId) : undefined;
      if (item && q) {
        return (
          <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-3 flex flex-col justify-between gap-2 overflow-hidden">
            <header className="flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setReviewIndex(null)}
                className="px-2.5 py-1 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] font-label text-[11px]"
              >
                {isEn ? 'Summary' : 'Résumé'}
              </button>
              <span className="font-label text-[11px] tabular-nums">
                Q{reviewIndex + 1}/{resultDetail.totalQuestions} · {q.objectif}
              </span>
              <span
                className={`font-label text-[11px] font-bold ${
                  item.isCorrect ? 'text-[var(--secondary)]' : 'text-[var(--error)]'
                }`}
              >
                {item.isCorrect ? (isEn ? 'Correct' : 'Juste') : isEn ? 'Wrong' : 'Faux'}
              </span>
            </header>

            <main className="flex-1 min-h-0 p-3 rounded-[16px] comic-card bg-[var(--surface-lowest)] flex flex-col gap-1.5 overflow-hidden">
              <AutoFitBox fitKey={`rev-${q.id}`} minFontPx={9.5} maxFontPx={13.5}>
                <RichText text={q.enonce[language]} compact />
                {q.media && (
                  <div className="mt-1.5">
                    <DiagramViewer mediaKey={q.media} alt={`Schéma ${q.id}`} />
                  </div>
                )}
                <div className="mt-2 pt-2 border-t border-[var(--outline-variant)] flex flex-col gap-1">
                  <p className="font-bold text-[12px]">
                    Correction officielle (Sec. {q.source.section} · p. {q.source.page})
                  </p>
                  {(() => {
                    const correctOpts = q.options.filter((o) => item.correctIds.includes(o.id));
                    const wrongOpts = q.options.filter(
                      (o) => item.selectedIds.includes(o.id) && !item.correctIds.includes(o.id)
                    );
                    const hasDetailedWhy = correctOpts.every(
                      (o) => !/official ISTQB answer key\.$/i.test(o.pourquoi[language])
                    );
                    if (!hasDetailedWhy) {
                      return <RichText text={q.explication[language]} compact />;
                    }
                    return (
                      <div className="flex flex-col gap-1">
                        {correctOpts.map((opt) => (
                          <p key={opt.id} className="text-pretty">
                            <strong className="font-bold">Bonne réponse ({opt.texte[language]}) : </strong>
                            {opt.pourquoi[language]}
                          </p>
                        ))}
                        {wrongOpts.map((opt) => (
                          <p key={opt.id} className="text-pretty text-[var(--error)]">
                            <strong className="font-bold">Ton choix ({opt.texte[language]}) : </strong>
                            {opt.pourquoi[language]}
                          </p>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </AutoFitBox>
            </main>

            <footer className="grid grid-cols-2 gap-2 shrink-0">
              <button
                type="button"
                disabled={reviewIndex === 0}
                onClick={() => setReviewIndex((i) => Math.max(0, (i ?? 0) - 1))}
                className="py-2.5 rounded-[12px] comic-btn-sm bg-[var(--surface-lowest)] font-bold text-[14px] disabled:opacity-40"
              >
                {isEn ? 'Previous' : 'Précédente'}
              </button>
              <button
                type="button"
                disabled={reviewIndex + 1 >= resultDetail.questionResults.length}
                onClick={() =>
                  setReviewIndex((i) =>
                    Math.min(resultDetail.questionResults.length - 1, (i ?? 0) + 1)
                  )
                }
                className="py-2.5 rounded-[12px] comic-btn-sm bg-[var(--primary)] text-[var(--on-primary)] font-bold text-[14px] disabled:opacity-40"
              >
                {isEn ? 'Next' : 'Suivante'}
              </button>
            </footer>
          </div>
        );
      }
    }

    return (
      <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-3 flex flex-col justify-between gap-2.5 overflow-hidden">
        <header className="flex items-center justify-between shrink-0">
          <h1 className="font-headline text-[24px] leading-none">
            {isEn ? 'Exam Result' : 'Résultat examen'}
          </h1>
          <button
            type="button"
            onClick={onExit}
            className="w-9 h-9 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <div
            className={`p-3.5 rounded-[16px] comic-card flex items-center justify-between ${
              resultDetail.passed
                ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                : 'bg-[var(--error-container)] text-[var(--on-error-container)]'
            }`}
          >
            <div>
              <div className="font-headline text-[26px] leading-none">
                {resultDetail.passed
                  ? isEn
                    ? 'Passed'
                    : 'Réussi'
                  : isEn
                  ? 'Not Passed'
                  : 'Non atteint'}
              </div>
              <span className="font-label text-[11px]">
                {isEn
                  ? `Pass mark: ${resultDetail.passingScore}/${resultDetail.totalQuestions}`
                  : `Seuil : ${resultDetail.passingScore}/${resultDetail.totalQuestions}`}
              </span>
            </div>
            <div className="font-display text-[36px] tabular-nums leading-none">
              {resultDetail.score}/{resultDetail.totalQuestions}
            </div>
          </div>

          {/* Chapter breakdown */}
          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-1.5">
            <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
              {isEn ? 'Score by chapter' : 'Détail par chapitre'}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {SYLLABUS_CHAPTERS.map((ch) => {
                const sc = resultDetail.chapterScores[ch.number];
                return (
                  <div
                    key={ch.number}
                    className="px-2 py-1.5 rounded-[8px] border border-[var(--ink)] bg-[var(--surface-low)] flex items-center justify-between"
                  >
                    <span className="text-[12px] font-bold">Ch.{ch.number}</span>
                    <span className="font-label text-[11px] tabular-nums">
                      {sc.correct}/{sc.total}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Compact question result pills */}
          <section className="p-2.5 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-1.5">
            <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
              {isEn ? 'Tap a question to inspect correction' : 'Toucher une question pour voir sa correction'}
            </span>
            <div className="grid grid-cols-10 gap-1">
              {resultDetail.questionResults.map((qr, idx) => (
                <button
                  key={qr.questionId}
                  type="button"
                  onClick={() => setReviewIndex(idx)}
                  className={`h-6 rounded-[4px] border border-[var(--ink)] font-label text-[10px] font-bold ${
                    qr.isCorrect
                      ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                      : 'bg-[var(--error-container)] text-[var(--on-error-container)]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          </section>
        </main>

        <footer className="grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setReviewIndex(0)}
            className="py-2.5 rounded-[14px] comic-btn bg-[var(--surface-lowest)] font-bold text-[14px]"
          >
            {isEn ? 'Full review' : 'Corrigé complet'}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="py-2.5 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-bold text-[14px]"
          >
            {isEn ? 'Home' : 'Accueil'}
          </button>
        </footer>
      </div>
    );
  }

  // 3. Active Exam Runner (strictly locked to activeExam.language!)
  if (!activeExam) return null;
  const examLang = activeExam.language;
  const isEn = false; // interface toujours en français, questions en anglais
  const currentQId = activeExam.questionIds[activeExam.currentIndex]!;
  const currentQ = questionMap.get(currentQId);
  if (!currentQ) return null;

  const optionIds = activeExam.optionOrder[currentQId] ?? currentQ.options.map((o) => o.id);
  const orderedOptions = optionIds
    .map((id) => currentQ.options.find((o) => o.id === id))
    .filter((o): o is Question['options'][number] => Boolean(o));

  const selectedIds = activeExam.answers[currentQId] ?? [];
  const eliminatedIds = activeExam.eliminated[currentQId] ?? [];
  const isFlagged = activeExam.flagged.includes(currentQId);
  const answeredCount = Object.values(activeExam.answers).filter((a) => a.length > 0).length;

  return (
    <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-3 flex flex-col justify-between gap-2 overflow-hidden">
      {/* Exam Header: real-clock timer, flag, nav grid, finish */}
      <header className="flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExit}
            aria-label={isEn ? 'Pause and return home' : 'Mettre en pause'}
            className="w-9 h-9 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="px-2.5 py-1 rounded-[8px] border-2 border-[var(--ink)] bg-[var(--surface-lowest)] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[var(--primary)]" />
            <span className="font-label text-[13px] font-bold tabular-nums">
              {formatTimer(remainingMs)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onHaptic('tap');
                onSaveActiveExam(toggleFlaggedQuestion(activeExam, currentQId));
              }}
              aria-label={isEn ? 'Flag for review' : 'Marquer à revoir'}
              className={`w-9 h-9 rounded-[8px] comic-btn-sm flex items-center justify-center ${
                isFlagged
                  ? 'bg-[var(--tertiary-container)] text-[var(--on-tertiary-container)]'
                  : 'bg-[var(--surface-lowest)]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isFlagged ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowNavGrid((v) => !v)}
              aria-label={isEn ? 'Question navigator' : 'Navigation questions'}
              className="w-9 h-9 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
            >
              <Grid className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between font-label text-[11px] text-[var(--on-surface-variant)]">
          <span>
            Q{activeExam.currentIndex + 1}/{activeExam.questionIds.length} · Ch.{currentQ.chapitre} · {currentQ.niveau}
          </span>
          <span>
            {answeredCount}/{activeExam.questionIds.length} {isEn ? 'answered' : 'répondues'}
          </span>
        </div>
      </header>

      {/* Optional free navigation overlay */}
      {showNavGrid ? (
        <main className="flex-1 min-h-0 p-3 rounded-[16px] comic-card bg-[var(--surface-lowest)] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-headline text-[20px]">
              {isEn ? 'All Questions' : 'Toutes les questions'}
            </span>
            <button
              type="button"
              onClick={() => setShowNavGrid(false)}
              className="font-label text-[11px] underline"
            >
              {isEn ? 'Close' : 'Fermer'}
            </button>
          </div>

          <div className="grid grid-cols-8 gap-1.5">
            {activeExam.questionIds.map((qId, idx) => {
              const answered = (activeExam.answers[qId]?.length ?? 0) > 0;
              const flagged = activeExam.flagged.includes(qId);
              const isCurrent = idx === activeExam.currentIndex;
              return (
                <button
                  key={qId}
                  type="button"
                  onClick={() => {
                    onSaveActiveExam({ ...activeExam, currentIndex: idx });
                    setShowNavGrid(false);
                  }}
                  className={`h-8 rounded-[6px] border-2 border-[var(--ink)] font-label text-[11px] font-bold relative ${
                    isCurrent
                      ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                      : answered
                      ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                      : 'bg-[var(--surface-low)]'
                  }`}
                >
                  {idx + 1}
                  {flagged && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[var(--gold)] border border-[var(--ink)]" />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleSubmitExam}
            className="w-full py-2.5 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-headline text-[19px]"
          >
            {isEn ? 'Finish & Grade Exam' : 'Terminer et corriger l\'examen'}
          </button>
        </main>
      ) : (
        <>
          <main className="flex-1 min-h-0 flex flex-col">
            <article className="flex-1 min-h-0 p-3 rounded-[18px] comic-card bg-[var(--surface-lowest)] flex flex-col gap-1.5 overflow-hidden">
              {currentQ.type === 'choix_multiple' && (
                <span className="self-end font-label text-[10px] font-semibold px-1.5 py-0.5 rounded-[4px] border border-[var(--ink)] bg-[var(--tertiary-container)] text-[var(--on-tertiary-container)]">
                  {isEn
                    ? `Select ${currentQ.bonnes_reponses.length} options`
                    : `Choisir ${currentQ.bonnes_reponses.length} réponses`}
                </span>
              )}
              <AutoFitBox fitKey={`ex-${currentQ.id}`} minFontPx={10} maxFontPx={14.5}>
                <RichText text={currentQ.enonce[examLang]} />
                {currentQ.media && (
                  <div className="mt-1.5">
                    <DiagramViewer mediaKey={currentQ.media} alt={`Diagram ${currentQ.id}`} />
                  </div>
                )}
              </AutoFitBox>
            </article>
          </main>

          <section className="shrink-0 flex flex-col gap-1.5">
            {orderedOptions.map((opt, idx) => {
              const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
              const isSelected = selectedIds.includes(opt.id);
              const isEliminated = eliminatedIds.includes(opt.id);
              return (
                <div key={opt.id} className="flex items-stretch gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic('selection');
                      onSaveActiveExam(setExamAnswer(activeExam, currentQ, opt.id));
                    }}
                    className={`flex-1 px-2.5 py-1.5 rounded-[12px] comic-btn-sm flex items-center gap-2 text-left ${
                      isSelected
                        ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                        : 'bg-[var(--surface-lowest)]'
                    } ${isEliminated ? 'opacity-45' : ''}`}
                  >
                    <span className="font-label text-[11px] font-semibold px-1.5 py-0.5 rounded-[5px] border-2 border-[var(--ink)] bg-[var(--surface)] shrink-0">
                      {letter}
                    </span>
                    <span
                      className={`text-[12.5px] leading-[15px] font-medium ${
                        isEliminated ? 'line-through' : ''
                      }`}
                    >
                      {opt.texte[examLang]}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic('tap');
                      onSaveActiveExam(toggleEliminatedOption(activeExam, currentQId, opt.id));
                    }}
                    aria-label={isEn ? `Strike option ${letter}` : `Rayer l'option ${letter}`}
                    className={`w-10 rounded-[12px] comic-btn-sm flex items-center justify-center shrink-0 ${
                      isEliminated
                        ? 'bg-[var(--surface-variant)]'
                        : 'bg-[var(--surface-low)] text-[var(--on-surface-variant)]'
                    }`}
                  >
                    <Strikethrough className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </section>

          <footer className="shrink-0 grid grid-cols-12 gap-1.5 pt-0.5">
            <button
              type="button"
              disabled={activeExam.currentIndex === 0}
              onClick={() =>
                onSaveActiveExam({
                  ...activeExam,
                  currentIndex: Math.max(0, activeExam.currentIndex - 1),
                })
              }
              className="col-span-3 py-2 rounded-[12px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center disabled:opacity-40"
              aria-label={isEn ? 'Previous' : 'Précédente'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleSubmitExam}
              className="col-span-6 py-2 rounded-[12px] comic-btn-sm bg-[var(--surface-low)] font-label text-[11px] font-bold"
            >
              {isEn ? 'Finish exam' : 'Terminer'} ({OFFICIAL_EXAM_CONFIG.passingScore}/{activeExam.questionIds.length})
            </button>

            <button
              type="button"
              disabled={activeExam.currentIndex + 1 >= activeExam.questionIds.length}
              onClick={() =>
                onSaveActiveExam({
                  ...activeExam,
                  currentIndex: Math.min(
                    activeExam.questionIds.length - 1,
                    activeExam.currentIndex + 1
                  ),
                })
              }
              className="col-span-3 py-2 rounded-[12px] comic-btn-sm bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-center disabled:opacity-40"
              aria-label={isEn ? 'Next' : 'Suivante'}
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </footer>
        </>
      )}
    </div>
  );
};
