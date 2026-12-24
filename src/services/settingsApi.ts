import type { GenealogyDatabase, ThamSo } from '../types/models';
import type { CatalogKey } from '../store/GenealogyContext';
import { requestJson } from './memberApi';

export type SettingsData = Pick<GenealogyDatabase, 'loaiQuanHe' | 'queQuan' | 'ngheNghiep' | 'loaiThanhTich' | 'nguyenNhanMat' | 'diaDiemMaiTang' | 'mocTuoiMungTho' | 'loaiThuChi' | 'thamSo'>;
export const fetchSettingsApi = (signal?: AbortSignal) => requestJson<SettingsData>('/settings', { signal });
export const saveCatalogApi = (catalog: CatalogKey, payload: Record<string, unknown>, id?: string) =>
  requestJson(`/settings/catalogs/${catalog}${id ? `/${encodeURIComponent(id)}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
export const deleteCatalogApi = (catalog: CatalogKey, id: string) =>
  requestJson(`/settings/catalogs/${catalog}/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const updateParamsApi = (values: Partial<Record<ThamSo['tenThamSo'], number>>) =>
  requestJson<ThamSo[]>('/settings/params', { method: 'PUT', body: JSON.stringify(values) });
