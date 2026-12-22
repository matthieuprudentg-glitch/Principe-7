import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { generateMagicToken, MAGIC_LINK_TTL_MS } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { sendMagicLinkEmail } from '../_lib/email.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const requestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ip = getClientIp(req);
  const ipLimit = await checkRateLimit(`auth:ip:${ip}`, 10, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de requêtes. Réessayez plus tard.' });
    return;
  }

  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Adresse email invalide.' });
    return;
  }

  const { email } = parsed.data;

  // Strict cap: max 3 magic links per hour per email address
  const emailLimit = await checkRateLimit(`auth:email:${email}`, 3, 60 * 60_000);
  if (!emailLimit.allowed) {
    res.status(429).json({ error: 'Limite de 3 liens par heure atteinte pour cette adresse.' });
    return;
  }

  const { rawToken, tokenHash } = generateMagicToken();
  const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MS);

  const sql = getDb();
  await sql`
    INSERT INTO magic_link_tokens (email, token_hash, expires_at)
    VALUES (${email}, ${tokenHash}, ${expiresAt.toISOString()})
  `;

  const origin =
    process.env.APP_URL ||
    (req.headers.origin ? String(req.headers.origin) : 'http://localhost:5173');
  const magicUrl = `${origin.replace(/\/$/, '')}/?magic_token=${encodeURIComponent(rawToken)}`;

  await sendMagicLinkEmail({ to: email, magicUrl });

  res.status(200).json({ ok: true, message: 'Lien de connexion envoyé (valable 15 minutes).' });
}
