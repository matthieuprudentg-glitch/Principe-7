import React from 'react';
import logoPrincipe7 from '../../assets/logo-principe7.jpg';
import {
  BookOpen,
  ClipboardCheck,
  Flame,
  Layers,
  Moon,
  Plane,
  Play,
  RotateCcw,
  Snowflake,
  Sun,
  Timer,
  WalletCards,
  WifiOff,
} from 'lucide-react';
import type { ExamCountdown } from '../../domain/mastery-badges';
import type { HomeLayoutPreference } from '../../domain/types/progress';

export type QuickMode =
  | 'daily'
  | 'pile'
  | 'exam'
  | 'training'
  | 'defi'
  | 'express'
  | 'flashcards';

interface HomeScreenProps {
  layout: HomeLayoutPreference;
  isDark: boolean;
  onToggleTheme: () => void;
  streakDays: number;
  freezesAvailable: number;
  dueErrorsCount: number;
  todayAnswers: number;
  dailyGoal: number;
  offlineReady: boolean;
  isOffline: boolean;
  countdown: ExamCountdown | null;
  hasActiveExam: boolean;
  onLaunchMode: (mode: QuickMode) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  layout,
  isDark,
  onToggleTheme,
  streakDays,
  freezesAvailable,
  dueErrorsCount,
  todayAnswers,
  dailyGoal,
  offlineReady,
  isOffline,
  countdown,
  hasActiveExam,
  onLaunchMode,
}) => {
  const pct = Math.min(100, Math.round((todayAnswers / Math.max(1, dailyGoal)) * 100));
  const remaining = Math.max(0, dailyGoal - todayAnswers);

  if (layout === 'liste_compacte') {
    const circumference = 251.2;
    const dashOffset = circumference * (1 - pct / 100);

    return (
      <div className="flex-1 min-h-0 flex flex-col justify-between">
        {/* Stitch Accueil Liste Compacte Header */}
        <header className="px-4 pt-3 pb-1 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <div
              aria-label="Logo Principe 7"
              className="w-10 h-10 rounded-[8px] border-2 border-[var(--ink)] bg-[#fdf3d7] overflow-hidden shrink-0"
            >
              <img
                src={logoPrincipe7}
                alt="Principe 7"
                className="w-full h-full object-cover"
                draggable={false}
              />
            </div>
            <div className="flex flex-col">
              <h1 className="font-headline text-[21px] leading-none">Principe 7</h1>
              {offlineReady && (
                <span className="font-label text-[9px] text-[var(--secondary)] font-semibold">
                  {isOffline ? 'Mode avion actif' : 'Prêt hors ligne'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="px-2 py-1 rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface-low)] flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[var(--tertiary)]" />
              <span className="font-label text-[11px] font-semibold tabular-nums">
                {streakDays}j
              </span>
            </span>
            <span className="px-2 py-1 rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface-low)] flex items-center gap-1">
              <Snowflake className="w-3.5 h-3.5 text-[var(--secondary)]" />
              <span className="font-label text-[11px] font-semibold tabular-nums">
                {freezesAvailable}
              </span>
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Basculer le thème clair ou sombre"
              className="w-8 h-8 rounded-[6px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 px-4 py-1.5 flex flex-col justify-between gap-2">
          {/* Compact Hero Banner */}
          <section className="p-3 rounded-[18px] comic-card bg-[var(--surface-lowest)] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
                  Objectif du jour
                </span>
                <span className="font-headline text-[26px] tabular-nums leading-none">
                  {todayAnswers} / {dailyGoal} réponses
                </span>
                <button
                  type="button"
                  onClick={() => onLaunchMode('pile')}
                  className="inline-flex items-center gap-1 text-[var(--error)] text-left"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="text-[13px] font-medium">
                    {dueErrorsCount === 0
                      ? 'Pile d\'erreurs vide'
                      : `${dueErrorsCount} erreur${dueErrorsCount > 1 ? 's' : ''} à revoir`}
                  </span>
                </button>
              </div>

              <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                <svg className="w-14 h-14 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="var(--surface-variant)"
                    strokeWidth="11"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="var(--secondary)"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <span className="absolute font-label text-[11px] font-semibold tabular-nums">
                  {pct} %
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLaunchMode(hasActiveExam ? 'exam' : 'daily')}
              className="w-full px-3 py-2 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-between"
            >
              <span className="font-bold text-[15px]">
                {hasActiveExam ? 'Reprendre l\'examen blanc' : 'Continuer la session du jour'}
              </span>
              <Play className="w-5 h-5 fill-current" />
            </button>
          </section>

          {/* Compact 6-Mode Tactile List */}
          <section className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
              Choisir un mode
            </span>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => onLaunchMode('pile')}
                className="px-3 py-2 rounded-[8px] comic-btn-sm bg-[var(--secondary-container)] text-[var(--on-secondary-container)] flex items-center justify-between"
              >
                <span className="flex items-center gap-2 font-bold text-[14px]">
                  <Layers className="w-4 h-4" /> Vider la pile
                </span>
                <span className="font-label text-[11px] tabular-nums">{dueErrorsCount} dues</span>
              </button>

              <button
                type="button"
                onClick={() => onLaunchMode('training')}
                className="px-3 py-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex items-center justify-between"
              >
                <span className="flex items-center gap-2 font-bold text-[14px]">
                  <BookOpen className="w-4 h-4 text-[var(--primary)]" /> Entraînement
                </span>
                <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
                  Chapitre / K
                </span>
              </button>

              <button
                type="button"
                onClick={() => onLaunchMode('defi')}
                className="px-3 py-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex items-center justify-between"
              >
                <span className="flex items-center gap-2 font-bold text-[14px]">
                  <Timer className="w-4 h-4 text-[var(--tertiary)]" /> Défi
                </span>
                <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
                  3 cœurs
                </span>
              </button>

              <button
                type="button"
                onClick={() => onLaunchMode('exam')}
                className="px-3 py-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex items-center justify-between"
              >
                <span className="flex items-center gap-2 font-bold text-[14px]">
                  <ClipboardCheck className="w-4 h-4 text-[var(--primary)]" /> Examen blanc
                </span>
                <span className="font-label text-[11px] tabular-nums text-[var(--on-surface-variant)]">
                  40 Q · FR/EN
                </span>
              </button>

              <button
                type="button"
                onClick={() => onLaunchMode('express')}
                className="px-3 py-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex items-center justify-between"
              >
                <span className="flex items-center gap-2 font-bold text-[14px]">
                  <Plane className="w-4 h-4 text-[var(--primary)]" /> Express avion
                </span>
                <span className="font-label text-[11px] tabular-nums text-[var(--on-surface-variant)]">
                  5 Q · 2 min
                </span>
              </button>

              <button
                type="button"
                onClick={() => onLaunchMode('flashcards')}
                className="px-3 py-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex items-center justify-between"
              >
                <span className="flex items-center gap-2 font-bold text-[14px]">
                  <WalletCards className="w-4 h-4 text-[var(--secondary)]" /> Flashcards
                </span>
                <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
                  Mots-clés
                </span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // DEFAULT: Stitch Accueil Focus Pouce
  const circumference = 263.9;
  const dashOffset = circumference * (1 - pct / 100);

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between">
      {/* Header: Logo slot + title + offline indicator + theme toggle */}
      <header className="px-4 pt-3 pb-1 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <div
            aria-label="Logo Principe 7"
            className="w-11 h-11 rounded-[10px] border-2 border-[var(--ink)] bg-[#fdf3d7] overflow-hidden shrink-0 comic-card-sm"
          >
            <img
              src={logoPrincipe7}
              alt="Principe 7"
              className="w-full h-full object-cover"
              draggable={false}
            />
          </div>
          <div className="flex flex-col">
            <h1 className="font-headline text-[22px] leading-none">Principe 7</h1>
            <span className="font-label text-[10px] text-[var(--on-surface-variant)] flex items-center gap-1">
              {isOffline ? (
                <>
                  <WifiOff className="w-3 h-3" /> Hors ligne
                </>
              ) : offlineReady ? (
                'Prêt hors ligne'
              ) : (
                'ISTQB Fondation v4.0'
              )}
              {countdown && countdown.daysRemaining >= 0 ? ` · J-${countdown.daysRemaining}` : ''}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Basculer le thème clair ou sombre"
          className="w-10 h-10 rounded-[8px] comic-btn-sm bg-[var(--surface-lowest)] flex items-center justify-center"
        >
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </header>

      <main className="flex-1 min-h-0 px-4 py-1.5 flex flex-col justify-between gap-2.5">
        {/* Top 3-indicator bar: Série / Gels / Erreurs */}
        <section aria-label="Indicateurs du jour" className="grid grid-cols-3 gap-2">
          <div className="p-2 rounded-[8px] comic-card-sm bg-[var(--surface-low)] flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[var(--tertiary)] shrink-0" />
            <div className="flex flex-col">
              <span className="font-title font-bold text-[17px] tabular-nums leading-none">
                {streakDays} j
              </span>
              <span className="font-label text-[10px] text-[var(--on-surface-variant)]">Série</span>
            </div>
          </div>

          <div className="p-2 rounded-[8px] comic-card-sm bg-[var(--surface-low)] flex items-center gap-1.5">
            <Snowflake className="w-4 h-4 text-[var(--secondary)] shrink-0" />
            <div className="flex flex-col">
              <span className="font-title font-bold text-[17px] tabular-nums leading-none">
                {freezesAvailable}
              </span>
              <span className="font-label text-[10px] text-[var(--on-surface-variant)]">Gels</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onLaunchMode('pile')}
            className={`p-2 rounded-[8px] comic-btn-sm flex items-center gap-1.5 text-left ${
              dueErrorsCount > 0
                ? 'bg-[var(--error-container)] text-[var(--on-error-container)]'
                : 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
            }`}
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <div className="flex flex-col">
              <span className="font-title font-bold text-[17px] tabular-nums leading-none">
                {dueErrorsCount}
              </span>
              <span className="font-label text-[10px]">Erreurs</span>
            </div>
          </button>
        </section>

        {/* Central Hero Card: Daily Ring + Big Continuer button */}
        <section aria-label="Session en cours">
          <article className="p-4 rounded-[18px] comic-card bg-[var(--surface-lowest)] flex flex-col items-center gap-3">
            <div className="w-full flex items-center justify-between">
              <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
                Objectif du jour
              </span>
              <span className="font-label text-[11px] font-semibold text-[var(--secondary)]">
                {remaining === 0
                  ? 'Objectif atteint'
                  : `${remaining} réponse${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}`}
              </span>
            </div>

            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="var(--surface-variant)"
                  strokeWidth="10"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="var(--secondary)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-[28px] tabular-nums leading-none">
                  {todayAnswers}/{dailyGoal}
                </span>
                <span className="font-label text-[11px] font-semibold text-[var(--secondary)]">
                  {pct} %
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLaunchMode(hasActiveExam ? 'exam' : 'daily')}
              className="w-full px-4 py-3 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-between"
            >
              <div className="flex flex-col items-start">
                <span className="font-headline text-[22px] leading-tight">
                  {hasActiveExam ? 'Reprendre examen' : 'Continuer'}
                </span>
                <span className="font-label text-[11px] opacity-90">
                  {hasActiveExam ? 'Examen blanc en cours' : 'Session du jour adaptative'}
                </span>
              </div>
              <Play className="w-6 h-6 fill-current" />
            </button>
          </article>
        </section>

        {/* Bottom 3x2 Mode Pills (Thumb Zone) */}
        <section aria-label="Autres modes" className="flex flex-col gap-1">
          <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
            Accès rapide aux modes
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onLaunchMode('pile')}
              className="p-2 rounded-[8px] comic-btn-sm bg-[var(--secondary-container)] text-[var(--on-secondary-container)] flex flex-col items-start gap-1"
            >
              <Layers className="w-4 h-4" />
              <span className="text-[12px] font-bold leading-tight">Vider la pile</span>
            </button>

            <button
              type="button"
              onClick={() => onLaunchMode('exam')}
              className="p-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex flex-col items-start gap-1"
            >
              <ClipboardCheck className="w-4 h-4 text-[var(--primary)]" />
              <span className="text-[12px] font-bold leading-tight">Examen blanc</span>
            </button>

            <button
              type="button"
              onClick={() => onLaunchMode('training')}
              className="p-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex flex-col items-start gap-1"
            >
              <BookOpen className="w-4 h-4 text-[var(--primary)]" />
              <span className="text-[12px] font-bold leading-tight">Entraînement</span>
            </button>

            <button
              type="button"
              onClick={() => onLaunchMode('defi')}
              className="p-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex flex-col items-start gap-1"
            >
              <Timer className="w-4 h-4 text-[var(--tertiary)]" />
              <span className="text-[12px] font-bold leading-tight">Défi</span>
            </button>

            <button
              type="button"
              onClick={() => onLaunchMode('express')}
              className="p-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex flex-col items-start gap-1"
            >
              <Plane className="w-4 h-4 text-[var(--primary)]" />
              <span className="text-[12px] font-bold leading-tight">Express</span>
            </button>

            <button
              type="button"
              onClick={() => onLaunchMode('flashcards')}
              className="p-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)] flex flex-col items-start gap-1"
            >
              <WalletCards className="w-4 h-4 text-[var(--secondary)]" />
              <span className="text-[12px] font-bold leading-tight">Flashcards</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
