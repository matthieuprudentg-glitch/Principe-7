import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getSessionFromRequest } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const unsubscribeSchema = z.object({
  endpoint: z.string().url().max(2048).optional(),
});

/**
 * Immediately deletes the push subscription server-side when the user disables notifications.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ipLimit = await checkRateLimit(`push:unsub:${getClientIp(req)}`, 30, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de requêtes.' });
    return;
  }

  const parsed = unsubscribeSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Requête invalide.' });
    return;
  }

  const session = getSessionFromRequest(req);
  const sql = getDb();

  if (parsed.data.endpoint) {
    await sql`DELETE FROM push_subscriptions WHERE endpoint = ${parsed.data.endpoint}`;
  } else if (session) {
    await sql`DELETE FROM push_subscriptions WHERE user_id = ${session.userId}`;
  }

  res.status(200).json({ ok: true });
}
