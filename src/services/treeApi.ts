import type { CayGiaPha, LoaiCayType } from '../types/models';
import { apiClient } from './apiClient';

export interface TreeWithStats extends CayGiaPha {
  soThanhVien: number;
  soDoi: number;
}

export interface TreePayload {
  tenCayGiaPha: string;
  loaiCay: LoaiCayType;
  moTaLoiBat: string;
}

export function listTreesApi(signal?: AbortSignal) {
  return apiClient.get<TreeWithStats[]>('/trees', { signal });
}

export function createTreeApi(payload: TreePayload) {
  return apiClient.post<CayGiaPha>('/trees', payload);
}

export function updateTreeApi(treeId: string, payload: TreePayload) {
  return apiClient.put<CayGiaPha>(`/trees/${encodeURIComponent(treeId)}`, payload);
}

export function deleteTreeApi(treeId: string, force = false, options?: { silent?: boolean }) {
  const qs = force ? '?force=true' : '';
  return apiClient.delete(`/trees/${encodeURIComponent(treeId)}${qs}`, options);
}

export function exportTreeApi(treeId: string) {
  return apiClient.get<Record<string, unknown>>(`/trees/${encodeURIComponent(treeId)}/export`);
}
