/**
 * API client tạm cho tra cứu thành viên (MH05).
 * TODO (issue #4): chuyển sang API client chung của dự án khi có.
 */
const API_BASE = '/api';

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

interface ActionResult<T> {
  ok: boolean;
  message: string;
  data?: T;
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
  const url = `${API_BASE}/trees/${encodeURIComponent(treeId)}/members?${qs.toString()}`;

  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError('Không kết nối được máy chủ API. Hãy kiểm tra backend (cổng 4000) đã chạy chưa.', 0);
  }

  let body: ActionResult<MemberSearchData> | null = null;
  try {
    body = (await res.json()) as ActionResult<MemberSearchData>;
  } catch {
    body = null;
  }
  if (!res.ok || !body?.ok || !body.data) {
    throw new ApiError(body?.message ?? `Lỗi máy chủ (${res.status})`, res.status);
  }
  return body.data;
}

/** Lấy toàn bộ kết quả theo bộ lọc (dùng cho In và Xuất CSV, không phân trang). */
export async function fetchAllMembers(
  treeId: string,
  params: MemberSearchParams
): Promise<MemberSearchItem[]> {
  const data = await searchMembers(treeId, { ...params, page: 1, pageSize: 5000 });
  return data.items;
}
