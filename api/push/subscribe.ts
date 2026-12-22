import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getAuthenticatedSession } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { METHOD_NOT_ALLOWED, NOT_AUTHENTICATED, TOO_MANY_REQUESTS, withErrors } from '../_lib/http.js';
import { isAllowedPushEndpoint } from '../_lib/push-endpoint.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const subscribeSchema = z.object({
  endpoint: z.string().url().max(2048).refine(isAllowedPushEndpoint, 'Service push non reconnu.'),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(10).max(512),
  }),
  tzOffsetMinutes: z.number().int().min(-720).max(840).default(0),
});

async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const ipLimit = await checkRateLimit(`push:sub:${getClientIp(req)}`, 20, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: TOO_MANY_REQUESTS });
    return;
  }

  // Les rappels sont calculés à partir de la progression synchronisée : un compte est nécessaire.
  const session = await getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: NOT_AUTHENTICATED });
    return;
  }

  const parsed = subscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Abonnement push invalide.' });
    return;
  }

  const { endpoint, keys, tzOffsetMinutes } = parsed.data;
  const sql = getDb();

  await sql`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, tz_offset_minutes, updated_at)
    VALUES (${session.userId}, ${endpoint}, ${keys.p256dh}, ${keys.auth}, ${tzOffsetMinutes}, NOW())
    ON CONFLICT (endpoint) DO UPDATE
    SET
      user_id = ${session.userId},
      p256dh = ${keys.p256dh},
      auth = ${keys.auth},
      tz_offset_minutes = ${tzOffsetMinutes},
      updated_at = NOW()
  `;

  res.status(200).json({ ok: true });
}

export default withErrors(handler);
