import { apiClient } from '../services/apiClient';

export type SortField = 'doi' | 'ngaySinh' | 'hoTen' | 'maThanhVien';

export interface MemberSearchParams {
  q?: string;
  doi?: number;
  gioiTinh?: 'Nam' | 'Nữ';
  maQueQuan?: string;
  maNgheNghiep?: string;
  trangThai?: 'Còn sống' | 'Đã mất';
  namSinhTu?: number;
  namSinhDen?: number;
  page?: number;
  pageSize?: number;
  sortBy?: SortField;
  sortDir?: 'asc' | 'desc';
}

export interface MemberSearchItem {
  stt: number;
  maThanhVien: string;
  hoTen: string;
  gioiTinh: string;
  ngaySinh: string;
  doi: number;
  maCha: string | null;
  maMe: string | null;
  tenCha: string | null;
  tenMe: string | null;
  maQueQuan: string;
  tenQueQuan: string;
  maNgheNghiep: string;
  tenNgheNghiep: string;
  trangThai: string;
}

export interface MemberSearchData {
  items: MemberSearchItem[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  totalInTree: number;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function searchMembers(
  treeId: string,
  params: MemberSearchParams,
  signal?: AbortSignal
): Promise<MemberSearchData> {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') qs.set(key, String(value));
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const res = await apiClient.get<MemberSearchData>(
    `/trees/${encodeURIComponent(treeId)}/members${suffix}`,
    { signal, silent: true }
  );

  if (res.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (!res.ok || !res.data) {
    throw new ApiError(res.message || 'Không tra cứu được. Vui lòng thử lại.', res.status);
  }
  return res.data;
}

/** Lấy toàn bộ kết quả theo bộ lọc (dùng cho In và Xuất CSV, không phân trang). */
export async function fetchAllMembers(
  treeId: string,
  params: MemberSearchParams
): Promise<MemberSearchItem[]> {
  const data = await searchMembers(treeId, { ...params, page: 1, pageSize: 5000 });
  return data.items;
}
