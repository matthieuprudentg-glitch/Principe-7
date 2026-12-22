import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSessionCookie, getSessionFromRequest } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

/**
 * GDPR endpoint: permanently deletes the user account, synced progress,
 * push subscriptions, and clears the session cookie.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'DELETE' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ipLimit = await checkRateLimit(`account:delete:${getClientIp(req)}`, 10, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de requêtes.' });
    return;
  }

  const session = getSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Non authentifié.' });
    return;
  }

  const sql = getDb();
  await sql`DELETE FROM magic_link_tokens WHERE email = ${session.email}`;
  await sql`DELETE FROM users WHERE id = ${session.userId}`;

  clearSessionCookie(res);
  res.status(200).json({ ok: true });
}
