import type { KetThuc, SuKien, ThanhVien } from '../types/models';
import { requestJson } from './memberApi';

export interface DeathPayload {
  maThanhVien: string;
  ngayGioMat: string;
  maNguyenNhan: string;
  maDiaDiem: string;
  maNguoiChuTri: string;
  diaDiemCung: string;
}

export interface DeathResult {
  death: KetThuc;
  event: SuKien;
  member: ThanhVien;
}

const path = (treeId: string, id?: string) =>
  `/trees/${encodeURIComponent(treeId)}/deaths${id ? `/${encodeURIComponent(id)}` : ''}`;

export const createDeathApi = (treeId: string, payload: DeathPayload) =>
  requestJson<DeathResult>(path(treeId), { method: 'POST', body: JSON.stringify(payload) });

export const updateDeathApi = (treeId: string, id: string, payload: Omit<DeathPayload, 'maThanhVien'>) =>
  requestJson<DeathResult>(path(treeId, id), { method: 'PUT', body: JSON.stringify(payload) });

export const deleteDeathApi = (treeId: string, id: string) =>
  requestJson<{ maKetThuc: string; member: ThanhVien }>(path(treeId, id), { method: 'DELETE' });
