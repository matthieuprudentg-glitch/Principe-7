import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { generateMagicToken, hashEmail, MAGIC_LINK_TTL_MS } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { sendMagicLinkEmail } from '../_lib/email.js';
import { METHOD_NOT_ALLOWED, TOO_MANY_REQUESTS, withErrors } from '../_lib/http.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const requestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});

function getAppOrigin(): string {
  const appUrl = process.env.APP_URL;
  if (appUrl) return appUrl.replace(/\/$/, '');
  if (process.env.NODE_ENV === 'production') {
    // Jamais d'origine déduite de la requête : un lien piégé pourrait être envoyé à la victime.
    throw new Error('APP_URL must be set in production.');
  }
  return 'http://localhost:5173';
}

async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const ipLimit = await checkRateLimit(`auth:ip:${getClientIp(req)}`, 10, 60 * 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: TOO_MANY_REQUESTS });
    return;
  }

  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Adresse email invalide.' });
    return;
  }

  const { email } = parsed.data;

  // Maximum 3 liens par heure et par adresse (clé hachée : aucun email en clair en base)
  const emailLimit = await checkRateLimit(`auth:email:${hashEmail(email)}`, 3, 60 * 60_000);
  if (!emailLimit.allowed) {
    res.status(429).json({ error: '3 liens par heure maximum. Réessaie plus tard.' });
    return;
  }

  const origin = getAppOrigin();
  const { rawToken, tokenHash } = generateMagicToken();
  const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MS);

  const sql = getDb();
  await sql`
    INSERT INTO magic_link_tokens (email, token_hash, expires_at)
    VALUES (${email}, ${tokenHash}, ${expiresAt.toISOString()})
  `;

  const magicUrl = `${origin}/?magic_token=${encodeURIComponent(rawToken)}`;

  try {
    await sendMagicLinkEmail({ to: email, magicUrl });
  } catch (err) {
    await sql`DELETE FROM magic_link_tokens WHERE token_hash = ${tokenHash}`;
    console.error(`[api] envoi du lien magique impossible : ${err instanceof Error ? err.message.slice(0, 120) : 'erreur'}`);
    res.status(502).json({ error: 'Envoi impossible. Réessaie dans un instant.' });
    return;
  }

  res.status(200).json({ ok: true, message: 'Lien envoyé. Il expire dans 15 min.' });
}

export default withErrors(handler);
