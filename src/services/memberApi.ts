import { apiClient } from './apiClient';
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

function parseErrorPayload(
  status: number,
  message: string,
  data: unknown
): { message: string; fieldErrors?: Record<string, string>; details?: string[] } {
  const baseMessage = message.trim() || `Yêu cầu API thất bại (HTTP ${status}).`;
  const errorData = data && typeof data === 'object' ? (data as ApiErrorData) : null;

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
  const res = await apiClient.request<T>(path, { ...init, silent: true });

  if (res.aborted) {
    return {
      ok: false,
      aborted: true,
      message: res.message,
    };
  }

  if (!res.ok) {
    if (res.status === 0) {
      return {
        ok: false,
        status: 0,
        networkError: true,
        message: res.message,
      };
    }
    const parsed = parseErrorPayload(res.status, res.message, res.data);
    return {
      ok: false,
      status: res.status,
      message: parsed.message,
      fieldErrors: parsed.fieldErrors,
      details: parsed.details,
    };
  }

  return {
    ok: true,
    status: res.status,
    message: res.message,
    data: res.data,
  };
}

export function fetchTreeMembersApi(
  treeId: string,
  options?: { signal?: AbortSignal }
): Promise<ApiActionResult<ThanhVien[]>> {
  return requestJson<ThanhVien[]>(`/trees/${encodeURIComponent(treeId)}/members/all`, {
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
