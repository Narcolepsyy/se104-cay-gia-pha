import type { GhiNhanThanhTich } from '../types/models';
import { requestJson } from './memberApi';

export type AchievementPayload = Omit<GhiNhanThanhTich, 'maGhiNhan'>;

const path = (treeId: string, id?: string) =>
  `/trees/${encodeURIComponent(treeId)}/achievements${id ? `/${encodeURIComponent(id)}` : ''}`;

export const createAchievementApi = (treeId: string, payload: AchievementPayload) =>
  requestJson<GhiNhanThanhTich>(path(treeId), { method: 'POST', body: JSON.stringify(payload) });

export const updateAchievementApi = (treeId: string, id: string, payload: AchievementPayload) =>
  requestJson<GhiNhanThanhTich>(path(treeId, id), { method: 'PUT', body: JSON.stringify(payload) });

export const deleteAchievementApi = (treeId: string, id: string) =>
  requestJson<GhiNhanThanhTich>(path(treeId, id), { method: 'DELETE' });
