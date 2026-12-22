export interface MagicLinkEmailParams {
  to: string;
  magicUrl: string;
}

/**
 * Sends a single-use magic sign-in link via Resend.
 * In local development (no RESEND_API_KEY), prints the link to server logs.
 */
export async function sendMagicLinkEmail({ to, magicUrl }: MagicLinkEmailParams): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'ISTQB Fondation <onboarding@resend.dev>';

  if (!apiKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY is not configured in production.');
    }
    console.info(`[DEV MAGIC LINK] To: ${to} -> ${magicUrl}`);
    return;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: 'Votre lien de connexion ISTQB Fondation',
      text: [
        'Bonjour,',
        '',
        'Cliquez sur ce lien à usage unique (valable 15 minutes) pour synchroniser votre progression ISTQB Fondation :',
        magicUrl,
        '',
        'Si vous n\'avez pas demandé ce lien, vous pouvez ignorer ce message.',
      ].join('\n'),
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Resend API error (${response.status}): ${errText}`);
  }
}
