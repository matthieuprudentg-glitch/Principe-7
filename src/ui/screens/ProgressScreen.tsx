import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Lock,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { AdaptiveProfile } from '../../domain/adaptive-engine';
import { SYLLABUS_CHAPTERS } from '../../domain/config/syllabus-meta';
import type {
  ExamReadinessReport,
  MosaicCell,
  WeekComparison,
} from '../../domain/mastery-badges';
import type {
  BadgeTier,
  ChapterBadgeState,
  DayCalendarStatus,
  SecretBadgeId,
} from '../../domain/types/progress';

interface ProgressScreenProps {
  readiness: ExamReadinessReport;
  chapterBadges: ChapterBadgeState[];
  mosaic: MosaicCell[];
  profile: AdaptiveProfile;
  calendarDays: Array<{ date: string; status: DayCalendarStatus; answersCount: number }>;
  weekComparison: WeekComparison;
  secretBadges: Record<SecretBadgeId, number | null>;
  onLaunchObjectiveMiniSession: (objectiveId: string) => void;
  onLaunchWeaknessSession: () => void;
}

const TIER_LABELS: Record<BadgeTier, string> = {
  none: '0',
  bronze: 'Bronze',
  silver: 'Argent',
  gold: 'Or',
};

const SECRET_BADGE_META: Array<{ id: SecretBadgeId; label: string; hint: string }> = [
  { id: 'first_pile_cleared', label: 'Pile à zéro', hint: 'Vider la pile d\'erreurs' },
  { id: 'streak_7', label: 'Série 7 jours', hint: '7 jours validés d\'affilée' },
  { id: 'streak_30', label: 'Série 30 jours', hint: '30 jours validés d\'affilée' },
  { id: 'streak_100', label: 'Série 100 jours', hint: '100 jours validés d\'affilée' },
  { id: 'perfect_session', label: 'Sans-faute', hint: '100 % sur une session' },
  { id: 'first_exam_passed', label: 'Premier blanc réussi', hint: 'Réussir un examen blanc' },
  { id: 'exam_passed_en', label: 'Blanc en anglais', hint: 'Réussir un examen en EN' },
  { id: 'three_exams_streak', label: 'Triplé d\'examens', hint: '3 examens réussis de suite' },
  { id: 'goal_validated_offline', label: 'Hors ligne', hint: 'Objectif validé en mode avion' },
];

