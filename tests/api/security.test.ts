import { describe, expect, it } from 'vitest';
import {
  getSessionFromRequest,
  hashEmail,
  parseCookies,
  signSession,
  verifySessionToken,
} from '../../api/_lib/auth';
import { isAllowedPushEndpoint } from '../../api/_lib/push-endpoint';
import { FakeClock } from '../../src/domain/clock';
import { createInitialProgressState } from '../../src/domain/state-factory';
import { userProgressStateSchema } from '../../src/domain/sync-merge';

describe('isAllowedPushEndpoint', () => {
  it('accepte les services push officiels en https', () => {
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
    expect(isAllowedPushEndpoint('https://web.push.apple.com/abc')).toBe(true);
  });

  it('refuse http, IP internes, ports et faux domaines', () => {
    expect(isAllowedPushEndpoint('http://fcm.googleapis.com/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://169.254.169.254/latest')).toBe(false);
    expect(isAllowedPushEndpoint('https://localhost/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com.evil.test/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com:8443/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://user:pw@fcm.googleapis.com/x')).toBe(false);
    expect(isAllowedPushEndpoint('pas une url')).toBe(false);
  });
});

describe('cookies mal formés', () => {
  it('ne lève pas d\'erreur sur un encodage invalide', () => {
    expect(() => parseCookies('istqb_session=%E0%A4%A')).not.toThrow();
    expect(
      getSessionFromRequest({ headers: { cookie: 'istqb_session=%E0%A4%A' } } as never)
    ).toBeNull();
  });
});

describe('hashEmail', () => {
  it('est stable et ne contient pas l\'adresse', () => {
    const h = hashEmail('a@b.fr');
    expect(h).toBe(hashEmail('a@b.fr'));
    expect(h).not.toContain('a@b.fr');
    expect(h).not.toBe(hashEmail('c@d.fr'));
  });
});

describe('session_epoch et bornes de synchronisation', () => {
  it('conserve le champ ep (session_epoch) dans le jeton signé', () => {
    const now = 1_700_000_000_000;
    const token = signSession({
      userId: 'u-1',
      email: 'a@b.fr',
      exp: Math.floor(now / 1000) + 600,
      ep: 3,
    });
    const verified = verifySessionToken(token, now);
    expect(verified?.ep).toBe(3);
  });

  it('rejette un état de progression qui dépasse les bornes', () => {
    const clock = new FakeClock('2026-05-01T12:00:00Z');
    const state = createInitialProgressState(clock);
    expect(userProgressStateSchema.safeParse(state).success).toBe(true);

    const oversized = {
      ...state,
      streak: {
        ...state.streak,
        frozenDates: Array.from({ length: 1001 }, () => '2026-05-01'),
      },
    };
    expect(userProgressStateSchema.safeParse(oversized).success).toBe(false);
  });
});
