import type { ActionResult, GioiTinh, ThanhVien } from '../types/models';

export interface ApiErrorData {
  code?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  formErrors?: string[];
  details?: string[];
  references?: Record<string, number>;
}

export interface ApiActionResult<T = undefined> extends ActionResult<T> {
  status?: number;
  fieldErrors?: Record<string, string>;
  details?: string[];
  networkError?: boolean;
  aborted?: boolean;
}

export interface CreateMemberApiPayload {
  hoTen: string;
  gioiTinh: GioiTinh;
  ngayGioSinh: string;
  ngayPhatSinh: string;
  maQueQuan: string;
  maNgheNghiep: string;
  diaChi: string;
  maThanhVienCu: string | null;
  maLoaiQuanHe: string | null;
  maChaMeConLai?: string | null;
}

export type UpdateMemberApiPayload = Partial<CreateMemberApiPayload>;

export interface DeletedMemberSummary {
  maThanhVien: string;
  hoTen: string;
  maCayGiaPha: string;
}

const FIELD_LABELS: Record<string, string> = {
  hoTen: 'Họ và tên',
  gioiTinh: 'Giới tính',
  ngayGioSinh: 'Ngày giờ sinh',
  ngayPhatSinh: 'Ngày phát sinh quan hệ',
  maQueQuan: 'Quê quán',
  maNgheNghiep: 'Nghề nghiệp',
  diaChi: 'Địa chỉ',
  maThanhVienCu: 'Thành viên cũ',
  maLoaiQuanHe: 'Loại quan hệ',
  maChaMeConLai: 'Cha/Mẹ còn lại',
  maCha: 'Cha',
  maMe: 'Mẹ',
};

function getApiBaseUrl(): string {
  const configured = (
    import.meta as unknown as { env?: { VITE_API_BASE_URL?: string } }
  ).env?.VITE_API_BASE_URL;
  return (configured ? configured.replace(/\/+$/, '') : '') || '/api';
}

function parseErrorPayload(
  status: number,
  payload: unknown
): { message: string; fieldErrors?: Record<string, string>; details?: string[] } {
  const body =
    payload && typeof payload === 'object'
      ? (payload as { message?: unknown; data?: unknown })
      : null;

  const baseMessage =
    body && typeof body.message === 'string' && body.message.trim()
      ? body.message.trim()
      : `Yêu cầu API thất bại (HTTP ${status}).`;

  const errorData =
    body?.data && typeof body.data === 'object' ? (body.data as ApiErrorData) : null;

  const fieldErrors: Record<string, string> = {};
  const details: string[] = [];

  if (errorData?.formErrors && Array.isArray(errorData.formErrors)) {
    for (const msg of errorData.formErrors) {
      if (msg && !details.includes(msg)) details.push(msg);
    }
  }

  if (errorData?.fieldErrors && typeof errorData.fieldErrors === 'object') {
    for (const [field, messages] of Object.entries(errorData.fieldErrors)) {
      if (!Array.isArray(messages) || messages.length === 0) continue;
      const first = messages.find((m) => typeof m === 'string' && m.trim());
      if (!first) continue;
      fieldErrors[field] = first;
      const label = FIELD_LABELS[field] ?? field;
      const formatted = `${label}: ${first}`;
      if (!details.includes(formatted)) details.push(formatted);
    }
  }

  if (errorData?.details && Array.isArray(errorData.details)) {
    for (const msg of errorData.details) {
      if (
        typeof msg === 'string' &&
        msg.trim() &&
        msg !== baseMessage &&
        !details.some((d) => d.includes(msg))
      ) {
        details.push(msg);
      }
    }
  }

  return {
    message: baseMessage,
    fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
    details: details.length > 0 ? details : undefined,
  };
}

export async function requestJson<T>(
  path: string,
  init?: RequestInit
): Promise<ApiActionResult<T>> {
  const url = `${getApiBaseUrl()}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(sessionStorage.getItem('qlcgp_api_token') ? { Authorization: `Bearer ${sessionStorage.getItem('qlcgp_api_token')}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    if (
      init?.signal?.aborted ||
      (err instanceof Error && err.name === 'AbortError')
    ) {
      return {
        ok: false,
        aborted: true,
        message: 'Yêu cầu API đã được hủy.',
      };
    }
    return {
      ok: false,
      networkError: true,
      message:
        'Không thể kết nối máy chủ API. Vui lòng kiểm tra backend đang chạy tại http://localhost:4000.',
    };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const envelope =
    payload && typeof payload === 'object'
      ? (payload as Partial<ActionResult<T>>)
      : null;

  if (!response.ok || envelope?.ok === false) {
    const parsed = parseErrorPayload(response.status, payload);
    return {
      ok: false,
      status: response.status,
      message: parsed.message,
      fieldErrors: parsed.fieldErrors,
      details: parsed.details,
    };
  }

  return {
    ok: true,
    status: response.status,
    message: envelope?.message ?? 'Thao tác thành công.',
    data: envelope?.data,
  };
}

export function fetchTreeMembersApi(
  treeId: string,
  options?: { signal?: AbortSignal }
): Promise<ApiActionResult<ThanhVien[]>> {
  return requestJson<ThanhVien[]>(`/trees/${encodeURIComponent(treeId)}/members`, {
    method: 'GET',
    signal: options?.signal,
  });
}

export function createMemberApi(
  treeId: string,
  payload: CreateMemberApiPayload
): Promise<ApiActionResult<ThanhVien>> {
  return requestJson<ThanhVien>(`/trees/${encodeURIComponent(treeId)}/members`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateMemberApi(
  memberId: string,
  payload: UpdateMemberApiPayload
): Promise<ApiActionResult<ThanhVien>> {
  return requestJson<ThanhVien>(`/members/${encodeURIComponent(memberId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteMemberApi(
  memberId: string
): Promise<ApiActionResult<DeletedMemberSummary>> {
  return requestJson<DeletedMemberSummary>(`/members/${encodeURIComponent(memberId)}`, {
    method: 'DELETE',
  });
}
export type GraphLink = { source: string; target: string; type: 'parent-child' | 'spouse' };
export type GraphGenerationStat = { generation: number; count: number };
export type GraphStats = {
  total: number;
  living: number;
  deceased: number;
  generations: number;
  byGeneration: GraphGenerationStat[];
};
export type TreeGraph = {
  members: ThanhVien[];
  links: GraphLink[];
  stats: GraphStats;
};
export function fetchTreeGraphApi(
  treeId: string,
  options?: { signal?: AbortSignal }
): Promise<ApiActionResult<TreeGraph>> {
  return requestJson<TreeGraph>(`/trees/${encodeURIComponent(treeId)}/graph`, {
    method: 'GET',
    signal: options?.signal,
  });
}
