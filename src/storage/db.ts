import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { ActiveExamState } from '../domain/types/exam';
import type { UserProgressState } from '../domain/types/progress';

interface IstqbDbSchema extends DBSchema {
  kv: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'istqb-fondation-pwa';
const DB_VERSION = 1;
const PROGRESS_KEY = 'user_progress';
const ACTIVE_EXAM_KEY = 'active_exam';
const SYNC_DIRTY_KEY = 'sync_dirty';

let dbPromise: Promise<IDBPDatabase<IstqbDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<IstqbDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<IstqbDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Requests persistent browser storage so the OS does not evict offline progress.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    const already = await navigator.storage.persisted?.();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function loadLocalProgress(): Promise<UserProgressState | null> {
  try {
    const db = await getDb();
    const val = await db.get('kv', PROGRESS_KEY);
    return (val as UserProgressState | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function saveLocalProgress(state: UserProgressState, markDirty = true): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('kv', 'readwrite');
  await tx.store.put(state, PROGRESS_KEY);
  if (markDirty) {
    await tx.store.put(true, SYNC_DIRTY_KEY);
  }
  await tx.done;
}

export async function isSyncDirty(): Promise<boolean> {
  try {
    const db = await getDb();
    return Boolean(await db.get('kv', SYNC_DIRTY_KEY));
  } catch {
    return false;
  }
}

export async function clearSyncDirty(): Promise<void> {
  const db = await getDb();
  await db.put('kv', false, SYNC_DIRTY_KEY);
}

export async function loadActiveExam(): Promise<ActiveExamState | null> {
  try {
    const db = await getDb();
    const val = await db.get('kv', ACTIVE_EXAM_KEY);
    return (val as ActiveExamState | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function saveActiveExam(exam: ActiveExamState | null): Promise<void> {
  const db = await getDb();
  if (exam === null) {
    await db.delete('kv', ACTIVE_EXAM_KEY);
  } else {
    await db.put('kv', exam, ACTIVE_EXAM_KEY);
  }
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDb();
  await db.clear('kv');
}
