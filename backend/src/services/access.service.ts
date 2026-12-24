import type { AuthContext } from '../middleware/auth.middleware.js';
import { prisma } from '../db/prisma.js';

export const ROOT_ADMIN = 'admin';

/** Chức năng chỉ dùng để nhập liệu: được cấp trong ma trận phân quyền là được ghi. */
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
 * QĐ11: Khách chỉ được xem. Thành viên được ghi ở chức năng nhập liệu đã cấp riêng; ở các màn hình
 * vừa xem vừa nhập (sự kiện, đa phả hệ, quỹ) thì quyền được cấp chỉ là quyền xem.
 */
export function canWriteFunction(
  auth: Pick<AuthContext, 'maNhomQuyen' | 'permissions'>,
  maChucNang: string
): boolean {
  if (!auth.permissions.includes(maChucNang)) return false;
  if (auth.maNhomQuyen === 'NQ_GUEST') return false;
  if (auth.maNhomQuyen === 'NQ_MEMBER') return INPUT_FUNCTIONS.has(maChucNang);
  return true;
}

export function isTreeOwner(auth: AuthContext, tree: { nguoiTao: string }): boolean {
  return auth.tenDangNhap === ROOT_ADMIN || tree.nguoiTao === auth.tenDangNhap;
}

/** Cây tài khoản được quản lý: cây mình tạo, cây có thành viên liên kết của mình, hoặc mọi cây với quản trị gốc. */
export async function listManagedTreeIds(auth: AuthContext): Promise<Set<string>> {
  const [trees, linked] = await Promise.all([
    prisma.cayGiaPha.findMany({ select: { maCayGiaPha: true, nguoiTao: true } }),
    auth.maThanhVien
      ? prisma.thanhVien.findUnique({
          where: { maThanhVien: auth.maThanhVien },
          select: { maCayGiaPha: true },
        })
      : null,
  ]);
  return new Set(
    trees
      .filter((tree) => isTreeOwner(auth, tree) || tree.maCayGiaPha === linked?.maCayGiaPha)
      .map((tree) => tree.maCayGiaPha)
  );
}

/** BM10: quyền của người đang đăng nhập trên từng cây. */
export type TreeRole = 'Chủ sở hữu' | 'Quản trị hệ thống' | 'Được biên tập' | 'Chỉ xem';

export function describeTreeAccess(
  auth: AuthContext,
  managedTreeIds: Set<string>,
  tree: { maCayGiaPha: string; nguoiTao: string }
): { quyen: TreeRole; thuocQuanLy: boolean; laChuSoHuu: boolean } {
  const editor = auth.maNhomQuyen !== 'NQ_MEMBER' && auth.maNhomQuyen !== 'NQ_GUEST';
  const managed = managedTreeIds.has(tree.maCayGiaPha);
  let quyen: TreeRole = managed && editor ? 'Được biên tập' : 'Chỉ xem';
  if (auth.tenDangNhap === ROOT_ADMIN) quyen = 'Quản trị hệ thống';
  if (tree.nguoiTao === auth.tenDangNhap) quyen = 'Chủ sở hữu';
  return { quyen, thuocQuanLy: managed, laChuSoHuu: editor && isTreeOwner(auth, tree) };
}
