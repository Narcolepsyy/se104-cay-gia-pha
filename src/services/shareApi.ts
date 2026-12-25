import type { CayGiaPha, ChiaSeCay, LoaiCayType, QuyenChiaSe } from '../types/models';
import { requestJson } from './memberApi';

export interface PublicTree {
  maCayGiaPha: string;
  tenCayGiaPha: string;
  loaiCay: LoaiCayType;
  tenChuCay: string;
  soThanhVien: number;
}

const treePath = (treeId: string) => `/trees/${encodeURIComponent(treeId)}`;
const sharePath = (treeId: string, username: string) =>
  `${treePath(treeId)}/shares/${encodeURIComponent(username)}`;
const invitationPath = (treeId: string) => `/invitations/${encodeURIComponent(treeId)}`;

export const searchPublicTreesApi = (q: string) =>
  requestJson<PublicTree[]>(`/trees/public?q=${encodeURIComponent(q)}`);

export const listSharesApi = (treeId: string) =>
  requestJson<ChiaSeCay[]>(`${treePath(treeId)}/shares`);

export const inviteApi = (
  treeId: string,
  input: { tenDangNhap: string; quyen: QuyenChiaSe; maThanhVien: string | null }
) =>
  requestJson<{ tenDangNhap: string }>(`${treePath(treeId)}/shares`, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updateShareApi = (
  treeId: string,
  username: string,
  input: { quyen?: QuyenChiaSe; maThanhVien?: string | null }
) => requestJson(sharePath(treeId, username), { method: 'PUT', body: JSON.stringify(input) });

export const removeShareApi = (treeId: string, username: string) =>
  requestJson(sharePath(treeId, username), { method: 'DELETE' });

/** Chủ cây chọn mình là ai trong cây. */
export const setMyMemberApi = (treeId: string, maThanhVien: string | null) =>
  requestJson(`${treePath(treeId)}/me`, { method: 'PUT', body: JSON.stringify({ maThanhVien }) });

export const acceptInvitationApi = (treeId: string) =>
  requestJson<Pick<CayGiaPha, 'maCayGiaPha' | 'tenCayGiaPha'>>(
    `${invitationPath(treeId)}/accept`,
    { method: 'POST' }
  );

/** Từ chối lời mời, hoặc rời cây đã nhận. */
export const dropInvitationApi = (treeId: string) =>
  requestJson(invitationPath(treeId), { method: 'DELETE' });
