import React, { useRef, useState } from 'react';
import { Download, LogOut, Mail, RefreshCw, Trash2, Upload } from 'lucide-react';
import type {
  DailyGoalOption,
  HomeLayoutPreference,
  ThemePreference,
  UserSettings,
} from '../../domain/types/progress';
import type { AuthUser } from '../../lib/api-client';

interface SettingsScreenProps {
  settings: UserSettings;
  user: AuthUser | null;
  offlineReady: boolean;
  isOffline: boolean;
  onUpdateGoal: (goal: DailyGoalOption) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onToggleNotifications: (enabled: boolean) => Promise<string | null>;
  onRequestMagicLink: (email: string) => Promise<string>;
  onLogout: () => Promise<void>;
  onSyncNow: () => Promise<string>;
  onExportJson: () => void;
  onImportJson: (text: string) => { ok: boolean; message: string };
  onDeleteAccount: () => Promise<void>;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  user,
  offlineReady,
  isOffline,
  onUpdateGoal,
  onUpdateSettings,
  onToggleNotifications,
  onRequestMagicLink,
  onLogout,
  onSyncNow,
  onExportJson,
  onImportJson,
  onDeleteAccount,
}) => {
  const [subTab, setSubTab] = useState<'prefs' | 'account' | 'about'>('prefs');
  const [email, setEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notifMsg, setNotifMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleMagicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatusMsg('Envoi en cours…');
    try {
      const msg = await onRequestMagicLink(email);
      setStatusMsg(msg);
      setEmail('');
    } catch (err) {
      const msg =
        err instanceof Error && !(err instanceof TypeError) && err.message
          ? err.message
          : 'Envoi impossible. Vérifie ta connexion et réessaie.';
      setStatusMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleNotif = async (enabled: boolean) => {
    setNotifMsg('');
    const msg = await onToggleNotifications(enabled);
    if (msg) setNotifMsg(msg);
  };

  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onLogout();
    } catch {
      setStatusMsg('Déconnexion impossible hors ligne. Réessaie en ligne.');
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    if (busy) return;
    setBusy(true);
    setStatusMsg('Synchronisation en cours…');
    try {
      setStatusMsg(await onSyncNow());
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onDeleteAccount();
      setConfirmDelete(false);
      setStatusMsg(user ? 'Compte et données supprimés.' : 'Données locales supprimées.');
    } catch (err) {
      const msg =
        err instanceof Error && !(err instanceof TypeError) && err.message
          ? err.message
          : 'Suppression impossible. Vérifie ta connexion et réessaie.';
      setStatusMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportJson(text);
    setStatusMsg(res.message);
    e.target.value = '';
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between px-4 pt-3 pb-1.5 gap-2 overflow-hidden">
      <header className="flex items-center justify-between shrink-0">
        <h1 className="font-headline text-[26px] leading-none">Paramètres</h1>
        <span className="font-label text-[10px] text-[var(--on-surface-variant)]">
          {isOffline ? 'Hors ligne' : offlineReady ? 'Prêt hors ligne' : 'Mise en cache…'}
        </span>
      </header>

      <div className="grid grid-cols-3 gap-1.5 shrink-0">
        {(
          [
            ['prefs', 'Réglages'],
            ['account', 'Compte'],
            ['about', 'À propos'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setSubTab(id);
              setStatusMsg('');
            }}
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

      {subTab === 'prefs' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-1.5">
          {/* Daily Goal */}
          <section className="p-2.5 rounded-[12px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[13px]">Objectif quotidien</span>
              {settings.pendingDailyGoal && (
                <span className="font-label text-[9px] text-[var(--tertiary)]">
                  Demain : {settings.pendingDailyGoal.value}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([10, 20, 30] as DailyGoalOption[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onUpdateGoal(g)}
                  className={`py-1.5 rounded-[8px] border-2 border-[var(--ink)] font-label text-[12px] font-bold ${
                    settings.dailyGoal === g
                      ? 'bg-[var(--secondary)] text-[var(--on-secondary)]'
                      : 'bg-[var(--surface-low)]'
                  }`}
                >
                  {g} / jour
                </button>
              ))}
            </div>
          </section>

          {/* Home Layout + Theme */}
          <section className="p-2.5 rounded-[12px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[13px]">Disposition accueil</span>
              <div className="flex gap-1">
                {(
                  [
                    ['focus_pouce', 'Pouce'],
                    ['liste_compacte', 'Compacte'],
                  ] as Array<[HomeLayoutPreference, string]>
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdateSettings({ homeLayout: val })}
                    className={`px-2 py-1 rounded-[6px] border-2 border-[var(--ink)] font-label text-[10px] font-semibold ${
                      settings.homeLayout === val
                        ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                        : 'bg-[var(--surface-low)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[13px]">Thème</span>
              <div className="flex gap-1">
                {(
                  [
                    ['light', 'Clair'],
                    ['dark', 'Sombre'],
                    ['system', 'Auto'],
                  ] as Array<[ThemePreference, string]>
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: val })}
                    className={`px-2 py-1 rounded-[6px] border-2 border-[var(--ink)] font-label text-[10px] font-semibold ${
                      settings.theme === val
                        ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                        : 'bg-[var(--surface-low)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[13px]">Date d'examen (optionnel)</span>
              <input
                type="date"
                value={settings.examDate ?? ''}
                onChange={(e) =>
                  onUpdateSettings({ examDate: e.target.value ? e.target.value : null })
                }
                className="px-2 py-0.5 rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface-low)] font-label text-[11px]"
              />
            </div>
          </section>

          {/* Toggles: Vibrations, Animations, Push */}
          <section className="p-2.5 rounded-[12px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-2">
            <label className="flex items-center justify-between">
              <span className="font-bold text-[13px]">Vibrations</span>
              <input
                type="checkbox"
                checked={settings.hapticsEnabled}
                onChange={(e) => onUpdateSettings({ hapticsEnabled: e.target.checked })}
                className="w-4 h-4 accent-[var(--primary)]"
              />
            </label>
            <label className="flex items-center justify-between">
              <span className="font-bold text-[13px]">Animations</span>
              <input
                type="checkbox"
                checked={settings.animationsEnabled}
                onChange={(e) => onUpdateSettings({ animationsEnabled: e.target.checked })}
                className="w-4 h-4 accent-[var(--primary)]"
              />
            </label>
            <label className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="font-bold text-[13px]">Rappels quotidiens</span>
                <span className="font-label text-[9px] text-[var(--on-surface-variant)]">
                  Compte requis · aucun rappel la 1re semaine ni de 22 h à 8 h
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.notificationsEnabled}
                onChange={(e) => void handleToggleNotif(e.target.checked)}
                className="w-4 h-4 accent-[var(--primary)]"
              />
            </label>
            {notifMsg && (
              <p role="status" className="font-label text-[10px] text-[var(--error)]">
                {notifMsg}
              </p>
            )}
          </section>
        </main>
      )}

      {subTab === 'account' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          {/* Magic Link Auth & Sync */}
          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-2">
            {user ? (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-label text-[10px] text-[var(--secondary)] block">
                      Connecté (synchro active)
                    </span>
                    <span className="font-bold text-[14px]">{user.email}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    disabled={busy}
                    className="p-2 rounded-[8px] comic-btn-sm bg-[var(--surface-low)]"
                    aria-label="Se déconnecter"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSync()}
                  disabled={busy}
                  className="disabled:opacity-60 w-full py-2 rounded-[10px] comic-btn-sm bg-[var(--secondary)] text-[var(--on-secondary)] font-bold text-[13px] flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4" /> Synchroniser maintenant
                </button>
              </>
            ) : (
              <form onSubmit={handleMagicSubmit} className="flex flex-col gap-2">
                <span className="font-bold text-[13px]">
                  Mode invité. Connecte-toi par email pour synchroniser.
                </span>
                <div className="flex gap-1.5">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ton@email.fr"
                    className="flex-1 px-2.5 py-1.5 rounded-[8px] border-2 border-[var(--ink)] bg-[var(--surface-low)] text-[13px]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="disabled:opacity-60 px-3 py-1.5 rounded-[8px] comic-btn-sm bg-[var(--primary)] text-[var(--on-primary)] font-bold text-[13px] flex items-center gap-1"
                  >
                    <Mail className="w-4 h-4" /> Recevoir le lien
                  </button>
                </div>
              </form>
            )}
            {statusMsg && (
              <p role="status" className="font-label text-[10px] text-[var(--secondary)]">
                {statusMsg}
              </p>
            )}
          </section>

          {/* JSON Export / Import */}
          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-2">
            <span className="font-bold text-[13px]">Sauvegarde (fichier JSON)</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="py-2 rounded-[10px] comic-btn-sm bg-[var(--surface-low)] font-bold text-[13px] flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Exporter
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2 rounded-[10px] comic-btn-sm bg-[var(--surface-low)] font-bold text-[13px] flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4" /> Importer
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </section>

          {/* GDPR Deletion */}
          <section className="p-2.5 rounded-[12px] border-2 border-[var(--ink)] bg-[var(--error-container)] text-[var(--on-error-container)] flex flex-col gap-1.5">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full py-1.5 font-bold text-[13px] flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" /> Supprimer mon compte et mes données
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold">Confirmer la suppression définitive ?</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 rounded-[6px] border border-[var(--ink)] bg-[var(--surface-lowest)] text-[var(--on-surface)] font-label text-[10px]"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={busy}
                    className="px-2 py-1 rounded-[6px] border border-[var(--ink)] bg-[var(--error)] text-[var(--on-error)] font-label text-[10px] font-bold"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            )}
          </section>
        </main>
      )}

      {subTab === 'about' && (
        <main className="flex-1 min-h-0 flex flex-col justify-between gap-2 text-[12px] leading-[15px]">
          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-lowest)] flex flex-col gap-1.5">
            <h2 className="font-title font-bold text-[15px]">Sources officielles (usage non commercial)</h2>
            <p>
              Questions, réponses, justifications et définitions proviennent uniquement des publications officielles de l'<strong>ISTQB</strong> (istqb.org) et du <strong>CFTL</strong> (cftl.fr) :
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>Syllabus Testeur Certifié Niveau Fondation v4.0 (FR) et v4.0.1 (EN, faisant foi).</li>
              <li>Examens blancs officiels Fondation v4.0 (séries A, B, C, D), en anglais.</li>
              <li>Glossaire officiel en ligne de l'ISTQB (glossary.istqb.org).</li>
            </ul>
            <p className="font-label text-[10px] text-[var(--on-surface-variant)]">
              ISTQB® est une marque déposée de l'International Software Testing Qualifications Board. Application personnelle de révision, sans but commercial.
            </p>
          </section>

          <section className="p-3 rounded-[14px] comic-card-sm bg-[var(--surface-low)] flex flex-col gap-1">
            <h2 className="font-title font-bold text-[15px]">Installer sur téléphone (PWA)</h2>
            <p>
              <strong>Android (Chrome / Xiaomi)</strong> : ouvrir le menu du navigateur puis toucher « Installer l'application » ou « Ajouter à l'écran d'accueil ».
            </p>
            <p>
              <strong>iPhone (Safari)</strong> : toucher le bouton Partager en bas, puis choisir « Sur l'écran d'accueil ».
            </p>
          </section>
        </main>
      )}
    </div>
  );
};
