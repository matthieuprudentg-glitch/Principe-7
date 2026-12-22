import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSessionCookie, getAuthenticatedSession } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { METHOD_NOT_ALLOWED, withErrors } from '../_lib/http.js';

/** Déconnecte tous les appareils : l'incrément d'époque invalide chaque jeton déjà émis. */
async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const session = await getAuthenticatedSession(req);
  if (session) {
    await getDb()`UPDATE users SET session_epoch = session_epoch + 1 WHERE id = ${session.userId}`;
  }

  clearSessionCookie(res);
  res.status(200).json({ ok: true });
}

export default withErrors(handler);
