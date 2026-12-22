import webpush from 'web-push';
import { GENERIC_NOTIFICATION_PAYLOAD } from '../../src/domain/notification-scheduler.js';

let vapidConfigured = false;

function ensureVapid(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:contact@example.com';

  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function sendAdaptivePushNotification(subscription: {
  endpoint: string;
  p256dh: string;
  auth: string;
}): Promise<{ ok: boolean; gone?: boolean }> {
  if (!ensureVapid()) {
    return { ok: false };
  }

  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify(GENERIC_NOTIFICATION_PAYLOAD),
      { TTL: 3600 }
    );
    return { ok: true };
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 404 || statusCode === 410) {
      return { ok: false, gone: true };
    }
    return { ok: false };
  }
}
