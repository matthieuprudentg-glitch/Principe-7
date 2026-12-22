/**
 * Injectable clock abstraction for deterministic unit testing of dates,
 * local-day streaks, spaced-repetition intervals, exam timers, and quiet hours.
 */
export interface Clock {
  /** Current timestamp in milliseconds since Unix epoch. */
  nowMs(): number;
  /**
   * Local calendar date formatted as YYYY-MM-DD in the user's local timezone.
   */
  localDateKey(timestampMs?: number): string;
  /** Local hour (0-23) for a given timestamp. */
  localHour(timestampMs?: number): number;
  /** Local day of week (0 = Sunday, 6 = Saturday) for a given timestamp. */
  localDayOfWeek(timestampMs?: number): number;
}

export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKeyToUtcNoonMs(dateKey: string): number {
  const parts = dateKey.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  return Date.UTC(year, month, day, 12, 0, 0, 0);
}

/**
 * Adds a signed number of calendar days to a YYYY-MM-DD key without DST drift.
 */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const ms = parseDateKeyToUtcNoonMs(dateKey) + deltaDays * 86_400_000;
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Signed difference in calendar days: diffDays("2026-01-01", "2026-01-04") === 3.
 */
export function diffDateKeys(fromDateKey: string, toDateKey: string): number {
  const fromMs = parseDateKeyToUtcNoonMs(fromDateKey);
  const toMs = parseDateKeyToUtcNoonMs(toDateKey);
  return Math.round((toMs - fromMs) / 86_400_000);
}

export const systemClock: Clock = {
  nowMs: () => Date.now(),
  localDateKey: (timestampMs?: number) =>
    formatLocalDateKey(new Date(timestampMs ?? Date.now())),
  localHour: (timestampMs?: number) =>
    new Date(timestampMs ?? Date.now()).getHours(),
  localDayOfWeek: (timestampMs?: number) =>
    new Date(timestampMs ?? Date.now()).getDay(),
};

/**
 * Deterministic clock for tests. Accepts a fixed timezone offset in minutes
 * (e.g. +60 for CET, +120 for CEST, 0 for UTC) so tests behave identically on every CI machine.
 */
export class FakeClock implements Clock {
  private currentMs: number;
  private readonly tzOffsetMinutes: number;

  constructor(initialIsoUtc: string, tzOffsetMinutes = 0) {
    this.currentMs = Date.parse(initialIsoUtc);
    this.tzOffsetMinutes = tzOffsetMinutes;
  }

  nowMs(): number {
    return this.currentMs;
  }

  setIsoUtc(isoUtc: string): void {
    this.currentMs = Date.parse(isoUtc);
  }

  advanceMs(deltaMs: number): void {
    this.currentMs += deltaMs;
  }

  advanceMinutes(minutes: number): void {
    this.currentMs += minutes * 60_000;
  }

  advanceHours(hours: number): void {
    this.currentMs += hours * 3_600_000;
  }

  advanceDays(days: number): void {
    this.currentMs += days * 86_400_000;
  }

  private shiftedDate(timestampMs?: number): Date {
    const base = timestampMs ?? this.currentMs;
    return new Date(base + this.tzOffsetMinutes * 60_000);
  }

  localDateKey(timestampMs?: number): string {
    const d = this.shiftedDate(timestampMs);
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  localHour(timestampMs?: number): number {
    return this.shiftedDate(timestampMs).getUTCHours();
  }

  localDayOfWeek(timestampMs?: number): number {
    return this.shiftedDate(timestampMs).getUTCDay();
  }
}
