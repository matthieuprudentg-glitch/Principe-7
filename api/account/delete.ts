import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSessionCookie, getAuthenticatedSession, hashEmail } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { METHOD_NOT_ALLOWED, NOT_AUTHENTICATED, TOO_MANY_REQUESTS, withErrors } from '../_lib/http.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

/**
 * RGPD : supprime définitivement le compte, la progression synchronisée,
 * les abonnements push, les signalements, les jetons et les traces de limitation liées à l'email.
 */
async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'DELETE' && req.method !== 'POST') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const ipLimit = await checkRateLimit(`account:delete:${getClientIp(req)}`, 10, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: TOO_MANY_REQUESTS });
    return;
  }

  const session = await getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: NOT_AUTHENTICATED });
    return;
  }

  const sql = getDb();
  await sql`DELETE FROM question_reports WHERE user_id = ${session.userId}`;
  await sql`DELETE FROM magic_link_tokens WHERE email = ${session.email}`;
  await sql`DELETE FROM rate_limits WHERE bucket_key = ${`auth:email:${hashEmail(session.email)}`}`;
  await sql`DELETE FROM users WHERE id = ${session.userId}`;

  clearSessionCookie(res);
  res.status(200).json({ ok: true });
}

export default withErrors(handler);
