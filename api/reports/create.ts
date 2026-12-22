import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getSessionFromRequest } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const reportSchema = z.object({
  questionId: z.string().min(2).max(64),
  language: z.enum(['fr', 'en']),
  reason: z.string().min(2).max(120),
  comment: z.string().max(500).optional().default(''),
});

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ipLimit = await checkRateLimit(`report:ip:${getClientIp(req)}`, 15, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de signalements envoyés. Réessayez plus tard.' });
    return;
  }

  const parsed = reportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Signalement incomplet.' });
    return;
  }

  const session = getSessionFromRequest(req);
  const { questionId, language, reason, comment } = parsed.data;
  const sql = getDb();

  await sql`
    INSERT INTO question_reports (question_id, language, reason, comment, user_id)
    VALUES (${questionId}, ${language}, ${reason}, ${comment || null}, ${session?.userId ?? null})
  `;

  res.status(201).json({ ok: true });
}
