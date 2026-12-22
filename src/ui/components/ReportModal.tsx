import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { Language } from '../../domain/types/question';
import { submitQuestionReport } from '../../lib/api-client';

interface ReportModalProps {
  questionId: string;
  language: Language;
  onClose: () => void;
}

const REASONS = [
  'Erreur de traduction ou coquille',
  'Réponse ou explication imprécise',
  'Schéma ou tableau illisible',
  'Référence syllabus à vérifier',
];

export const ReportModal: React.FC<ReportModalProps> = ({ questionId, language, onClose }) => {
  const [reason, setReason] = useState(REASONS[0]!);
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    setErrorMsg('');
    try {
      await submitQuestionReport({ questionId, language, reason, comment });
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible d\'envoyer le signalement hors ligne.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Signaler cette question"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[360px] rounded-[18px] comic-card bg-[var(--surface-lowest)] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-[22px] leading-none">Signaler la question</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-8 h-8 rounded-[6px] comic-btn-sm bg-[var(--surface-low)] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="font-label text-[11px] text-[var(--on-surface-variant)]">
          ID {questionId} · Langue {language.toUpperCase()}
        </p>

        {status === 'sent' ? (
          <div className="flex flex-col gap-3">
            <p className="text-[14px]">
              Signalement enregistré. Merci pour la vérification.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-bold text-[15px]"
            >
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1.5">
              {REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`px-3 py-2 rounded-[10px] border-2 border-[var(--ink)] text-left text-[13px] font-medium ${
                    reason === r
                      ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)] font-bold'
                      : 'bg-[var(--surface-low)] text-[var(--on-surface)]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={2}
              maxLength={400}
              placeholder="Précision facultative..."
              className="w-full rounded-[10px] border-2 border-[var(--ink)] bg-[var(--surface-low)] p-2 text-[13px] resize-none focus:outline-none"
            />

            {status === 'error' && (
              <p className="text-[12px] text-[var(--error)] font-semibold">{errorMsg}</p>
            )}

            <button
              type="submit"
              disabled={status === 'sending'}
              className="w-full py-2.5 rounded-[14px] comic-btn bg-[var(--primary)] text-[var(--on-primary)] font-bold text-[15px] disabled:opacity-60"
            >
              {status === 'sending' ? 'Envoi...' : 'Envoyer le signalement'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
