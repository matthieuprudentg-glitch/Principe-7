import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  generateMagicToken,
  hashToken,
  signSession,
  verifySessionToken,
} from '../../api/_lib/auth';
import {
  checkMemoryRateLimit,
  resetMemoryRateLimits,
} from '../../api/_lib/rate-limit';

describe('backend auth, rate-limiting, and security headers', () => {
  it('signs and verifies session tokens and rejects tampered or expired tokens', () => {
    const now = 1_700_000_000_000;
    const token = signSession({
      userId: 'user-123',
      email: 'test@example.com',
      exp: Math.floor(now / 1000) + 600,
    });

    const verified = verifySessionToken(token, now);
    expect(verified?.userId).toBe('user-123');
    expect(verified?.email).toBe('test@example.com');

    // Tampered token must fail
    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifySessionToken(tampered, now)).toBeNull();

    // Expired token must fail
    expect(verifySessionToken(token, now + 601_000)).toBeNull();

    // Magic token hash matches
    const { rawToken, tokenHash } = generateMagicToken();
    expect(hashToken(rawToken)).toBe(tokenHash);
  });

  it('enforces 3-per-hour magic link cap and resets after window', () => {
    resetMemoryRateLimits();
    const t0 = 1_700_000_000_000;
    const hour = 60 * 60_000;

    expect(checkMemoryRateLimit('auth:email:a@b.fr', 3, hour, t0).allowed).toBe(true);
    expect(checkMemoryRateLimit('auth:email:a@b.fr', 3, hour, t0 + 1000).allowed).toBe(true);
    expect(checkMemoryRateLimit('auth:email:a@b.fr', 3, hour, t0 + 2000).allowed).toBe(true);
    expect(checkMemoryRateLimit('auth:email:a@b.fr', 3, hour, t0 + 3000).allowed).toBe(false);

    // After 1 hour window expires, allowed again
    expect(checkMemoryRateLimit('auth:email:a@b.fr', 3, hour, t0 + hour + 1).allowed).toBe(true);
  });

  it('configures strict CSP (no CDN) and security headers in vercel.json', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
    const config = JSON.parse(raw) as {
      headers: Array<{ headers: Array<{ key: string; value: string }> }>;
      crons: Array<{ path: string; schedule: string }>;
    };

    const headers = config.headers[0]?.headers ?? [];
    const csp = headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain('https://'); // zero external CDN
    expect(headers.some((h) => h.key === 'X-Frame-Options' && h.value === 'DENY')).toBe(true);
    expect(headers.some((h) => h.key === 'X-Content-Type-Options' && h.value === 'nosniff')).toBe(true);
    expect(config.crons.some((c) => c.path === '/api/push/cron')).toBe(true);
  });
});
