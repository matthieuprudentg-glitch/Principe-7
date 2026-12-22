import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { hashToken, setSessionCookie } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { METHOD_NOT_ALLOWED, withErrors } from '../_lib/http.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const verifySchema = z.object({
  token: z.string().min(20).max(200),
});

async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const ipLimit = await checkRateLimit(`verify:ip:${getClientIp(req)}`, 20, 15 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de tentatives. Réessaie plus tard.' });
    return;
  }

  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Lien invalide.' });
    return;
  }

  const tokenHash = hashToken(parsed.data.token);
  const sql = getDb();

  // Consomme le jeton de façon atomique (une seule fois, avant expiration)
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
    res.status(400).json({ error: 'Lien invalide, déjà utilisé ou expiré. Demande-en un nouveau.' });
    return;
  }

  const userRows = await sql`
    INSERT INTO users (email, last_login_at)
    VALUES (${row.email}, NOW())
    ON CONFLICT (email) DO UPDATE
    SET last_login_at = NOW()
    RETURNING id, email, session_epoch
  `;

  const user = userRows[0] as { id: string; email: string; session_epoch: number } | undefined;
  if (!user) {
    res.status(500).json({ error: 'Connexion impossible. Réessaie.' });
    return;
  }

  setSessionCookie(res, { userId: user.id, email: user.email, ep: user.session_epoch });
  res.status(200).json({ ok: true, user: { id: user.id, email: user.email } });
}

export default withErrors(handler);
