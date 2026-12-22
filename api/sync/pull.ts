import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getAuthenticatedSession } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { METHOD_NOT_ALLOWED, NOT_AUTHENTICATED, TOO_MANY_REQUESTS, withErrors } from '../_lib/http.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const ipLimit = await checkRateLimit(`sync:pull:${getClientIp(req)}`, 60, 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: TOO_MANY_REQUESTS });
    return;
  }

  const session = await getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: NOT_AUTHENTICATED });
    return;
  }

  const sql = getDb();
  const rows = await sql`
    SELECT schema_version, state_json, updated_at
    FROM user_sync_state
    WHERE user_id = ${session.userId}
  `;

  const row = rows[0] as
    | { schema_version: number; state_json: unknown; updated_at: string }
    | undefined;

  if (!row) {
    res.status(200).json({ state: null });
    return;
  }

  res.status(200).json({
    schemaVersion: row.schema_version,
    state: row.state_json,
    updatedAt: row.updated_at,
  });
}

export default withErrors(handler);
