import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSessionCookie, getAuthenticatedSession } from '../_lib/auth.js';
import { METHOD_NOT_ALLOWED, withErrors } from '../_lib/http.js';

async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const session = await getAuthenticatedSession(req);
  if (!session) {
    // Cookie périmé ou compte supprimé : on le retire pour ne pas rester « connecté » à tort.
    if (req.headers.cookie?.includes('istqb_session=')) clearSessionCookie(res);
    res.status(200).json({ authenticated: false, user: null });
    return;
  }

  res.status(200).json({
    authenticated: true,
    user: { id: session.userId, email: session.email },
  });
}

export default withErrors(handler);
