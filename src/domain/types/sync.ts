import type { UserProgressState } from './progress.js';

export const CURRENT_SCHEMA_VERSION = 1;

export interface ExportEnvelope {
  app: 'istqb-fondation-pwa';
  schemaVersion: number;
  exportedAtMs: number;
  state: UserProgressState;
}

export interface SyncPayload {
  schemaVersion: number;
  clientUpdatedAtMs: number;
  state: UserProgressState;
}
