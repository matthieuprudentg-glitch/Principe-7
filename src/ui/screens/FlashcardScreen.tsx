import React, { useState } from 'react';
import { ArrowLeft, ArrowLeftRight, CheckCircle2, Hand, RefreshCw, Repeat2 } from 'lucide-react';
import type { Flashcard } from '../../domain/types/flashcard';
import { AutoFitBox } from '../components/AutoFitBox';

interface FlashcardScreenProps {
  cards: Flashcard[];
  onEvaluate: (cardId: string, knewIt: boolean) => void;
  onExit: () => void;
  onHaptic: (kind: 'tap' | 'selection' | 'success' | 'error' | 'warning' | 'heavy') => void;
}

export const FlashcardScreen: React.FC<FlashcardScreenProps> = ({
  cards,
  onEvaluate,
  onExit,
  onHaptic,
}) => {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reversed, setReversed] = useState(false);
  const [knewCount, setKnewCount] = useState(0);
  const [done, setDone] = useState(false);

  const card = cards[index];

  if (cards.length === 0 || done || !card) {
    return (
      <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-4 flex flex-col justify-between">
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            aria-label="Retour"
            className="w-10 h-10 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="font-headline text-[22px]">Flashcards</span>
          <div className="w-10" />
        </header>

        <main className="flex-1 flex flex-col items-center justify-center text-center">
          <div className="p-5 rounded-[18px] comic-card bg-[var(--surface-lowest)] flex flex-col items-center gap-2">
            <CheckCircle2 className="w-10 h-10 text-[var(--secondary)]" />
            <h2 className="font-headline text-[26px] leading-none">Série terminée</h2>
            <p className="font-label text-[12px] text-[var(--on-surface-variant)]">
              {knewCount} / {cards.length} connues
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

  const showingDefinition = reversed ? !flipped : flipped;

  const handleGrade = (knewIt: boolean) => {
    onHaptic(knewIt ? 'success' : 'warning');
    onEvaluate(card.id, knewIt);
    if (knewIt) setKnewCount((c) => c + 1);

    if (index + 1 >= cards.length) {
      setDone(true);
    } else {
      setIndex((i) => i + 1);
      setFlipped(false);
    }
  };

  return (
    <div className="h-[100dvh] w-full max-w-[430px] mx-auto px-4 py-4 flex flex-col justify-between gap-3 overflow-hidden">
      {/* Stitch Flashcard Header */}
      <header className="flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onExit}
          aria-label="Retour à l'accueil"
          className="w-10 h-10 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center">
          <span className="font-title font-bold text-[18px] leading-tight">Flashcards</span>
          <span className="font-label text-[11px] tabular-nums text-[var(--on-surface-variant)]">
            Carte {index + 1} / {cards.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onHaptic('tap');
              setReversed((r) => !r);
              setFlipped(false);
            }}
            aria-label="Inverser recto et verso"
            className={`w-9 h-9 rounded-[8px] comic-btn-sm flex items-center justify-center ${
              reversed
                ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                : 'bg-[var(--surface-lowest)]'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
          <span className="font-label text-[11px] px-2 py-1 rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface)] text-[var(--on-surface-variant)]">
            Ch. {card.chapitre}
          </span>
        </div>
      </header>

      {/* Stitch Cartoon Recto-Verso Card */}
      <main className="flex-1 min-h-0 flex flex-col items-center justify-center">
        <button
          type="button"
          onClick={() => {
            onHaptic('selection');
            setFlipped((f) => !f);
          }}
          aria-label="Retourner la carte"
          className="w-full h-full max-h-[420px] p-5 rounded-[24px] comic-card-lg bg-[var(--surface-lowest)] active:translate-x-[2px] active:translate-y-[2px] flex flex-col justify-between text-left"
        >
          <div className="w-full flex items-center justify-between shrink-0">
            <span className="font-label text-[11px] font-semibold px-2 py-0.5 rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface)]">
              {showingDefinition ? 'DÉFINITION' : 'MOT-CLÉ'}
            </span>
            <Repeat2 className="w-5 h-5 text-[var(--on-surface-variant)]" />
          </div>

          {!showingDefinition ? (
            <div className="w-full flex flex-col items-center text-center gap-3 my-auto">
              <h1 className="font-display text-[30px] leading-[34px]">{card.terme.fr}</h1>
              <div className="w-12 h-1 bg-[var(--outline-variant)]" />
              <p className="font-headline text-[22px] text-[var(--on-surface-variant)]">
                {card.terme.en}
              </p>
              {card.v401_ajout && (
                <span className="font-label text-[10px] px-2 py-0.5 rounded-[5px] border border-[var(--ink)] bg-[var(--tertiary-container)] text-[var(--on-tertiary-container)]">
                  Ajout v4.0.1
                </span>
              )}
            </div>
          ) : (
            <AutoFitBox fitKey={`fc-${card.id}-def`} minFontPx={12} maxFontPx={18} className="my-2">
              <p className="font-title font-bold text-pretty">{card.definition.fr}</p>
              <p className="text-[13px] text-[var(--on-surface-variant)] mt-2">
                {card.definition.en}
              </p>
              <div className="mt-3 inline-block px-2 py-1 rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface-low)]">
                <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                  {card.source.reference}
                </span>
              </div>
            </AutoFitBox>
          )}

          <div className="w-full flex items-center justify-center gap-1.5 text-[var(--on-surface-variant)] shrink-0">
            <Hand className="w-4 h-4" />
            <span className="font-label text-[11px]">
              {showingDefinition
                ? 'Cliquer pour voir le mot-clé'
                : 'Cliquer pour voir la définition'}
            </span>
          </div>
        </button>
      </main>

      {/* Stitch Bottom Actions: À revoir / Je savais */}
      <footer className="grid grid-cols-2 gap-3 pt-1 shrink-0">
        <button
          type="button"
          onClick={() => handleGrade(false)}
          className="py-3 px-3 rounded-[14px] comic-btn bg-[var(--error-container)] text-[var(--on-error-container)] flex items-center justify-center gap-2 font-bold text-[15px]"
        >
          <RefreshCw className="w-5 h-5" />
          <span>À revoir</span>
        </button>

        <button
          type="button"
          onClick={() => handleGrade(true)}
          className="py-3 px-3 rounded-[14px] comic-btn bg-[var(--secondary)] text-[var(--on-secondary)] flex items-center justify-center gap-2 font-bold text-[15px]"
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>Je savais</span>
        </button>
      </footer>
    </div>
  );
};
