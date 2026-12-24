import type { GenealogyDatabase } from '../types/models';
import { apiClient } from './apiClient';

export interface BackupSnapshotPayload {
  exportedAt: string;
  schemaVersion: string;
  database: GenealogyDatabase;
}

export interface ServerBackup {
  fileName: string;
  kind: 'auto' | 'manual' | 'pre-restore';
  createdAt: string;
  size: number;
}

export interface RestoreResult {
  safetyCopy: string;
  lockedAccounts: string[];
  counts: { cayGiaPha: number; thanhVien: number; suKien: number; taiKhoan: number };
}

/** Thẻ Sao lưu tự hiện lỗi, nên không hiện thêm thông báo ở góc màn hình. */
const silent = { silent: true };

const file = (fileName: string) => `/backups/${encodeURIComponent(fileName)}`;

export const exportBackupApi = () => apiClient.get<BackupSnapshotPayload>('/backup/export', silent);
export const listServerBackupsApi = () => apiClient.get<ServerBackup[]>('/backups', silent);
export const createServerBackupApi = () => apiClient.post<ServerBackup>('/backups', undefined, silent);
export const downloadServerBackupApi = (fileName: string) =>
  apiClient.get<BackupSnapshotPayload>(file(fileName), silent);
export const restoreFromServerApi = (fileName: string) =>
  apiClient.post<RestoreResult>(`${file(fileName)}/restore`, undefined, silent);
export const restoreFromFileApi = (content: unknown) =>
  apiClient.post<RestoreResult>('/backup/restore', content, silent);
