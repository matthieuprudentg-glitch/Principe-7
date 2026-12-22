import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  mergeProgressStates,
  userProgressStateSchema,
} from '../../src/domain/sync-merge.js';
import type { UserProgressState } from '../../src/domain/types/progress.js';
import { CURRENT_SCHEMA_VERSION } from '../../src/domain/types/sync.js';
import { getSessionFromRequest } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ipLimit = await checkRateLimit(`sync:push:${getClientIp(req)}`, 60, 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: 'Trop de requêtes.' });
    return;
  }

  const session = getSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Non authentifié.' });
    return;
  }

  const parsed = userProgressStateSchema.safeParse(req.body?.state);
  if (!parsed.success) {
    res.status(400).json({ error: 'État de progression invalide.' });
    return;
  }

  const incoming: UserProgressState = parsed.data;
  const sql = getDb();

  const existingRows = await sql`
    SELECT state_json FROM user_sync_state WHERE user_id = ${session.userId}
  `;
  const existingRow = existingRows[0] as { state_json: unknown } | undefined;

  let finalState = incoming;
  if (existingRow) {
    const remoteParsed = userProgressStateSchema.safeParse(existingRow.state_json);
    if (remoteParsed.success) {
      finalState = mergeProgressStates(incoming, remoteParsed.data);
    }
  }

  await sql`
    INSERT INTO user_sync_state (user_id, schema_version, state_json, updated_at)
    VALUES (${session.userId}, ${CURRENT_SCHEMA_VERSION}, ${JSON.stringify(finalState)}::jsonb, NOW())
    ON CONFLICT (user_id) DO UPDATE
    SET
      schema_version = ${CURRENT_SCHEMA_VERSION},
      state_json = ${JSON.stringify(finalState)}::jsonb,
      updated_at = NOW()
  `;

  res.status(200).json({ ok: true, state: finalState });
}
