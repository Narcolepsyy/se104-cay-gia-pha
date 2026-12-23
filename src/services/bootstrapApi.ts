import type { GenealogyDatabase } from '../types/models';
import { apiClient } from './apiClient';

export interface BootstrapPayload {
  database: GenealogyDatabase;
}

export interface BackupSnapshotPayload {
  exportedAt: string;
  schemaVersion: string;
  database: GenealogyDatabase;
}

export function fetchBootstrapApi(signal?: AbortSignal) {
  return apiClient.get<BootstrapPayload>('/bootstrap', { signal, silent: true });
}

export function exportBackupApi() {
  return apiClient.get<BackupSnapshotPayload>('/backup/export');
}
