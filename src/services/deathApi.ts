import type { KetThuc, SuKien, ThanhVien } from '../types/models';
import { requestJson } from './memberApi';

export type DeathWithEvents = KetThuc & { suKien: SuKien[] };
export interface DeathPayload { maThanhVien: string; ngayGioMat: string; maNguyenNhan: string; maDiaDiem: string; maNguoiChuTri: string; diaDiemCung: string }
export interface DeathResult { death: KetThuc; event: SuKien; member: ThanhVien }

export const fetchTreeDeathsApi = (treeId: string, signal?: AbortSignal) => requestJson<DeathWithEvents[]>(`/trees/${encodeURIComponent(treeId)}/deaths`, { signal });
export const createDeathApi = (treeId: string, payload: DeathPayload) => requestJson<DeathResult>(`/trees/${encodeURIComponent(treeId)}/deaths`, { method: 'POST', body: JSON.stringify(payload) });
export interface DeathCatalogs { nguyenNhanMat: { maNguyenNhan: string; tenNguyenNhan: string }[]; diaDiemMaiTang: { maDiaDiem: string; tenDiaDiem: string }[] }
export const fetchDeathCatalogsApi = (signal?: AbortSignal) => requestJson<DeathCatalogs>('/settings/death-catalogs', { signal });
