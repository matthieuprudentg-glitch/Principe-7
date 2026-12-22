import type { Language } from '../domain/types/question';
import type { UserProgressState } from '../domain/types/progress';

export interface AuthUser {
  id: string;
  email: string;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erreur serveur (${res.status})`);
  }
  return data;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await apiJson<{ authenticated: boolean; user: AuthUser | null }>('/api/auth/me');
    return res.authenticated ? res.user : null;
  } catch {
    return null;
  }
}

export async function requestMagicLink(email: string): Promise<{ message: string }> {
  return apiJson<{ ok: boolean; message: string }>('/api/auth/request-link', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function verifyMagicToken(token: string): Promise<AuthUser> {
  const res = await apiJson<{ ok: boolean; user: AuthUser }>('/api/auth/verify', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
  return res.user;
}

export async function logoutAccount(): Promise<void> {
  await apiJson('/api/auth/logout', { method: 'POST' });
}

export async function deleteAccountGdpr(): Promise<void> {
  await apiJson('/api/account/delete', { method: 'DELETE' });
}

export async function syncPushProgress(state: UserProgressState): Promise<UserProgressState> {
  const res = await apiJson<{ ok: boolean; state: UserProgressState }>('/api/sync/push', {
    method: 'POST',
    body: JSON.stringify({ state }),
  });
  return res.state;
}

export async function syncPullProgress(): Promise<UserProgressState | null> {
  const res = await apiJson<{ state: UserProgressState | null }>('/api/sync/pull');
  return res.state;
}

export async function submitQuestionReport(params: {
  questionId: string;
  language: Language;
  reason: string;
  comment?: string;
}): Promise<void> {
  await apiJson('/api/reports/create', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function subscribePushOnServer(sub: PushSubscription): Promise<void> {
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Abonnement push incomplet.');
  }
  await apiJson('/api/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: {
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
      tzOffsetMinutes: -new Date().getTimezoneOffset(),
    }),
  });
}

export async function unsubscribePushOnServer(endpoint?: string): Promise<void> {
  await apiJson('/api/push/unsubscribe', {
    method: 'POST',
    body: JSON.stringify(endpoint ? { endpoint } : {}),
  });
}
