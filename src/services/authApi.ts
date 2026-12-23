import type {
  ChucNang,
  NhomNguoiDung,
  PhanQuyen,
  ScreenId,
  TaiKhoan,
  TrangThaiTaiKhoan,
} from '../types/models';
import { apiClient, apiRequest } from './apiClient';

export interface ApiAccount extends Omit<TaiKhoan, 'matKhauHash'> {
  matKhauHash?: string;
  thanhVien?: {
    maThanhVien: string;
    hoTen: string;
    doi: number;
    maCayGiaPha: string;
  } | null;
  nhomNguoiDung?: {
    maNhomQuyen: string;
    tenNhomQuyen: string;
  };
}

export interface AuthSessionPayload {
  token: string;
  account: ApiAccount;
  role: NhomNguoiDung;
  permissions: ScreenId[];
}

export interface MePayload {
  account: ApiAccount;
  role: NhomNguoiDung;
  permissions: ScreenId[];
}

export interface RoleWithPermissions extends NhomNguoiDung {
  permissions: ScreenId[];
}

export interface RolesMatrixPayload {
  roles: RoleWithPermissions[];
  functions: ChucNang[];
  permissions: PhanQuyen[];
}

export function loginApi(tenDangNhap: string, matKhau: string) {
  return apiClient.post<AuthSessionPayload>(
    '/auth/login',
    { tenDangNhap, matKhau },
    { silent: true, skipAuthRefresh: true }
  );
}

export function loginGuestApi() {
  return apiClient.post<AuthSessionPayload>('/auth/guest', undefined, {
    silent: true,
    skipAuthRefresh: true,
  });
}

export function getMeApi() {
  return apiClient.get<MePayload>('/auth/me', { silent: true });
}

export function refreshTokenApi() {
  return apiClient.post<AuthSessionPayload>('/auth/refresh', undefined, {
    silent: true,
    skipAuthRefresh: true,
  });
}

export function changePasswordApi(matKhauCu: string, matKhauMoi: string) {
  return apiRequest<{ tenDangNhap: string }>('/auth/change-password', {
    method: 'PUT',
    body: JSON.stringify({ matKhauCu, matKhauMoi }),
  });
}

export function listAccountsApi(params?: {
  search?: string;
  maNhomQuyen?: string;
  trangThai?: TrangThaiTaiKhoan;
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.maNhomQuyen) qs.set('maNhomQuyen', params.maNhomQuyen);
  if (params?.trangThai) qs.set('trangThai', params.trangThai);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ApiAccount[]>(`/accounts${suffix}`);
}

export function createAccountApi(input: {
  tenDangNhap: string;
  matKhau: string;
  maThanhVien: string | null;
  maNhomQuyen: string;
  trangThai: TrangThaiTaiKhoan;
  hoTenHienThi?: string;
}) {
  return apiRequest<ApiAccount>('/accounts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateAccountApi(
  username: string,
  input: {
    matKhau?: string;
    maThanhVien?: string | null;
    maNhomQuyen?: string;
    trangThai?: TrangThaiTaiKhoan;
    hoTenHienThi?: string;
  }
) {
  return apiRequest<ApiAccount>(`/accounts/${encodeURIComponent(username)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function updateAccountStatusApi(username: string, trangThai: TrangThaiTaiKhoan) {
  return apiRequest<ApiAccount>(`/accounts/${encodeURIComponent(username)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ trangThai }),
  });
}

export function deleteAccountApi(username: string) {
  return apiRequest<{ tenDangNhap: string }>(`/accounts/${encodeURIComponent(username)}`, {
    method: 'DELETE',
  });
}

export function getRolesMatrixApi() {
  return apiRequest<RolesMatrixPayload>('/roles');
}

export function getRolePermissionsApi(roleId: string) {
  return apiRequest<{ role: NhomNguoiDung; permissions: ScreenId[]; allFunctions: ChucNang[] }>(
    `/roles/${encodeURIComponent(roleId)}/permissions`
  );
}

export function updateRolePermissionsApi(roleId: string, permissions: ScreenId[]) {
  return apiRequest<{ role: NhomNguoiDung; permissions: ScreenId[] }>(
    `/roles/${encodeURIComponent(roleId)}/permissions`,
    {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    }
  );
}
