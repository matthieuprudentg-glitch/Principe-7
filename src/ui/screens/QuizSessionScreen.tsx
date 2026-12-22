import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flag,
  Heart,
  HelpCircle,
  RotateCcw,
  Strikethrough,
  X,
  XCircle,
} from 'lucide-react';
import { shuffleArray } from '../../domain/exam-engine';
import type { Language, Question } from '../../domain/types/question';
import { RichText } from '../../lib/rich-text';
import { AutoFitBox } from '../components/AutoFitBox';
import { DiagramViewer } from '../components/DiagramViewer';
import { ReportModal } from '../components/ReportModal';

export type QuizModeKind = 'daily' | 'training' | 'pile' | 'defi' | 'express' | 'gold_exam';

interface QuizSessionScreenProps {
  mode: QuizModeKind;
  title: string;
  questions: Question[];
  heartsEnabled: boolean;
  onAnswer: (question: Question, selectedIds: string[], lang: Language) => {
    isCorrect: boolean;
    justValidatedToday: boolean;
    pileJustCleared: boolean;
  };
  onMarkGuessed: (questionId: string) => void;
  onComplete: (summary: { correct: number; total: number; perfect: boolean; bestStreak: number }) => void;
  onRestart?: () => void;
  onExit: () => void;
  onHaptic: (kind: 'tap' | 'selection' | 'success' | 'error' | 'warning' | 'heavy') => void;
  dueTomorrowCount: number;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export const QuizSessionScreen: React.FC<QuizSessionScreenProps> = ({
  mode,
  title,
  questions,
  heartsEnabled,
  onAnswer,
  onMarkGuessed,
  onComplete,
  onRestart,
  onExit,
  onHaptic,
  dueTomorrowCount,
}) => {
  const [index, setIndex] = useState(0);
  const lang: Language = 'en';
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [lastCorrect, setLastCorrect] = useState(false);
  const [markedGuessed, setMarkedGuessed] = useState(false);
  const [hearts, setHearts] = useState(heartsEnabled ? 3 : 0);
  const [correctCount, setCorrectCount] = useState(0);
  const [, setDefiStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [outOfHearts, setOutOfHearts] = useState(false);
  const [goalReachedBanner, setGoalReachedBanner] = useState(false);
  const [pileClearedBanner, setPileClearedBanner] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showAllWhy, setShowAllWhy] = useState(false);

  const currentQuestion = questions[index];

  // Shuffle options deterministically per question index
  const shuffledOptions = useMemo(() => {
    if (!currentQuestion) return [];
    return shuffleArray(currentQuestion.options);
  }, [currentQuestion]);

  // Empty state (e.g. Vider la pile with 0 due errors)
  if (questions.length === 0) {
    return (
      <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-4 flex flex-col justify-between">
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            aria-label="Retour"
            className="w-9 h-9 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="font-headline text-[22px]">{title}</span>
          <div className="w-9" />
        </header>

        <main className="flex-1 flex flex-col items-center justify-center text-center gap-3 px-4">
          <div className="p-5 rounded-[18px] comic-card bg-[var(--secondary-container)] text-[var(--on-secondary-container)] flex flex-col items-center gap-2">
            <CheckCircle2 className="w-10 h-10" />
            <h2 className="font-headline text-[26px] leading-none">
              {mode === 'pile' ? 'Pile d\'erreurs vide' : 'Aucune question disponible'}
            </h2>
            <p className="text-[14px]">
              {mode === 'pile'
                ? `Aucune erreur due aujourd'hui. Erreurs prévues demain : ${dueTomorrowCount}.`
                : 'Aucune question ne correspond à ce filtre dans la banque actuelle.'}
            </p>
          </div>
        </main>

        <button
          type="button"
          onClick={onExit}
          className="w-full py-3 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-headline text-[20px]"
        >
          Retour à l'accueil
        </button>
      </div>
    );
  }

  // End-of-session or Out-of-hearts screen
  if (finished || outOfHearts || !currentQuestion) {
    const answeredTotal = outOfHearts ? index + 1 : questions.length;
    const pct = Math.round((correctCount / Math.max(1, answeredTotal)) * 100);
    return (
      <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-4 flex flex-col justify-between gap-3">
        <header className="flex items-center justify-between">
          <span className="font-label text-[11px] text-[var(--on-surface-variant)]">{title}</span>
          <button
            type="button"
            onClick={onExit}
            aria-label="Fermer"
            className="w-9 h-9 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 flex flex-col justify-center gap-3">
          <article className="p-5 rounded-[18px] comic-card bg-[var(--surface-lowest)] flex flex-col items-center text-center gap-2.5">
            <h1 className="font-headline text-[28px] leading-none">
              {outOfHearts
                ? 'Fin de la série'
                : goalReachedBanner
                ? 'Objectif du jour atteint'
                : pileClearedBanner
                ? 'Pile d\'erreurs vidée'
                : 'Session terminée'}
            </h1>
            <div className="font-display text-[42px] tabular-nums leading-none text-[var(--primary)]">
              {correctCount} / {answeredTotal}
            </div>
            <span className="font-label text-[12px] text-[var(--on-surface-variant)]">
              {pct} % de bonnes réponses
              {mode === 'defi' ? ` · Meilleure série ${bestStreak}` : ''}
            </span>
            {mode === 'gold_exam' && (
              <span
                className={`px-3 py-1 rounded-[8px] border-2 border-[var(--ink)] font-label text-[12px] font-semibold ${
                  pct >= 85
                    ? 'bg-[var(--gold)] text-[#1e1410]'
                    : 'bg-[var(--error-container)] text-[var(--on-error-container)]'
                }`}
              >
                {pct >= 85 ? 'Épreuve Or validée (≥ 85 %)' : 'Seuil Or non atteint (85 % requis)'}
              </span>
            )}
            <p className="text-[13px] text-[var(--on-surface-variant)]">
              Erreurs prévues demain : <strong className="tabular-nums">{dueTomorrowCount}</strong>
            </p>
          </article>
        </main>

        <footer className="flex flex-col gap-2">
          {outOfHearts && onRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-3 rounded-[14px] comic-btn bg-[var(--secondary)] text-[var(--on-secondary)] font-headline text-[20px] flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" /> Relancer aussitôt
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="w-full py-3 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-headline text-[20px]"
          >
            Retour à l'accueil
          </button>
        </footer>
      </div>
    );
  }

  const isMulti = currentQuestion.type === 'choix_multiple';
  const requiredSelections = currentQuestion.bonnes_reponses.length;
  const progressPct = Math.round(((index + 1) / questions.length) * 100);

  const handleSelectOption = (optionId: string) => {
    if (submitted) return;
    if (!isMulti) {
      onHaptic('selection');
      submitAnswer([optionId]);
      return;
    }

    onHaptic('tap');
    setSelectedIds((prev) =>
      prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]
    );
  };

  const submitAnswer = (chosen: string[]) => {
    const res = onAnswer(currentQuestion, chosen, lang);
    setSelectedIds(chosen);
    setSubmitted(true);
    setLastCorrect(res.isCorrect);
    setMarkedGuessed(false);
    setShowAllWhy(false);

    if (res.justValidatedToday) setGoalReachedBanner(true);
    if (res.pileJustCleared) setPileClearedBanner(true);

    if (res.isCorrect) {
      onHaptic('success');
      setCorrectCount((c) => c + 1);
      setDefiStreak((s) => {
        const next = s + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
    } else {
      onHaptic('error');
      setDefiStreak(0);
      if (heartsEnabled) {
        setHearts((h) => Math.max(0, h - 1));
      }
    }
  };

  const handleToggleEliminate = (optionId: string) => {
    if (submitted) return;
    onHaptic('tap');
    setEliminatedIds((prev) =>
      prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]
    );
  };

  const handleNext = () => {
    onHaptic('tap');
    if (heartsEnabled && hearts === 0) {
      setOutOfHearts(true);
      onComplete({
        correct: correctCount,
        total: index + 1,
        perfect: false,
        bestStreak,
      });
      return;
    }

    if (index + 1 >= questions.length) {
      setFinished(true);
      onComplete({
        correct: correctCount,
        total: questions.length,
        perfect: correctCount === questions.length && questions.length >= 5,
        bestStreak,
      });
      return;
    }

    setIndex((i) => i + 1);
    setSelectedIds([]);
    setEliminatedIds([]);
    setSubmitted(false);
    setMarkedGuessed(false);
    setShowAllWhy(false);
  };

  const handleGuessed = () => {
    if (markedGuessed) return;
    onHaptic('warning');
    onMarkGuessed(currentQuestion.id);
    setMarkedGuessed(true);
  };

  const correctOptions = shuffledOptions.filter((o) =>
    currentQuestion.bonnes_reponses.includes(o.id)
  );
  const wrongChosenOptions = shuffledOptions.filter(
    (o) => selectedIds.includes(o.id) && !currentQuestion.bonnes_reponses.includes(o.id)
  );

  return (
    <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-3 flex flex-col justify-between gap-2 overflow-hidden">
      {/* Header matching Stitch QuestionQcm & Correction */}
      <header className="flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            aria-label="Quitter la session"
            className="w-9 h-9 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>

          <div
            className="flex-1 h-3 rounded-full border-2 border-[var(--ink)] bg-[var(--surface-high)] overflow-hidden"
            role="progressbar"
            aria-valuenow={index + 1}
            aria-valuemin={1}
            aria-valuemax={questions.length}
          >
            <div
              className="h-full bg-[var(--primary)] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <span className="font-label text-[11px] font-semibold tabular-nums text-[var(--on-surface-variant)] shrink-0">
            {index + 1}/{questions.length}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-label text-[11px] text-[var(--on-surface-variant)] truncate">
              Ch. {currentQuestion.chapitre} · {currentQuestion.source.section} ·{' '}
              {currentQuestion.niveau}
            </span>
            {heartsEnabled && (
              <span className="inline-flex items-center gap-0.5 text-[var(--error)]" aria-label={`${hearts} cœurs`}>
                {Array.from({ length: 3 }, (_, i) => (
                  <Heart
                    key={i}
                    className={`w-3.5 h-3.5 ${i < hearts ? 'fill-current' : 'opacity-25'}`}
                  />
                ))}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowReport(true)}
              aria-label="Signaler cette question"
              className="w-8 h-8 rounded-[6px] comic-btn-sm bg-[var(--surface-lowest)] text-[var(--on-surface-variant)] flex items-center justify-center"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* BODY: Question View vs Correction View (matching Stitch exactly) */}
      {!submitted ? (
        <>
          <main className="flex-1 min-h-0 flex flex-col">
            <article className="flex-1 min-h-0 p-3 rounded-[18px] comic-card bg-[var(--surface-lowest)] flex flex-col gap-1.5 overflow-hidden">
              <div className="flex items-center justify-between shrink-0">
                <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                  {currentQuestion.serie_officielle} · p. {currentQuestion.source.page}
                </span>
                {isMulti && (
                  <span className="font-label text-[10px] font-semibold px-1.5 py-0.5 rounded-[4px] border border-[var(--ink)] bg-[var(--tertiary-container)] text-[var(--on-tertiary-container)]">
                    Choisir {requiredSelections} réponses
                  </span>
                )}
              </div>

              <AutoFitBox fitKey={`${currentQuestion.id}-${lang}-q`} minFontPx={10} maxFontPx={15}>
                <RichText text={currentQuestion.enonce[lang]} />
                {currentQuestion.media && (
                  <div className="mt-1.5">
                    <DiagramViewer
                      mediaKey={currentQuestion.media}
                      alt={`Schéma ${currentQuestion.id}`}
                    />
                  </div>
                )}
              </AutoFitBox>
            </article>
          </main>

          <section aria-label="Options de réponse" className="shrink-0 flex flex-col gap-1.5">
            {shuffledOptions.map((opt, idx) => {
              const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
              const isSelected = selectedIds.includes(opt.id);
              const isEliminated = eliminatedIds.includes(opt.id);
              return (
                <div key={opt.id} className="flex items-stretch gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectOption(opt.id)}
                    className={`flex-1 px-2.5 py-2 rounded-[12px] comic-btn-sm flex items-center gap-2 text-left transition-opacity ${
                      isSelected
                        ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                        : 'bg-[var(--surface-lowest)] text-[var(--on-surface)]'
                    } ${isEliminated ? 'opacity-45' : ''}`}
                  >
                    <span className="font-label text-[11px] font-semibold px-1.5 py-0.5 rounded-[5px] border-2 border-[var(--ink)] bg-[var(--surface)] shrink-0">
                      {letter}
                    </span>
                    <span
                      className={`text-[13px] leading-[16px] font-medium ${
                        isEliminated ? 'line-through' : ''
                      }`}
                    >
                      {opt.texte[lang]}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleEliminate(opt.id)}
                    aria-label={`Rayer l'option ${letter}`}
                    aria-pressed={isEliminated}
                    className={`w-10 rounded-[12px] comic-btn-sm flex items-center justify-center shrink-0 ${
                      isEliminated
                        ? 'bg-[var(--surface-variant)] text-[var(--on-surface)]'
                        : 'bg-[var(--surface-low)] text-[var(--on-surface-variant)]'
                    }`}
                  >
                    <Strikethrough className="w-4 h-4" />
                  </button>
                </div>
              );
            })}

            {isMulti && (
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => submitAnswer(selectedIds)}
                className="w-full py-2.5 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-headline text-[19px] disabled:opacity-50"
              >
                Valider ({selectedIds.length}/{requiredSelections})
              </button>
            )}
          </section>
        </>
      ) : (
        <>
          {/* Stitch Correction Screen */}
          <main className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
            {/* Verdict banner */}
            <div
              className={`shrink-0 px-3 py-2 rounded-[12px] comic-card-sm flex items-center justify-between ${
                lastCorrect
                  ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                  : 'bg-[var(--error-container)] text-[var(--on-error-container)]'
              }`}
            >
              <div className="flex items-center gap-2">
                {lastCorrect ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 shrink-0" />
                )}
                <span className="font-headline text-[21px] leading-none">
                  {lastCorrect ? 'Bonne réponse' : 'Réponse incorrecte'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAllWhy((v) => !v)}
                className="font-label text-[10px] font-semibold underline"
              >
                {showAllWhy ? 'Voir résumé' : 'Toutes les options'}
              </button>
            </div>

            {!showAllWhy ? (
              <>
                {/* Compact comparison */}
                <section className="shrink-0 flex flex-col gap-1.5">
                  {correctOptions.map((opt) => (
                    <div
                      key={opt.id}
                      className="px-2.5 py-1.5 rounded-[10px] border-2 border-[var(--ink)] bg-[var(--secondary-container)] text-[var(--on-secondary-container)] flex items-center justify-between gap-2"
                    >
                      <span className="text-[12px] leading-[15px] font-bold">
                        {opt.texte[lang]}
                      </span>
                      <span className="font-label text-[10px] font-semibold shrink-0 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Correcte
                      </span>
                    </div>
                  ))}
                  {wrongChosenOptions.map((opt) => (
                    <div
                      key={opt.id}
                      className="px-2.5 py-1.5 rounded-[10px] border-2 border-[var(--ink)] bg-[var(--error-container)] text-[var(--on-error-container)] flex items-center justify-between gap-2"
                    >
                      <span className="text-[12px] leading-[15px] font-medium">
                        {opt.texte[lang]}
                      </span>
                      <span className="font-label text-[10px] font-semibold shrink-0 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Ton choix
                      </span>
                    </div>
                  ))}
                </section>

                {/* Sourced explanation card */}
                <article className="flex-1 min-h-0 p-3 rounded-[16px] comic-card bg-[var(--surface-lowest)] flex flex-col gap-1.5 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <h2 className="font-title font-bold text-[16px]">Explication</h2>
                    <span className="font-label text-[10px] px-2 py-0.5 rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface)] text-[var(--on-surface-variant)]">
                      Sec. {currentQuestion.source.section} · p. {currentQuestion.source.page}
                    </span>
                  </div>
                  <AutoFitBox fitKey={`${currentQuestion.id}-${lang}-exp`} minFontPx={9.5} maxFontPx={14}>
                    {correctOptions.every((o) => !/official ISTQB answer key\.$/i.test(o.pourquoi[lang])) ? (
                      <div className="flex flex-col gap-1.5">
                        {correctOptions.map((opt) => (
                          <p key={opt.id} className="text-pretty">
                            <strong className="font-bold">Bonne réponse : </strong>
                            {opt.pourquoi[lang]}
                          </p>
                        ))}
                        {wrongChosenOptions.map((opt) => (
                          <p key={opt.id} className="text-pretty text-[var(--error)]">
                            <strong className="font-bold">Ton choix : </strong>
                            {opt.pourquoi[lang]}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <RichText text={currentQuestion.explication[lang]} compact />
                    )}
                    <p className="font-label text-[10px] text-[var(--on-surface-variant)] mt-1">
                      Source : {currentQuestion.serie_officielle} ({currentQuestion.objectif})
                    </p>
                  </AutoFitBox>
                </article>
              </>
            ) : (
              /* Per-option official justifications view */
              <article className="flex-1 min-h-0 p-3 rounded-[16px] comic-card bg-[var(--surface-lowest)] flex flex-col gap-1 overflow-hidden">
                <AutoFitBox fitKey={`${currentQuestion.id}-${lang}-why`} minFontPx={9.5} maxFontPx={12.5}>
                  <div className="flex flex-col gap-1.5">
                    {shuffledOptions.map((opt, idx) => {
                      const isRight = currentQuestion.bonnes_reponses.includes(opt.id);
                      return (
                        <div
                          key={opt.id}
                          className={`p-1.5 rounded-[8px] border border-[var(--ink)] ${
                            isRight ? 'bg-[var(--secondary-container)]/50' : 'bg-[var(--surface-low)]'
                          }`}
                        >
                          <span className="font-label text-[10px] font-bold mr-1">
                            {OPTION_LETTERS[idx]} ({isRight ? 'Juste' : 'Faux'}) :
                          </span>
                          <span>{opt.pourquoi[lang]}</span>
                        </div>
                      );
                    })}
                  </div>
                </AutoFitBox>
              </article>
            )}
          </main>

          {/* Bottom actions matching Stitch Correction */}
          <footer className="shrink-0 grid grid-cols-12 gap-2 pt-1">
            {lastCorrect && (
              <button
                type="button"
                onClick={handleGuessed}
                className={`col-span-5 py-2.5 px-2 rounded-[14px] comic-btn flex items-center justify-center gap-1 font-bold text-[14px] ${
                  markedGuessed
                    ? 'bg-[var(--tertiary-container)] text-[var(--on-tertiary-container)]'
                    : 'bg-[var(--surface-lowest)] text-[var(--on-surface)]'
                }`}
              >
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span>{markedGuessed ? 'En pile' : 'J\'ai deviné'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className={`${
                lastCorrect ? 'col-span-7' : 'col-span-12'
              } py-2.5 px-4 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-center gap-1.5 font-bold text-[15px]`}
            >
              <span>{index + 1 >= questions.length ? 'Terminer' : 'Suivant'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </footer>
        </>
      )}

      {showReport && (
        <ReportModal
          questionId={currentQuestion.id}
          language={lang}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
};
