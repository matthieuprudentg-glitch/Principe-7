import type { VercelRequest, VercelResponse } from '@vercel/node';

type Handler = (req: VercelRequest, res: VercelResponse) => void | Promise<void>;

/**
 * Enveloppe commune : toute erreur inattendue devient une 500 propre.
 * Seul le message est journalisé (jamais l'objet d'erreur complet, qui peut contenir des URL ou des secrets).
 */
export function withErrors(handler: Handler): Handler {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      const message = err instanceof Error ? err.message.slice(0, 200) : 'erreur inconnue';
      console.error(`[api] ${req.method ?? '?'} ${req.url?.split('?')[0] ?? ''} : ${message}`);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Erreur serveur. Réessaie plus tard.' });
      }
    }
  };
}

export const METHOD_NOT_ALLOWED = 'Méthode non autorisée.';
export const NOT_AUTHENTICATED = 'Connecte-toi pour continuer.';
export const TOO_MANY_REQUESTS = 'Trop de requêtes. Réessaie dans une minute.';
