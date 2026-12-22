import { addDaysToDateKey, diffDateKeys, type Clock } from './clock.js';
import type { SrsEntry, SrsStage } from './types/progress.js';

/**
 * Spaced-repetition intervals in days:
 * Stage 0 -> J+1
 * Stage 1 -> J+3
 * Stage 2 -> J+7
 * Stage 3 -> J+14 (success when due at Stage 3 removes item from the pile)
 */
export const SRS_INTERVALS_DAYS: readonly [number, number, number, number] = [1, 3, 7, 14] as const;

export function isSrsEntryDue(entry: SrsEntry, todayKey: string): boolean {
  return diffDateKeys(entry.dueDate, todayKey) >= 0;
}

/**
 * Places an item into the error pile at stage 0 (due J+1).
 * Used on a wrong answer, on "J'ai deviné", or on flashcard "À revoir".
 */
export function addOrResetToErrorPile(
  pile: Record<string, SrsEntry>,
  itemId: string,
  clock: Clock
): Record<string, SrsEntry> {
  const now = clock.nowMs();
  const todayKey = clock.localDateKey(now);
  const existing = pile[itemId];

  const nextEntry: SrsEntry = {
    itemId,
    stage: 0,
    dueDate: addDaysToDateKey(todayKey, SRS_INTERVALS_DAYS[0]),
    addedAtMs: existing?.addedAtMs ?? now,
    lastReviewedAtMs: now,
  };

  return {
    ...pile,
    [itemId]: nextEntry,
  };
}

/**
 * Records a correct answer for an item that may be in the error pile.
 * - If not in pile: no change.
 * - If in pile and NOT yet due (answered early): does NOT advance the stage.
 * - If in pile and due:
 *   - Stage 0 (J+1) -> Stage 1 (J+3)
 *   - Stage 1 (J+3) -> Stage 2 (J+7)
 *   - Stage 2 (J+7) -> Stage 3 (J+14)
 *   - Stage 3 (J+14) -> exits the pile!
 */
export function advanceSrsOnCorrect(
  pile: Record<string, SrsEntry>,
  itemId: string,
  clock: Clock
): { nextPile: Record<string, SrsEntry>; graduated: boolean; advanced: boolean } {
  const existing = pile[itemId];
  if (!existing) {
    return { nextPile: pile, graduated: false, advanced: false };
  }

  const now = clock.nowMs();
  const todayKey = clock.localDateKey(now);

  if (!isSrsEntryDue(existing, todayKey)) {
    // Early review does NOT advance the stage
    return { nextPile: pile, graduated: false, advanced: false };
  }

  if (existing.stage === 3) {
    const nextPile = { ...pile };
    delete nextPile[itemId];
    return { nextPile, graduated: true, advanced: true };
  }

  const nextStage = (existing.stage + 1) as SrsStage;
  const intervalDays = SRS_INTERVALS_DAYS[nextStage];
  const updated: SrsEntry = {
    ...existing,
    stage: nextStage,
    dueDate: addDaysToDateKey(todayKey, intervalDays),
    lastReviewedAtMs: now,
  };

  return {
    nextPile: {
      ...pile,
      [itemId]: updated,
    },
    graduated: false,
    advanced: true,
  };
}

/**
 * Returns all items due today (including overdue items), ordered oldest-due first.
 */
export function getDuePileItems(pile: Record<string, SrsEntry>, clock: Clock): SrsEntry[] {
  const todayKey = clock.localDateKey();
  return Object.values(pile)
    .filter((entry) => isSrsEntryDue(entry, todayKey))
    .sort((a, b) => {
      const dateCmp = diffDateKeys(b.dueDate, a.dueDate);
      if (dateCmp !== 0) return dateCmp; // older dueDate first
      return a.addedAtMs - b.addedAtMs;
    });
}

/**
 * Counts how many errors will be due tomorrow (used in daily goal completion summary).
 */
export function countItemsDueTomorrow(pile: Record<string, SrsEntry>, clock: Clock): number {
  const tomorrowKey = addDaysToDateKey(clock.localDateKey(), 1);
  return Object.values(pile).filter((entry) => entry.dueDate === tomorrowKey).length;
}