export const ProgressScreen: React.FC<ProgressScreenProps> = ({
  readiness,
  chapterBadges,
  mosaic,
  profile,
  calendarDays,
  weekComparison,
  secretBadges,
  onLaunchObjectiveMiniSession,
  onLaunchWeaknessSession,
}) => {
  const [subTab, setSubTab] = useState<'mastery' | 'calendar' | 'badges'>('mastery');
  const [showReadinessInfo, setShowReadinessInfo] = useState(false);

  const masteredLoCount = mosaic.filter((c) => c.status === 'mastered').length;
  const progressingLoCount = mosaic.filter((c) => c.status === 'progressing').length;
  const fragileLoCount = mosaic.filter((c) => c.status === 'fragile').length;

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between px-4 pt-3 pb-1.5 gap-2 overflow-hidden">
      {/* Stitch Progression & Maîtrise Header */}
      <header className="flex items-center justify-between gap-2 shrink-0">
        <h1 className="font-headline text-[26px] leading-none">Maîtrise</h1>

        <button
          type="button"
          onClick={() => setShowReadinessInfo((v) => !v)}
          className="px-2.5 py-1 rounded-[10px] comic-btn-sm bg-[var(--secondary-container)] text-[var(--on-secondary-container)] flex items-center gap-1"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="font-label text-[11px] font-semibold tabular-nums">
            Prêt : {readiness.score} %
          </span>
        </button>
      </header>

      {/* Sub-navigation pills */}
      <div className="grid grid-cols-3 gap-1.5 shrink-0">
        {(
          [
            ['mastery', 'Mosaïque 64'],
            ['calendar', 'Calendrier'],
            ['badges', 'Badges'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`py-1 rounded-[8px] border-2 border-[var(--ink)] font-label text-[11px] font-semibold ${
              subTab === id
                ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                : 'bg-[var(--surface-lowest)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {showReadinessInfo && (
        <div className="p-2.5 rounded-[10px] border-2 border-[var(--ink)] bg-[var(--surface-low)] text-[12px] leading-[15px] shrink-0">
          {readiness.explanationFr}
        </div>
      )}

      {subTab === 'mastery' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
          {/* 6 Chapters with Bronze / Silver / Gold + tarnished indicator */}
          <section className="p-2 rounded-[12px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="font-title font-bold text-[15px]">6 chapitres</span>
              <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                Bronze 40 % · Argent 70 % · Or 90 %
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SYLLABUS_CHAPTERS.map((ch) => {
                const badge = chapterBadges.find((b) => b.chapter === ch.number);
                const tier = badge?.highestTierEarned ?? 'none';
                const pct = Math.round((badge?.masteryRatio ?? 0) * 100);
                const badgeBg =
                  tier === 'gold'
                    ? 'bg-[var(--gold)] text-[#1e1410]'
                    : tier === 'silver'
                    ? 'bg-[var(--silver)] text-white'
                    : tier === 'bronze'
                    ? 'bg-[var(--bronze)] text-white'
                    : 'bg-[var(--surface)] text-[var(--on-surface-variant)]';

                return (
                  <div
                    key={ch.number}
                    className="px-2 py-1 rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface-low)] flex items-center justify-between gap-1"
                  >
                    <span className="text-[12px] font-bold truncate">
                      Ch.{ch.number} ({pct} %)
                    </span>
                    <span
                      className={`font-label text-[9px] font-semibold px-1.5 py-0.5 rounded-[4px] border border-[var(--ink)] shrink-0 ${badgeBg} ${
                        badge?.tarnished ? 'opacity-60 border-dashed' : ''
                      }`}
                      title={badge?.tarnished ? 'Badge terni (maîtrise sous le seuil)' : undefined}
                    >
                      {TIER_LABELS[tier]}
                      {badge?.tarnished ? '*' : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 64-LO Interactive Mosaic (16 x 4) */}
          <section className="p-2 rounded-[12px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-title font-bold text-[15px]">64 objectifs (LO)</span>
              <span className="font-label text-[10px] tabular-nums text-[var(--on-surface-variant)]">
                {masteredLoCount} acquis · {progressingLoCount} en cours · {fragileLoCount} fragiles
              </span>
            </div>
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
            >
              {mosaic.map((cell) => {
                const colorClass =
                  cell.status === 'mastered'
                    ? 'bg-[var(--secondary)]'
                    : cell.status === 'progressing'
                    ? 'bg-[var(--tertiary-container)]'
                    : cell.status === 'fragile'
                    ? 'bg-[var(--error)]'
                    : 'bg-[var(--surface-high)]';
                return (
                  <button
                    key={cell.objectiveId}
                    type="button"
                    onClick={() => onLaunchObjectiveMiniSession(cell.objectiveId)}
                    aria-label={`${cell.objectiveId} ${cell.titleFr}`}
                    title={`${cell.objectiveId} (${cell.kLevel}) · ${Math.round(cell.masteryRatio * 100)} %`}
                    className={`h-4 rounded-[3px] border border-[var(--ink)] ${colorClass}`}
                  />
                );
              })}
            </div>
            <span className="font-label text-[9px] text-[var(--on-surface-variant)]">
              Toucher une case lance une mini-session sur cet objectif.
            </span>
          </section>

          {/* Top 3 Weaknesses & Top 3 Strengths + Targeted Session Button */}
          <section className="p-2.5 rounded-[12px] comic-card-sm bg-[var(--surface-low)] flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1 text-[var(--error)]">
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span className="font-label text-[10px] font-semibold">3 points faibles</span>
                </div>
                <ul className="flex flex-col gap-0.5 text-[11.5px] leading-[14px]">
                  {profile.weakestObjectives.slice(0, 3).map((lo) => (
                    <li key={lo.id} className="truncate font-medium">
                      {lo.id} ({lo.score} %)
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1 text-[var(--secondary)]">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span className="font-label text-[10px] font-semibold">3 points forts</span>
                </div>
                <ul className="flex flex-col gap-0.5 text-[11.5px] leading-[14px]">
                  {profile.strongestObjectives.length === 0 ? (
                    <li className="text-[var(--on-surface-variant)]">Commence une session</li>
                  ) : (
                    profile.strongestObjectives.slice(0, 3).map((lo) => (
                      <li key={lo.id} className="truncate font-medium">
                        {lo.id} ({lo.score} %)
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={onLaunchWeaknessSession}
              className="w-full py-2 px-3 rounded-[12px] comic-btn-sm bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-center gap-1.5 font-bold text-[14px]"
            >
              <Target className="w-4 h-4" />
              <span>Lancer une session ciblée</span>
            </button>
          </section>
        </main>
      )}

      {subTab === 'calendar' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-title font-bold text-[16px] flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> 28 derniers jours
              </span>
              <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
                Validé · Gelé · Manqué
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((day) => {
                const bg =
                  day.status === 'validated'
                    ? 'bg-[var(--secondary)] text-[var(--on-secondary)]'
                    : day.status === 'frozen'
                    ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)]'
                    : day.status === 'missed'
                    ? 'bg-[var(--error-container)] text-[var(--on-error-container)]'
                    : 'bg-[var(--surface-low)] text-[var(--on-surface-variant)]';
                return (
                  <div
                    key={day.date}
                    title={`${day.date} (${day.status}) · ${day.answersCount} réponses`}
                    className={`h-8 rounded-[6px] border-2 border-[var(--ink)] flex flex-col items-center justify-center font-label text-[10px] font-bold ${bg}`}
                  >
                    <span>{day.date.slice(8)}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Week over week comparison */}
          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-low)] flex flex-col gap-1.5">
            <span className="font-label text-[11px] text-[var(--on-surface-variant)]">
              Comparaison hebdomadaire (7 derniers jours vs précédents)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded-[10px] border-2 border-[var(--ink)] bg-[var(--surface-lowest)]">
                <span className="font-label text-[10px] text-[var(--on-surface-variant)] block">
                  Cette semaine
                </span>
                <span className="font-display text-[24px] tabular-nums leading-none">
                  {weekComparison.currentWeekAnswers}
                </span>
                <span className="font-label text-[10px] block">
                  {weekComparison.currentWeekValidatedDays} j validés
                </span>
              </div>
              <div className="p-2 rounded-[10px] border-2 border-[var(--ink)] bg-[var(--surface-lowest)]">
                <span className="font-label text-[10px] text-[var(--on-surface-variant)] block">
                  Semaine précédente
                </span>
                <span className="font-display text-[24px] tabular-nums leading-none">
                  {weekComparison.previousWeekAnswers}
                </span>
                <span className="font-label text-[10px] block">
                  {weekComparison.previousWeekValidatedDays} j validés
                </span>
              </div>
            </div>
          </section>
        </main>
      )}

      {subTab === 'badges' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <div className="grid grid-cols-3 gap-2">
            {SECRET_BADGE_META.map((b) => {
              const unlocked = secretBadges[b.id] !== null;
              return (
                <div
                  key={b.id}
                  className={`p-2 rounded-[12px] border-2 border-[var(--ink)] flex flex-col items-center text-center gap-1 ${
                    unlocked
                      ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)] comic-card-sm'
                      : 'bg-[var(--surface-low)] text-[var(--on-surface-variant)] border-dashed opacity-75'
                  }`}
                >
                  {unlocked ? (
                    <Award className="w-5 h-5 text-[var(--gold)]" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                  <span className="font-bold text-[11.5px] leading-tight">
                    {unlocked ? b.label : 'Badge secret'}
                  </span>
                  <span className="font-label text-[9px] leading-[11px]">{b.hint}</span>
                </div>
              );
            })}
          </div>
        </main>
      )}
    </div>
  );
};
