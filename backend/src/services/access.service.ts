import type { AuthContext } from '../middleware/auth.middleware.js';
import { prisma } from '../db/prisma.js';

/** Chức năng chỉ dùng để nhập liệu, không cấp cho nhóm Khách. */
export const INPUT_FUNCTIONS = new Set([
  'tiep-nhan',
  'thanh-tich',
  'ket-thuc',
  'quy-dinh',
  'tai-khoan',
]);

/** Thứ tự menu theo quy trình nghiệp vụ, trùng với phím tắt Alt+1 đến Alt+0. */
const FUNCTION_ORDER = [
  'dashboard',
  'da-pha-he',
  'tiep-nhan',
  'thanh-tich',
  'ket-thuc',
  'su-kien',
  'quy-dong-ho',
  'tra-cuu',
  'xung-ho',
  'bao-cao',
  'quy-dinh',
  'tai-khoan',
];

export async function listFunctions() {
  const rows = await prisma.chucNang.findMany();
  const position = (code: string) => (FUNCTION_ORDER.indexOf(code) + 1 || FUNCTION_ORDER.length + 1);
  return rows.sort((a, b) => position(a.maChucNang) - position(b.maChucNang));
}

/**
 * QĐ11: Khách chỉ được xem. Các nhóm khác được ghi ở chức năng đã cấp; với chức năng gắn với một cây
 * thì còn phải có quyền sửa trên chính cây đó (requireTreeAccess).
 */
export function canWriteFunction(
  auth: Pick<AuthContext, 'maNhomQuyen' | 'permissions'>,
  maChucNang: string
): boolean {
  return auth.maNhomQuyen !== 'NQ_GUEST' && auth.permissions.includes(maChucNang);
}

/** BM10: quyền của người đang đăng nhập trên một cây. */
export type TreeRole = 'Chủ sở hữu' | 'Được biên tập' | 'Chỉ xem' | 'Công khai';

export interface TreeAccess {
  quyen: TreeRole;
  /** Người đang đăng nhập là ai trong cây này, nếu đã được gắn. */
  maThanhVien: string | null;
  /** Vào cây qua lời mời, nên tự rời được. */
  quaLoiMoi?: boolean;
}

export const canEditTree = (access?: TreeAccess) =>
  access?.quyen === 'Chủ sở hữu' || access?.quyen === 'Được biên tập';

/** Sổ quỹ dành cho người trong họ (đã gắn với một thành viên) và người được sửa cây. */
export const canViewFund = (access?: TreeAccess) =>
  canEditTree(access) || Boolean(access?.maThanhVien);

/** Người lạ xem cây công khai: không thấy quỹ, sự kiện, báo cáo và thông tin riêng của người còn sống. */
export const isPublicOnly = (access?: TreeAccess) => access?.quyen === 'Công khai';

/**
 * Ẩn thông tin riêng của người còn sống: với người lạ, và với người được mời chỉ xem mà không gắn
 * với ai trong cây. Người trong họ và người được sửa cây vẫn thấy đủ.
 */
export const hidesLivingDetails = (access?: TreeAccess) =>
  !canEditTree(access) && !access?.maThanhVien;

/**
 * Các cây của riêng tài khoản: cây mình tạo, cây đã nhận lời mời và cây có thành viên được quản trị
 * gắn với tài khoản. Không gồm cây công khai của người khác. Quản trị hệ thống không có ngoại lệ.
 */
export async function listTreeAccess(auth: AuthContext): Promise<Map<string, TreeAccess>> {
  const [owned, shares, linked] = await Promise.all([
    prisma.cayGiaPha.findMany({
      where: { nguoiTao: auth.tenDangNhap },
      select: { maCayGiaPha: true },
    }),
    prisma.chiaSeCay.findMany({
      where: { tenDangNhap: auth.tenDangNhap, trangThai: 'Đã đồng ý' },
    }),
    auth.maThanhVien
      ? prisma.thanhVien.findUnique({
          where: { maThanhVien: auth.maThanhVien },
          select: { maCayGiaPha: true },
        })
      : null,
  ]);

  const access = new Map<string, TreeAccess>();
  if (linked) {
    const readOnly = auth.maNhomQuyen === 'NQ_MEMBER' || auth.maNhomQuyen === 'NQ_GUEST';
    access.set(linked.maCayGiaPha, {
      quyen: readOnly ? 'Chỉ xem' : 'Được biên tập',
      maThanhVien: auth.maThanhVien,
    });
  }
  for (const share of shares) {
    const current = access.get(share.maCayGiaPha);
    access.set(share.maCayGiaPha, {
      quyen: share.quyen === 'Sửa' || canEditTree(current) ? 'Được biên tập' : 'Chỉ xem',
      maThanhVien: share.maThanhVien ?? current?.maThanhVien ?? null,
      quaLoiMoi: true,
    });
  }
  for (const { maCayGiaPha } of owned) {
    access.set(maCayGiaPha, {
      quyen: 'Chủ sở hữu',
      maThanhVien: access.get(maCayGiaPha)?.maThanhVien ?? null,
    });
  }
  return access;
}

/** Quyền trên một cây, tính cả cây công khai; undefined khi không được xem. */
export async function getTreeAccess(
  auth: AuthContext,
  tree: { maCayGiaPha: string; congKhai: boolean }
): Promise<TreeAccess | undefined> {
  const own = (await listTreeAccess(auth)).get(tree.maCayGiaPha);
  return own ?? (tree.congKhai ? { quyen: 'Công khai', maThanhVien: null } : undefined);
}

export function describeTreeAccess(auth: AuthContext, access: TreeAccess) {
  const guest = auth.maNhomQuyen === 'NQ_GUEST';
  return {
    quyen: access.quyen,
    thuocQuanLy: !guest && canEditTree(access),
    laChuSoHuu: !guest && access.quyen === 'Chủ sở hữu',
    xemQuy: canViewFund(access),
    anThongTin: hidesLivingDetails(access),
    toiLa: access.maThanhVien,
    roiDuoc: Boolean(access.quaLoiMoi),
  };
}

/** Bỏ địa chỉ, ngày sinh của người còn sống; dùng khi hidesLivingDetails. */
export function hidePrivateDetails<
  T extends { trangThai: string; ngayGioSinh: string; ngayPhatSinh: string; diaChi: string },
>(member: T): T {
  if (member.trangThai === 'Đã mất') return member;
  return { ...member, ngayGioSinh: '', ngayPhatSinh: '', diaChi: '' };
}
