import type { CayGiaPha, LoaiCayType } from '../types/models';
import { apiClient } from './apiClient';
import { requestJson } from './memberApi';

export interface TreeWithStats extends CayGiaPha {
  soThanhVien: number;
  soDoi: number;
}

export interface TreePayload {
  tenCayGiaPha: string;
  loaiCay: LoaiCayType;
  moTaLoiBat: string;
  congKhai?: boolean;
}

export function listTreesApi(signal?: AbortSignal) {
  return apiClient.get<TreeWithStats[]>('/trees', { signal });
}

export function createTreeApi(payload: TreePayload) {
  return requestJson<CayGiaPha>('/trees', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateTreeApi(treeId: string, payload: TreePayload) {
  return requestJson<CayGiaPha>(`/trees/${encodeURIComponent(treeId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteTreeApi(treeId: string) {
  return apiClient.delete(`/trees/${encodeURIComponent(treeId)}`);
}

export function exportTreeApi(treeId: string) {
  return apiClient.get<Record<string, unknown>>(`/trees/${encodeURIComponent(treeId)}/export`);
}
