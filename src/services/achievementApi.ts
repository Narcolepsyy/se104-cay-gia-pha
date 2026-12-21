import type { GhiNhanThanhTich, LoaiThanhTich } from '../types/models';
import { requestJson as requestResult } from './memberApi';
const requestJson = async <T,>(path: string, options?: Parameters<typeof requestResult>[1]): Promise<T> => { const result = await requestResult<T>(path, options); if (!result.ok || result.data === undefined) throw new Error(result.message); return result.data; };

export type AchievementRecord = GhiNhanThanhTich & { loaiThanhTich: LoaiThanhTich };
export type AchievementPayload = Omit<GhiNhanThanhTich, 'maGhiNhan'>;
const treePath = (treeId: string) => `/trees/${encodeURIComponent(treeId)}/achievements`;
export const fetchAchievementsApi = (treeId: string, signal: AbortSignal) => requestJson<AchievementRecord[]>(treePath(treeId), { signal });
export const fetchAchievementTypesApi = (signal: AbortSignal) => requestJson<LoaiThanhTich[]>('/settings/achievement-types', { signal });
export const createAchievementApi = (treeId: string, payload: AchievementPayload, signal?: AbortSignal) => requestJson<AchievementRecord>(treePath(treeId), { method: 'POST', body: JSON.stringify(payload), signal });
export const updateAchievementApi = (treeId: string, id: string, payload: AchievementPayload, signal?: AbortSignal) => requestJson<AchievementRecord>(`${treePath(treeId)}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload), signal });
export const deleteAchievementApi = (treeId: string, id: string, signal?: AbortSignal) => requestJson<GhiNhanThanhTich>(`${treePath(treeId)}/${encodeURIComponent(id)}`, { method: 'DELETE', signal });
