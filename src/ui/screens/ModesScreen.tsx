import React, { useState } from 'react';
import { Award, BookOpen, ClipboardCheck, Layers, Plane, Timer, WalletCards } from 'lucide-react';
import { SYLLABUS_CHAPTERS } from '../../domain/config/syllabus-meta';
import type { ChapterNumber, KLevel } from '../../domain/types/question';
import type { QuickMode } from './HomeScreen';

interface ModesScreenProps {
  dueErrorsCount: number;
  bestDefiStreak: number;
  onLaunchMode: (mode: QuickMode) => void;
  onStartTraining: (filter: { chapter?: ChapterNumber; kLevel?: KLevel }) => void;
  onStartGoldExam: (chapter: ChapterNumber) => void;
}

export const ModesScreen: React.FC<ModesScreenProps> = ({
  dueErrorsCount,
  bestDefiStreak,
  onLaunchMode,
  onStartTraining,
  onStartGoldExam,
}) => {
  const [subTab, setSubTab] = useState<'all' | 'training' | 'gold'>('all');
  const [selectedChapter, setSelectedChapter] = useState<ChapterNumber | 'all'>('all');
  const [selectedK, setSelectedK] = useState<KLevel | 'all'>('all');

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between px-4 pt-3 pb-2 gap-2.5">
      <header className="flex items-center justify-between gap-2 shrink-0">
        <h1 className="font-headline text-[26px] leading-none">Modes</h1>
        <div className="flex gap-1">
          {(
            [
              ['all', 'Tous'],
              ['training', 'Ciblé'],
              ['gold', 'Épreuve Or'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-2.5 py-1 rounded-[8px] border-2 border-[var(--ink)] font-label text-[11px] font-semibold ${
                subTab === id
                  ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                  : 'bg-[var(--surface-lowest)] text-[var(--on-surface)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {subTab === 'all' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-1.5">
          <button
            type="button"
            onClick={() => onLaunchMode('daily')}
            className="p-2.5 rounded-[12px] comic-btn-sm bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-between"
          >
            <div className="flex flex-col items-start">
              <span className="font-bold text-[15px]">Session du jour</span>
              <span className="font-label text-[10px] opacity-90">Adaptatif 40/40/20 · Sans cœur</span>
            </div>
            <span className="font-label text-[11px] font-semibold">Lancer</span>
          </button>

          <button
            type="button"
            onClick={() => onLaunchMode('pile')}
            className="p-2.5 rounded-[12px] comic-btn-sm bg-[var(--secondary-container)] text-[var(--on-secondary-container)] flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4" />
              <div className="flex flex-col items-start">
                <span className="font-bold text-[14px]">Vider la pile</span>
                <span className="font-label text-[10px]">Erreurs dues aujourd'hui</span>
              </div>
            </div>
            <span className="font-label text-[11px] font-semibold tabular-nums">
              {dueErrorsCount} dues
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('training')}
            className="p-2.5 rounded-[12px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--primary)]" />
              <div className="flex flex-col items-start">
                <span className="font-bold text-[14px]">Entraînement</span>
                <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                  Chapitre, objectif ou niveau K
                </span>
              </div>
            </div>
            <span className="font-label text-[11px]">Filtrer</span>
          </button>

          <button
            type="button"
            onClick={() => onLaunchMode('defi')}
            className="p-2.5 rounded-[12px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-[var(--tertiary)]" />
              <div className="flex flex-col items-start">
                <span className="font-bold text-[14px]">Défi</span>
                <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                  3 cœurs · Record {bestDefiStreak}
                </span>
              </div>
            </div>
            <span className="font-label text-[11px]">Jouer</span>
          </button>

          <button
            type="button"
            onClick={() => onLaunchMode('exam')}
            className="p-2.5 rounded-[12px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[var(--primary)]" />
              <div className="flex flex-col items-start">
                <span className="font-bold text-[14px]">Examen blanc</span>
                <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                  FR 60 min ou EN 75 min · 40 Q
                </span>
              </div>
            </div>
            <span className="font-label text-[11px]">Configurer</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onLaunchMode('express')}
              className="p-2.5 rounded-[12px] comic-btn-sm bg-[var(--surface-low)] flex flex-col items-start gap-0.5"
            >
              <Plane className="w-4 h-4 text-[var(--primary)]" />
              <span className="font-bold text-[14px]">Express avion</span>
              <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                5 Q · ~2 min
              </span>
            </button>

            <button
              type="button"
              onClick={() => onLaunchMode('flashcards')}
              className="p-2.5 rounded-[12px] comic-btn-sm bg-[var(--surface-low)] flex flex-col items-start gap-0.5"
            >
              <WalletCards className="w-4 h-4 text-[var(--secondary)]" />
              <span className="font-bold text-[14px]">Flashcards</span>
              <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                Mots-clés FR/EN
              </span>
            </button>
          </div>
        </main>
      )}

      {subTab === 'training' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <div className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-2">
            <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
              Chapitre
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedChapter('all')}
                className={`px-2 py-1.5 rounded-[8px] border-2 border-[var(--ink)] text-[12px] font-bold text-left ${
                  selectedChapter === 'all'
                    ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                    : 'bg-[var(--surface-low)]'
                }`}
              >
                Tous les chapitres
              </button>
              {SYLLABUS_CHAPTERS.map((ch) => (
                <button
                  key={ch.number}
                  type="button"
                  onClick={() => setSelectedChapter(ch.number)}
                  className={`px-2 py-1.5 rounded-[8px] border-2 border-[var(--ink)] text-[12px] font-bold text-left truncate ${
                    selectedChapter === ch.number
                      ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                      : 'bg-[var(--surface-low)]'
                  }`}
                >
                  Ch.{ch.number} {ch.titleFr}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-2">
            <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
              Niveau cognitif
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {(['all', 'K1', 'K2', 'K3'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSelectedK(k)}
                  className={`py-2 rounded-[8px] border-2 border-[var(--ink)] font-label text-[12px] font-semibold ${
                    selectedK === k
                      ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                      : 'bg-[var(--surface-low)]'
                  }`}
                >
                  {k === 'all' ? 'Tous' : k}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onStartTraining({
                chapter: selectedChapter === 'all' ? undefined : selectedChapter,
                kLevel: selectedK === 'all' ? undefined : selectedK,
              })
            }
            className="w-full py-3 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-headline text-[20px]"
          >
            Démarrer l'entraînement
          </button>
        </main>
      )}

      {subTab === 'gold' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <p className="text-[13px] text-[var(--on-surface-variant)]">
            Valide au moins 85 % sur une épreuve de chapitre (20 questions max) pour débloquer le badge Or dès que ta maîtrise atteint 90 %.
          </p>
          <div className="flex-1 flex flex-col justify-center gap-1.5">
            {SYLLABUS_CHAPTERS.map((ch) => (
              <button
                key={ch.number}
                type="button"
                onClick={() => onStartGoldExam(ch.number)}
                className="px-3 py-2 rounded-[10px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-between"
              >
                <span className="text-[13px] font-bold truncate">
                  Ch.{ch.number} {ch.titleFr}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border border-[var(--ink)] bg-[var(--gold)] text-[#1e1410] font-label text-[10px] font-semibold shrink-0">
                  <Award className="w-3 h-3" /> Épreuve Or
                </span>
              </button>
            ))}
          </div>
        </main>
      )}
    </div>
  );
};
