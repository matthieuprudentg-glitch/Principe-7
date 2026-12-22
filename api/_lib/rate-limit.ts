import type { VercelRequest } from '@vercel/node';
import { getDb } from './db.js';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

const memoryBuckets = new Map<string, { hits: number; resetAtMs: number }>();

export function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]!.trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.length > 0) {
    return realIp.trim();
  }
  return '127.0.0.1';
}

/**
 * Pure in-memory rate limiter (used in tests and when DATABASE_URL is absent).
 */
export function checkMemoryRateLimit(
  bucketKey: string,
  maxHits: number,
  windowMs: number,
  nowMs = Date.now()
): RateLimitResult {
  const current = memoryBuckets.get(bucketKey);
  if (!current || current.resetAtMs <= nowMs) {
    const resetAtMs = nowMs + windowMs;
    memoryBuckets.set(bucketKey, { hits: 1, resetAtMs });
    return { allowed: true, remaining: Math.max(0, maxHits - 1), resetAtMs };
  }

  if (current.hits >= maxHits) {
    return { allowed: false, remaining: 0, resetAtMs: current.resetAtMs };
  }

  current.hits += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxHits - current.hits),
    resetAtMs: current.resetAtMs,
  };
}

export function resetMemoryRateLimits(): void {
  memoryBuckets.clear();
}

/**
 * Distributed rate limiter backed by Neon Postgres (falls back to in-memory if DB unavailable).
 */
export async function checkRateLimit(
  bucketKey: string,
  maxHits: number,
  windowMs: number
): Promise<RateLimitResult> {
  if (!process.env.DATABASE_URL) {
    return checkMemoryRateLimit(bucketKey, maxHits, windowMs);
  }

  const sql = getDb();
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);

  const rows = await sql`
    INSERT INTO rate_limits (bucket_key, hits, window_reset_at)
    VALUES (${bucketKey}, 1, ${resetAt.toISOString()})
    ON CONFLICT (bucket_key) DO UPDATE
    SET
      hits = CASE
        WHEN rate_limits.window_reset_at <= NOW() THEN 1
        ELSE rate_limits.hits + 1
      END,
      window_reset_at = CASE
        WHEN rate_limits.window_reset_at <= NOW() THEN ${resetAt.toISOString()}
        ELSE rate_limits.window_reset_at
      END
    RETURNING hits, window_reset_at
  `;

  const row = rows[0] as { hits: number; window_reset_at: string } | undefined;
  const hits = row?.hits ?? 1;
  const resetAtMs = row ? Date.parse(row.window_reset_at) : resetAt.getTime();

  return {
    allowed: hits <= maxHits,
    remaining: Math.max(0, maxHits - hits),
    resetAtMs,
  };
}
