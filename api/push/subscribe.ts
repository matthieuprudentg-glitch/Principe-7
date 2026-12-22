import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getSessionFromRequest } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const subscribeSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(10).max(512),
  }),
  tzOffsetMinutes: z.number().int().min(-720).max(840).default(0),
});

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ipLimit = await checkRateLimit(`push:sub:${getClientIp(req)}`, 20, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de requêtes.' });
    return;
  }

  const parsed = subscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Abonnement push invalide.' });
    return;
  }

  const session = getSessionFromRequest(req);
  const { endpoint, keys, tzOffsetMinutes } = parsed.data;
  const sql = getDb();

  await sql`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, tz_offset_minutes, updated_at)
    VALUES (${session?.userId ?? null}, ${endpoint}, ${keys.p256dh}, ${keys.auth}, ${tzOffsetMinutes}, NOW())
    ON CONFLICT (endpoint) DO UPDATE
    SET
      user_id = COALESCE(${session?.userId ?? null}, push_subscriptions.user_id),
      p256dh = ${keys.p256dh},
      auth = ${keys.auth},
      tz_offset_minutes = ${tzOffsetMinutes},
      updated_at = NOW()
  `;

  res.status(200).json({ ok: true });
}
