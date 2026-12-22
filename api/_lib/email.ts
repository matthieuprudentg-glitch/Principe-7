import crypto from 'node:crypto';

export interface MagicLinkEmailParams {
  to: string;
  magicUrl: string;
  idempotencyKey?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Sends a single-use magic sign-in link via Resend.
 * - Includes an Idempotency-Key per attempt to prevent duplicate sends.
 * - Retries with exponential backoff on network errors, 429 (respecting Retry-After), and 5xx.
 * - Never retries other 4xx errors.
 * - In local development (no RESEND_API_KEY), prints the link to server logs.
 */
export async function sendMagicLinkEmail({
  to,
  magicUrl,
  idempotencyKey,
}: MagicLinkEmailParams): Promise<{ id?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'Principe 7 <onboarding@resend.dev>';

  if (!apiKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY is not configured in production.');
    }
    console.info(`[DEV MAGIC LINK] To: ${to} -> ${magicUrl}`);
    return {};
  }

  const idemKey = idempotencyKey || `magic-link/${crypto.randomUUID()}`;
  const payload = JSON.stringify({
    from,
    to: [to],
    subject: 'Votre lien de connexion Principe 7',
    text: [
      'Bonjour,',
      '',
      'Cliquez sur ce lien à usage unique (valable 15 minutes) pour synchroniser votre progression ISTQB Fondation sur Principe 7 :',
      magicUrl,
      '',
      'Si vous n\'avez pas demandé ce lien, vous pouvez ignorer ce message.',
    ].join('\n'),
  });

  const maxAttempts = 3;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idemKey,
        },
        body: payload,
      });

      if (response.ok) {
        const data = (await response.json().catch(() => ({}))) as { id?: string };
        return data;
      }

      const retryable = response.status === 429 || response.status >= 500;
      const errText = await response.text().catch(() => '');
      lastError = new Error(`Resend API error (${response.status}): ${errText}`);

      if (!retryable || attempt === maxAttempts) {
        throw lastError;
      }

      const retryAfterSec = Number(response.headers.get('retry-after'));
      const delayMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(retryAfterSec * 1000, 5000)
          : 400 * Math.pow(2, attempt - 1);
      await sleep(delayMs);
    } catch (err) {
      if (err === lastError) throw err;
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt === maxAttempts) throw lastError;
      await sleep(400 * Math.pow(2, attempt - 1));
    }
  }

  throw lastError ?? new Error('Resend send failed.');
}
