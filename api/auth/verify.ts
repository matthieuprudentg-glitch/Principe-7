import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { hashToken, setSessionCookie } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const verifySchema = z.object({
  token: z.string().min(20).max(200),
});

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ip = getClientIp(req);
  const ipLimit = await checkRateLimit(`verify:ip:${ip}`, 20, 15 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
    return;
  }

  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Jeton invalide.' });
    return;
  }

  const tokenHash = hashToken(parsed.data.token);
  const sql = getDb();

  // Atomically consume single-use token only if not consumed and not expired
  const consumed = await sql`
    UPDATE magic_link_tokens
    SET consumed_at = NOW()
    WHERE token_hash = ${tokenHash}
      AND consumed_at IS NULL
      AND expires_at > NOW()
    RETURNING email
  `;

  const row = consumed[0] as { email: string } | undefined;
  if (!row) {
    res.status(400).json({ error: 'Ce lien est invalide, déjà utilisé ou expiré.' });
    return;
  }

  const userRows = await sql`
    INSERT INTO users (email, last_login_at)
    VALUES (${row.email}, NOW())
    ON CONFLICT (email) DO UPDATE
    SET last_login_at = NOW()
    RETURNING id, email
  `;

  const user = userRows[0] as { id: string; email: string } | undefined;
  if (!user) {
    res.status(500).json({ error: 'Impossible de créer la session.' });
    return;
  }

  setSessionCookie(res, { userId: user.id, email: user.email });
  res.status(200).json({ ok: true, user: { id: user.id, email: user.email } });
}
