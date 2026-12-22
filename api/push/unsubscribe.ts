import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getAuthenticatedSession } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { METHOD_NOT_ALLOWED, NOT_AUTHENTICATED, TOO_MANY_REQUESTS, withErrors } from '../_lib/http.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const unsubscribeSchema = z.object({
  endpoint: z.string().url().max(2048).optional(),
});

/**
 * Supprime tout de suite l'abonnement push côté serveur quand l'utilisateur coupe les rappels.
 * Seul le propriétaire de l'abonnement peut le supprimer.
 */
async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const ipLimit = await checkRateLimit(`push:unsub:${getClientIp(req)}`, 30, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: TOO_MANY_REQUESTS });
    return;
  }

  const parsed = unsubscribeSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Requête invalide.' });
    return;
  }

  const session = await getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: NOT_AUTHENTICATED });
    return;
  }

  const sql = getDb();
  if (parsed.data.endpoint) {
    await sql`
      DELETE FROM push_subscriptions
      WHERE endpoint = ${parsed.data.endpoint} AND user_id = ${session.userId}
    `;
  } else {
    await sql`DELETE FROM push_subscriptions WHERE user_id = ${session.userId}`;
  }

  res.status(200).json({ ok: true });
}

export default withErrors(handler);
