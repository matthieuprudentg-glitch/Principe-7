import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  mergeProgressStates,
  userProgressStateSchema,
} from '../../src/domain/sync-merge.js';
import type { UserProgressState } from '../../src/domain/types/progress.js';
import { CURRENT_SCHEMA_VERSION } from '../../src/domain/types/sync.js';
import { getAuthenticatedSession } from '../_lib/auth.js';
import { getDb } from '../_lib/db.js';
import { METHOD_NOT_ALLOWED, NOT_AUTHENTICATED, TOO_MANY_REQUESTS, withErrors } from '../_lib/http.js';
import { checkRateLimit, getClientIp } from '../_lib/rate-limit.js';

const MAX_STATE_BYTES = 1_000_000;
const MAX_ATTEMPTS = 4;

async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: METHOD_NOT_ALLOWED });
    return;
  }

  const ipLimit = await checkRateLimit(`sync:push:${getClientIp(req)}`, 60, 60_000);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: TOO_MANY_REQUESTS });
    return;
  }

  const session = await getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: NOT_AUTHENTICATED });
    return;
  }

  const parsed = userProgressStateSchema.safeParse(req.body?.state);
  if (!parsed.success) {
    res.status(400).json({ error: 'Progression invalide.' });
    return;
  }

  const incoming: UserProgressState = parsed.data;
  const sql = getDb();

  // Écriture optimiste : si une autre synchro modifie la ligne entre la lecture et l'écriture,
  // l'UPDATE ne touche aucune ligne et on refait la fusion avec la version la plus récente.
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const existingRows = await sql`
      SELECT state_json FROM user_sync_state WHERE user_id = ${session.userId}
    `;
    const existingRow = existingRows[0] as { state_json: unknown } | undefined;

    if (!existingRow) {
      const json = JSON.stringify(incoming);
      if (json.length > MAX_STATE_BYTES) {
        res.status(413).json({ error: 'Progression trop volumineuse.' });
        return;
      }
      const inserted = await sql`
        INSERT INTO user_sync_state (user_id, schema_version, state_json, updated_at)
        VALUES (${session.userId}, ${CURRENT_SCHEMA_VERSION}, ${json}::jsonb, NOW())
        ON CONFLICT (user_id) DO NOTHING
        RETURNING user_id
      `;
      if (inserted.length > 0) {
        res.status(200).json({ ok: true, state: incoming });
        return;
      }
      continue;
    }

    const remoteParsed = userProgressStateSchema.safeParse(existingRow.state_json);
    const finalState = remoteParsed.success
      ? mergeProgressStates(incoming, remoteParsed.data)
      : incoming;
    const finalJson = JSON.stringify(finalState);
    if (finalJson.length > MAX_STATE_BYTES) {
      res.status(413).json({ error: 'Progression trop volumineuse.' });
      return;
    }

    const updated = await sql`
      UPDATE user_sync_state
      SET
        schema_version = ${CURRENT_SCHEMA_VERSION},
        state_json = ${finalJson}::jsonb,
        updated_at = NOW()
      WHERE user_id = ${session.userId}
        AND state_json = ${JSON.stringify(existingRow.state_json)}::jsonb
      RETURNING user_id
    `;
    if (updated.length > 0) {
      res.status(200).json({ ok: true, state: finalState });
      return;
    }
  }

  res.status(409).json({ error: 'Synchronisation en conflit. Réessaie.' });
}

export default withErrors(handler);
