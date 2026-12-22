import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSessionFromRequest } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ipLimit = await checkRateLimit(`sync:pull:${getClientIp(req)}`, 60, 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de requêtes.' });
    return;
  }

  const session = getSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Non authentifié.' });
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
