import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { systemClock } from './domain/clock';
import { buildAdaptiveSession, computeAdaptiveProfile } from './domain/adaptive-engine';
import { shuffleArray } from './domain/exam-engine';
import {
  computeAllChapterBadges,
  computeExamCountdown,
  computeExamReadiness,
  computeObjectiveMosaic,
  computeWeekComparison,
  getGoldExamQuestionCount,
} from './domain/mastery-badges';
import {
  applyChapterGoldExamResult,
  applyCompletedExam,
  applyFlashcardReview,
  applyQuizAnswer,
  markLastAnswerAsGuessed,
  recordPerfectSession,
} from './domain/session-reducer';
import { countItemsDueTomorrow, getDuePileItems } from './domain/spaced-repetition';
import { createInitialProgressState } from './domain/state-factory';
import {
  evaluateStreakUpToToday,
  getCalendarDays,
  updateDailyGoal,
} from './domain/streak-engine';
import {
  createExportJson,
  mergeProgressStates,
  parseAndValidateImportJson,
} from './domain/sync-merge';
import type { ActiveExamState } from './domain/types/exam';
import type { Flashcard } from './domain/types/flashcard';
import type { ChapterNumber, KLevel, Question } from './domain/types/question';
import type { DailyGoalOption, UserProgressState, UserSettings } from './domain/types/progress';
import questionsJson from './data/questions.json';
import flashcardsJson from './data/flashcards.json';
import {
  deleteAccountGdpr,
  fetchCurrentUser,
  logoutAccount,
  requestMagicLink,
  subscribePushOnServer,
  syncPullProgress,
  syncPushProgress,
  unsubscribePushOnServer,
  verifyMagicToken,
  type AuthUser,
} from './lib/api-client';
import { useAppHaptics } from './lib/haptics';
import {
  clearAllLocalData,
  clearSyncDirty,
  loadActiveExam,
  loadLocalProgress,
  requestPersistentStorage,
  saveActiveExam,
  saveLocalProgress,
} from './storage/db';
import { BottomNav, type MainTab } from './ui/components/BottomNav';
import { ExamScreen } from './ui/screens/ExamScreen';
import { FlashcardScreen } from './ui/screens/FlashcardScreen';
import { HomeScreen, type QuickMode } from './ui/screens/HomeScreen';
import { ModesScreen } from './ui/screens/ModesScreen';
import { ProgressScreen } from './ui/screens/ProgressScreen';
import { QuizSessionScreen, type QuizModeKind } from './ui/screens/QuizSessionScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';

const ALL_QUESTIONS = questionsJson as unknown as Question[];
const ALL_FLASHCARDS = flashcardsJson as unknown as Flashcard[];

type ActiveView =
  | { kind: 'tabs' }
  | {
      kind: 'quiz';
      mode: QuizModeKind;
      title: string;
      questions: Question[];
      heartsEnabled: boolean;
      goldChapter?: ChapterNumber;
    }
  | { kind: 'exam' }
  | { kind: 'flashcards'; cards: Flashcard[] };

