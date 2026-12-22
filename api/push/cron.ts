import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FakeClock } from '../../src/domain/clock.js';
import { evaluateNotificationTrigger } from '../../src/domain/notification-scheduler.js';
import { userProgressStateSchema } from '../../src/domain/sync-merge.js';
import { getDb } from '../_lib/db.js';
import { sendAdaptivePushNotification } from '../_lib/web-push.js';

/**
 * Hourly scheduled job (vercel.json crons) that evaluates adaptive notification rules
 * per subscribed user (7-day learning phase, strict 22h-8h silence, daily goal check,
 * habitual weekday hour) and dispatches generic privacy-safe Web Push reminders.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}`) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const sql = getDb();
  const rows = await sql`
    SELECT
      ps.id,
      ps.endpoint,
      ps.p256dh,
      ps.auth,
      ps.tz_offset_minutes,
      ps.last_notified_date,
      uss.state_json
    FROM push_subscriptions ps
    INNER JOIN user_sync_state uss ON uss.user_id = ps.user_id
  `;

  const nowIso = new Date().toISOString();
  let sentCount = 0;
  let cleanedCount = 0;

  for (const rawRow of rows) {
    const row = rawRow as {
      id: string;
      endpoint: string;
      p256dh: string;
      auth: string;
      tz_offset_minutes: number;
      last_notified_date: string | null;
      state_json: unknown;
    };

    const parsedState = userProgressStateSchema.safeParse(row.state_json);
    if (!parsedState.success) continue;

    // Evaluate rules in the subscriber's own local timezone
    const userClock = new FakeClock(nowIso, row.tz_offset_minutes);
    const todayKey = userClock.localDateKey();
    if (row.last_notified_date === todayKey) continue;

    const decision = evaluateNotificationTrigger(parsedState.data, userClock);
    if (!decision.shouldSend) continue;

    const result = await sendAdaptivePushNotification({
      endpoint: row.endpoint,
      p256dh: row.p256dh,
      auth: row.auth,
    });

    if (result.ok) {
      sentCount += 1;
      await sql`
        UPDATE push_subscriptions
        SET last_notified_date = ${todayKey}, updated_at = NOW()
        WHERE id = ${row.id}
      `;
    } else if (result.gone) {
      cleanedCount += 1;
      await sql`DELETE FROM push_subscriptions WHERE id = ${row.id}`;
    }
  }

  res.status(200).json({ ok: true, checked: rows.length, sent: sentCount, cleaned: cleanedCount });
}