export const App: React.FC<{ offlineReady: boolean }> = ({ offlineReady }) => {
  const [state, setState] = useState<UserProgressState>(() =>
    createInitialProgressState(systemClock)
  );
  const [activeExam, setActiveExam] = useState<ActiveExamState | null>(null);
  const [tab, setTab] = useState<MainTab>('home');
  const [view, setView] = useState<ActiveView>({ kind: 'tabs' });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const stateRef = useRef<UserProgressState>(state);

  const { fire: haptic } = useAppHaptics(state.settings.hapticsEnabled);

  // Persist helper
  const commitState = useCallback((next: UserProgressState, markDirty = true) => {
    stateRef.current = next;
    setState(next);
    void saveLocalProgress(next, markDirty).catch(() => {
      setNotice('Sauvegarde locale impossible : espace de stockage plein ou bloqué.');
    });
  }, []);

  // Fusionne la réponse du serveur avec l'état LOCAL ACTUEL (et non avec un instantané périmé) :
  // les réponses données pendant la synchronisation ne sont jamais écrasées.
  const applyRemoteState = useCallback(
    async (remote: UserProgressState, snapshot: UserProgressState) => {
      const changedMeanwhile = stateRef.current !== snapshot;
      const merged = mergeProgressStates(stateRef.current, remote);
      stateRef.current = merged;
      setState(merged);
      await saveLocalProgress(merged, changedMeanwhile);
      if (!changedMeanwhile) await clearSyncDirty();
    },
    []
  );

  // Hydrate from IndexedDB + request persistent storage + verify magic_token if present
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      void requestPersistentStorage();
      const [localState, localExam] = await Promise.all([
        loadLocalProgress(),
        loadActiveExam(),
      ]);

      let current = localState
        ? evaluateStreakUpToToday(localState, systemClock)
        : createInitialProgressState(systemClock);

      if (mounted) {
        stateRef.current = current;
        setState(current);
        setActiveExam(localExam);
        setHydrated(true);
      }

      // Check magic_token in URL
      const params = new URLSearchParams(window.location.search);
      const magicToken = params.get('magic_token');
      if (magicToken) {
        window.history.replaceState({}, '', window.location.pathname);
        if (!navigator.onLine) {
          if (mounted) setNotice('Connexion requise pour ouvrir le lien. Rouvre-le en ligne.');
        } else {
          let verifiedUser: AuthUser | null = null;
          try {
            verifiedUser = await verifyMagicToken(magicToken);
          } catch (err) {
            if (mounted) {
              setNotice(
                err instanceof Error && err.message
                  ? err.message
                  : 'Connexion impossible. Demande un nouveau lien.'
              );
            }
          }
          if (verifiedUser) {
            if (mounted) setUser(verifiedUser);
            try {
              const merged = await syncPushProgress(current);
              if (mounted) await applyRemoteState(merged, current);
              if (mounted) setNotice('Connecté. Progression synchronisée.');
            } catch {
              if (mounted) {
                setNotice('Connecté, mais la synchronisation a échoué. Réessaie dans Paramètres.');
              }
            }
            return;
          }
        }
      }

      // Otherwise check existing session and merge if online
      if (navigator.onLine) {
        const currentUser = await fetchCurrentUser();
        if (mounted) setUser(currentUser);
        if (currentUser) {
          try {
            const remote = await syncPullProgress();
            const merged = remote ? mergeProgressStates(current, remote) : current;
            const pushed = await syncPushProgress(merged);
            if (mounted) await applyRemoteState(pushed, current);
          } catch {
            // Stay local-first without interrupting user
          }
        }
      }
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [applyRemoteState]);

  // Online/offline listeners + automatic background sync on reconnect
  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false);
      if (user) {
        const snapshot = stateRef.current;
        void syncPushProgress(snapshot)
          .then((merged) => applyRemoteState(merged, snapshot))
          .catch(() => undefined);
      }
    };
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [user, applyRemoteState]);

  // Apply theme & animations class to <html>
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const isDark =
    state.settings.theme === 'dark' ||
    (state.settings.theme === 'system' && Boolean(prefersDark));

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.classList.toggle('no-animations', !state.settings.animationsEnabled);
  }, [isDark, state.settings.animationsEnabled]);

  // Derived domain metrics
  const todayKey = systemClock.localDateKey();
  const todayAnswers = state.dailyActivity[todayKey]?.answersCount ?? 0;
  const dueErrors = useMemo(
    () => getDuePileItems(state.questionPile, systemClock),
    [state.questionPile]
  );
  const dueTomorrowCount = useMemo(
    () => countItemsDueTomorrow(state.questionPile, systemClock),
    [state.questionPile]
  );
  const profile = useMemo(
    () => computeAdaptiveProfile(ALL_QUESTIONS, state, systemClock),
    [state]
  );
  const chapterBadges = useMemo(
    () => computeAllChapterBadges(ALL_QUESTIONS, state),
    [state]
  );
  const mosaic = useMemo(() => computeObjectiveMosaic(ALL_QUESTIONS, state), [state]);
  const readiness = useMemo(() => computeExamReadiness(ALL_QUESTIONS, state), [state]);
  const calendarDays = useMemo(() => getCalendarDays(state, 28, systemClock), [state]);
  const weekComparison = useMemo(() => computeWeekComparison(state, systemClock), [state]);
  const countdown = useMemo(
    () => computeExamCountdown(ALL_QUESTIONS, state, systemClock),
    [state]
  );

  // Mode launchers
  const launchMode = useCallback(
    (mode: QuickMode) => {
      haptic('tap');
      if (mode === 'exam') {
        setView({ kind: 'exam' });
        return;
      }
      if (mode === 'flashcards') {
        const dueIds = new Set(getDuePileItems(state.flashcardPile, systemClock).map((e) => e.itemId));
        const dueCards = ALL_FLASHCARDS.filter((c) => dueIds.has(c.id));
        const restCards = shuffleArray(ALL_FLASHCARDS.filter((c) => !dueIds.has(c.id)));
        const batch = [...dueCards, ...restCards].slice(0, 20);
        setView({ kind: 'flashcards', cards: batch });
        return;
      }
      if (mode === 'training') {
        setTab('modes');
        setView({ kind: 'tabs' });
        return;
      }
      if (mode === 'pile') {
        const qMap = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));
        const dueQuestions = dueErrors
          .map((e) => qMap.get(e.itemId))
          .filter((q): q is Question => Boolean(q));
        setView({
          kind: 'quiz',
          mode: 'pile',
          title: 'Vider la pile',
          questions: dueQuestions,
          heartsEnabled: false,
        });
        return;
      }
      if (mode === 'defi') {
        setView({
          kind: 'quiz',
          mode: 'defi',
          title: 'Défi',
          questions: shuffleArray(ALL_QUESTIONS),
          heartsEnabled: true,
        });
        return;
      }
      if (mode === 'express') {
        setView({
          kind: 'quiz',
          mode: 'express',
          title: 'Express avion',
          questions: buildAdaptiveSession(ALL_QUESTIONS, state, systemClock, { count: 5 }),
          heartsEnabled: false,
        });
        return;
      }
      // daily
      setView({
        kind: 'quiz',
        mode: 'daily',
        title: 'Session du jour',
        questions: buildAdaptiveSession(ALL_QUESTIONS, state, systemClock, {
          count: Math.min(10, state.settings.dailyGoal),
        }),
        heartsEnabled: false,
      });
    },
    [dueErrors, haptic, state]
  );

  const startTraining = (filter: { chapter?: ChapterNumber; kLevel?: KLevel; objectiveId?: string }) => {
    haptic('tap');
    const filtered = ALL_QUESTIONS.filter((q) => {
      if (filter.chapter && q.chapitre !== filter.chapter) return false;
      if (filter.kLevel && q.niveau !== filter.kLevel) return false;
      if (filter.objectiveId && q.objectif !== filter.objectiveId) return false;
      return true;
    });
    setView({
      kind: 'quiz',
      mode: 'training',
      title: filter.objectiveId ? `Objectif ${filter.objectiveId}` : 'Entraînement',
      questions: shuffleArray(filtered),
      heartsEnabled: false,
    });
  };

  const startGoldExam = (chapter: ChapterNumber) => {
    haptic('heavy');
    const chQuestions = ALL_QUESTIONS.filter((q) => q.chapitre === chapter);
    const count = getGoldExamQuestionCount(chQuestions.length);
    setView({
      kind: 'quiz',
      mode: 'gold_exam',
      title: `Épreuve Or Ch.${chapter}`,
      questions: shuffleArray(chQuestions).slice(0, count),
      heartsEnabled: false,
      goldChapter: chapter,
    });
  };

  const handleSaveActiveExam = useCallback((exam: ActiveExamState | null) => {
    setActiveExam(exam);
    void saveActiveExam(exam);
  }, []);

  const handleToggleNotifications = async (enabled: boolean): Promise<string | null> => {
    if (!enabled) {
      const current = stateRef.current;
      commitState({
        ...current,
        settings: { ...current.settings, notificationsEnabled: false },
        updatedAtMs: systemClock.nowMs(),
      });
      try {
        const reg = await navigator.serviceWorker?.ready;
        const sub = await reg?.pushManager?.getSubscription();
        const endpoint = sub?.endpoint;
        await sub?.unsubscribe();
        await unsubscribePushOnServer(endpoint);
      } catch {
        // Hors ligne ou push non pris en charge
      }
      return null;
    }

    if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) {
      return 'Rappels non pris en charge sur cet appareil.';
    }
    if (!user) return 'Connecte-toi pour activer les rappels.';
    if (!navigator.onLine) return 'Connexion requise pour activer les rappels.';
    const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
    if (!vapidKey) return 'Rappels indisponibles pour le moment.';

    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return 'Notifications refusées dans le navigateur.';

    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKey,
      });
      await subscribePushOnServer(sub);
    } catch {
      return 'Activation impossible. Réessaie en ligne.';
    }

    const current = stateRef.current;
    commitState({
      ...current,
      settings: { ...current.settings, notificationsEnabled: true },
      updatedAtMs: systemClock.nowMs(),
    });
    return null;
  };

  if (!hydrated) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-[var(--background)]">
        <span className="font-headline text-[24px]">Principe 7</span>
      </div>
    );
  }

  // Full-screen session views (no bottom nav)
  if (view.kind === 'quiz') {
    return (
      <QuizSessionScreen
        mode={view.mode}
        title={view.title}
        questions={view.questions}
        heartsEnabled={view.heartsEnabled}
        dueTomorrowCount={dueTomorrowCount}
        onHaptic={haptic}
        onAnswer={(question, selectedIds, lang) => {
          const res = applyQuizAnswer({
            state,
            allQuestions: ALL_QUESTIONS,
            question,
            selectedIds,
            language: lang,
            isOffline,
            clock: systemClock,
          });
          commitState(res.state);
          return {
            isCorrect: res.isCorrect,
            justValidatedToday: res.justValidatedToday,
            pileJustCleared: res.pileJustCleared,
          };
        }}
        onMarkGuessed={(qId) => {
          commitState(markLastAnswerAsGuessed(state, qId, systemClock));
        }}
        onComplete={(summary) => {
          let next = state;
          if (summary.perfect) {
            next = recordPerfectSession(next, systemClock);
          }
          if (view.mode === 'defi' && summary.bestStreak > next.bestDefiStreak) {
            next = { ...next, bestDefiStreak: summary.bestStreak };
          }
          if (view.mode === 'gold_exam' && view.goldChapter) {
            next = applyChapterGoldExamResult(
              next,
              ALL_QUESTIONS,
              view.goldChapter,
              summary.correct,
              summary.total,
              systemClock
            ).state;
          }
          commitState(next);
        }}
        onRestart={view.mode === 'defi' ? () => launchMode('defi') : undefined}
        onExit={() => setView({ kind: 'tabs' })}
      />
    );
  }

  if (view.kind === 'exam') {
    return (
      <ExamScreen
        allQuestions={ALL_QUESTIONS}
        activeExam={activeExam}
        examHistory={state.examHistory}
        onSaveActiveExam={handleSaveActiveExam}
        onFinishExam={(summary) => {
          commitState(applyCompletedExam(state, summary, systemClock));
        }}
        onExit={() => setView({ kind: 'tabs' })}
        onHaptic={haptic}
      />
    );
  }

  if (view.kind === 'flashcards') {
    return (
      <FlashcardScreen
        cards={view.cards}
        onEvaluate={(cardId, knewIt) => {
          const res = applyFlashcardReview(state, cardId, knewIt, isOffline, systemClock);
          commitState(res.state);
        }}
        onExit={() => setView({ kind: 'tabs' })}
        onHaptic={haptic}
      />
    );
  }

  // Main 4-tab zero-scroll shell
  return (
    <div className="h-[100dvh] w-full max-w-[430px] mx-auto flex flex-col justify-between bg-[var(--background)] overflow-hidden">
      {notice && (
        <div
          role="status"
          className="fixed top-2 inset-x-2 max-w-[414px] mx-auto z-50 px-3 py-2 rounded-[12px] border-2 border-[var(--ink)] bg-[var(--tertiary-container)] text-[var(--on-tertiary-container)] text-[13px] font-bold flex items-start justify-between gap-2"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Fermer le message"
            className="font-label text-[12px] underline shrink-0"
          >
            Fermer
          </button>
        </div>
      )}
      {tab === 'home' && (
        <HomeScreen
          layout={state.settings.homeLayout}
          isDark={isDark}
          onToggleTheme={() => {
            haptic('tap');
            commitState({
              ...state,
              settings: { ...state.settings, theme: isDark ? 'light' : 'dark' },
              updatedAtMs: systemClock.nowMs(),
            });
          }}
          streakDays={state.streak.currentStreak}
          freezesAvailable={state.streak.freezesAvailable}
          dueErrorsCount={dueErrors.length}
          todayAnswers={todayAnswers}
          dailyGoal={state.settings.dailyGoal}
          offlineReady={offlineReady}
          isOffline={isOffline}
          countdown={countdown}
          hasActiveExam={Boolean(activeExam && !activeExam.finished)}
          onLaunchMode={launchMode}
        />
      )}

      {tab === 'modes' && (
        <ModesScreen
          dueErrorsCount={dueErrors.length}
          bestDefiStreak={state.bestDefiStreak}
          onLaunchMode={launchMode}
          onStartTraining={startTraining}
          onStartGoldExam={startGoldExam}
        />
      )}

      {tab === 'progress' && (
        <ProgressScreen
          readiness={readiness}
          chapterBadges={chapterBadges}
          mosaic={mosaic}
          profile={profile}
          calendarDays={calendarDays}
          weekComparison={weekComparison}
          secretBadges={state.secretBadges}
          onLaunchObjectiveMiniSession={(objectiveId) => startTraining({ objectiveId })}
          onLaunchWeaknessSession={() => {
            const weakIds = new Set(profile.weakestObjectives.map((o) => o.id));
            const targeted = shuffleArray(ALL_QUESTIONS.filter((q) => weakIds.has(q.objectif)));
            setView({
              kind: 'quiz',
              mode: 'training',
              title: 'Session points faibles',
              questions: targeted.slice(0, 10),
              heartsEnabled: false,
            });
          }}
        />
      )}

      {tab === 'settings' && (
        <SettingsScreen
          settings={state.settings}
          user={user}
          offlineReady={offlineReady}
          isOffline={isOffline}
          onUpdateGoal={(goal: DailyGoalOption) => {
            haptic('selection');
            commitState(updateDailyGoal(state, goal, systemClock));
          }}
          onUpdateSettings={(patch: Partial<UserSettings>) => {
            haptic('tap');
            commitState({
              ...state,
              settings: { ...state.settings, ...patch },
              updatedAtMs: systemClock.nowMs(),
            });
          }}
          onToggleNotifications={handleToggleNotifications}
          onRequestMagicLink={async (email) => {
            const res = await requestMagicLink(email);
            return res.message;
          }}
          onLogout={async () => {
            if (state.settings.notificationsEnabled) await handleToggleNotifications(false);
            await logoutAccount();
            setUser(null);
          }}
          onSyncNow={async () => {
            try {
              const snapshot = stateRef.current;
              const merged = await syncPushProgress(snapshot);
              await applyRemoteState(merged, snapshot);
              return 'Synchronisation terminée.';
            } catch (err) {
              return err instanceof Error ? err.message : 'Synchronisation impossible.';
            }
          }}
          onExportJson={() => {
            const json = createExportJson(state, systemClock.nowMs());
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `istqb-progression-${todayKey}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          onImportJson={(text) => {
            const parsed = parseAndValidateImportJson(text);
            if (!parsed.ok) return { ok: false, message: parsed.error };
            const merged = mergeProgressStates(state, parsed.state);
            commitState(merged);
            return { ok: true, message: 'Sauvegarde importée et fusionnée.' };
          }}
          onDeleteAccount={async () => {
            if (user) {
              // Si le serveur échoue (hors ligne...), l'erreur remonte : rien n'est effacé en local.
              await deleteAccountGdpr();
              setUser(null);
            }
            await clearAllLocalData();
            setActiveExam(null);
            const fresh = createInitialProgressState(systemClock);
            stateRef.current = fresh;
            setState(fresh);
          }}
        />
      )}

      <BottomNav
        active={tab}
        onSelect={(nextTab) => {
          haptic('tap');
          setTab(nextTab);
        }}
      />
    </div>
  );
};
