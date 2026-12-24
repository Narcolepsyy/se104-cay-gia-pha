import { prisma } from '../db/prisma.js';
import type { AuthContext } from '../middleware/auth.middleware.js';
import type { TreeBody } from '../schemas/tree.schema.js';
import { getVietnamTodayIso } from '../utils/codeGen.js';
import { AppError } from '../utils/errors.js';
import { disbursementToJson, receiptToJson, toMoney } from '../utils/money.js';
import { isTreeOwner, listManagedTreeIds, ROOT_ADMIN } from './access.service.js';

export const MAX_TREES_PARAM = 'SoCayGiaPhaToiDa';
export const DEFAULT_MAX_TREES = 20;

/** BM10: quyền của người đang đăng nhập trên từng cây. */
export type TreeRole = 'Chủ sở hữu' | 'Quản trị hệ thống' | 'Được biên tập' | 'Chỉ xem';

export async function listTrees(auth: AuthContext) {
  const [trees, maxDoi, managed] = await Promise.all([
    prisma.cayGiaPha.findMany({
      orderBy: { maCayGiaPha: 'asc' },
      include: { _count: { select: { thanhVien: true } } },
    }),
    prisma.thanhVien.groupBy({ by: ['maCayGiaPha'], _max: { doi: true } }),
    listManagedTreeIds(auth),
  ]);
  const doiMap = new Map(maxDoi.map((g) => [g.maCayGiaPha, g._max.doi ?? 0]));
  const readOnly = auth.maNhomQuyen === 'NQ_MEMBER' || auth.maNhomQuyen === 'NQ_GUEST';
  const roleOf = (tree: { maCayGiaPha: string; nguoiTao: string }): TreeRole => {
    if (tree.nguoiTao === auth.tenDangNhap) return 'Chủ sở hữu';
    if (auth.tenDangNhap === ROOT_ADMIN) return 'Quản trị hệ thống';
    return managed.has(tree.maCayGiaPha) && !readOnly ? 'Được biên tập' : 'Chỉ xem';
  };
  return trees.map(({ _count, ...tree }) => ({
    ...tree,
    soThanhVien: _count.thanhVien,
    soDoi: doiMap.get(tree.maCayGiaPha) ?? 0,
    quyen: roleOf(tree),
    duocQuanLy: isTreeOwner(auth, tree) && !readOnly,
  }));
}

const foldName = (value: string) =>
  value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

function assertUniqueName(rows: { tenCayGiaPha: string }[], name: string) {
  if (rows.some((row) => foldName(row.tenCayGiaPha) === foldName(name))) {
    throw new AppError(`Tên cây gia phả "${name}" đã tồn tại.`, 409, { code: 'TREE_NAME_EXISTS' });
  }
}

export async function createTree(body: TreeBody, nguoiTao: string) {
  return prisma.$transaction(async (tx) => {
    const [rows, limitRow] = await Promise.all([
      tx.cayGiaPha.findMany({ select: { maCayGiaPha: true, tenCayGiaPha: true, nguoiTao: true } }),
      tx.thamSo.findUnique({ where: { tenThamSo: MAX_TREES_PARAM } }),
    ]);
    assertUniqueName(rows, body.tenCayGiaPha);
    const limit = limitRow?.giaTri ?? DEFAULT_MAX_TREES;
    if (rows.filter((row) => row.nguoiTao === nguoiTao).length >= limit) {
      throw new AppError(`Mỗi tài khoản chỉ được tạo tối đa ${limit} cây gia phả (QĐ10).`, 409, {
        code: 'TREE_LIMIT_REACHED',
        limit,
      });
    }
    const maxNo = rows.reduce((mx, r) => Math.max(mx, Number(r.maCayGiaPha.replace(/\D/g, '')) || 0), 0);
    return tx.cayGiaPha.create({
      data: {
        ...body,
        maCayGiaPha: `CGP${String(maxNo + 1).padStart(2, '0')}`,
        nguoiTao,
        ngayTao: getVietnamTodayIso(),
      },
    });
  });
}

export async function updateTree(maCayGiaPha: string, body: TreeBody) {
  return prisma.$transaction(async (tx) => {
    const others = await tx.cayGiaPha.findMany({
      where: { maCayGiaPha: { not: maCayGiaPha } },
      select: { tenCayGiaPha: true },
    });
    assertUniqueName(others, body.tenCayGiaPha);
    return tx.cayGiaPha.update({ where: { maCayGiaPha }, data: body });
  });
}

export function deleteTreeCascade(maCayGiaPha: string) {
  return prisma.$transaction([
    prisma.suKien.deleteMany({ where: { maCayGiaPha } }),
    prisma.phieuChiQuy.deleteMany({ where: { maCayGiaPha } }),
    prisma.phieuThuQuy.deleteMany({ where: { maCayGiaPha } }),
    prisma.baoCaoThanhTich.deleteMany({ where: { maCayGiaPha } }),
    prisma.baoCaoTangGiam.deleteMany({ where: { maCayGiaPha } }),
    prisma.thanhVien.deleteMany({ where: { maCayGiaPha } }), // kéo theo thành tích, kết thúc
    prisma.cayGiaPha.delete({ where: { maCayGiaPha } }),
  ]);
}

/** Số liệu quỹ chỉ trả cho người được xem quỹ của cây này. */
export async function treeSummary(maCayGiaPha: string, includeFund: boolean) {
  const [thanhVien, suKien, phieuThu, phieuChi, thanhTich, thu, chi] = await Promise.all([
    prisma.thanhVien.count({ where: { maCayGiaPha } }),
    prisma.suKien.count({ where: { maCayGiaPha } }),
    prisma.phieuThuQuy.count({ where: { maCayGiaPha } }),
    prisma.phieuChiQuy.count({ where: { maCayGiaPha } }),
    prisma.ghiNhanThanhTich.count({ where: { thanhVien: { maCayGiaPha } } }),
    prisma.phieuThuQuy.aggregate({ where: { maCayGiaPha }, _sum: { soTienThu: true } }),
    prisma.phieuChiQuy.aggregate({ where: { maCayGiaPha }, _sum: { soTienChi: true } }),
  ]);
  const tongThu = toMoney(thu._sum.soTienThu);
  const tongChi = toMoney(chi._sum.soTienChi);
  return {
    maCayGiaPha,
    soThanhVien: thanhVien,
    soSuKien: suKien,
    soThanhTich: thanhTich,
    ...(includeFund
      ? {
          soPhieuThu: phieuThu,
          soPhieuChi: phieuChi,
          tongThu,
          tongChi,
          tonQuy: tongThu - tongChi,
        }
      : {}),
  };
}

export async function exportTree(maCayGiaPha: string) {
  const [cayGiaPha, thanhVien, ghiNhanThanhTich, ketThuc, suKien, phieuThuQuy, phieuChiQuy, baoCaoTangGiam, baoCaoThanhTich] =
    await Promise.all([
      prisma.cayGiaPha.findUniqueOrThrow({ where: { maCayGiaPha } }),
      prisma.thanhVien.findMany({ where: { maCayGiaPha }, orderBy: { maThanhVien: 'asc' } }),
      prisma.ghiNhanThanhTich.findMany({ where: { thanhVien: { maCayGiaPha } } }),
      prisma.ketThuc.findMany({ where: { thanhVien: { maCayGiaPha } } }),
      prisma.suKien.findMany({ where: { maCayGiaPha } }),
      prisma.phieuThuQuy.findMany({ where: { maCayGiaPha } }),
      prisma.phieuChiQuy.findMany({ where: { maCayGiaPha } }),
      prisma.baoCaoTangGiam.findMany({ where: { maCayGiaPha } }),
      prisma.baoCaoThanhTich.findMany({ where: { maCayGiaPha } }),
    ]);
  return {
    schemaVersion: 'giaphaviet-tree-v1',
    exportedAt: new Date().toISOString(),
    cayGiaPha, thanhVien, ghiNhanThanhTich, ketThuc, suKien,
    phieuThuQuy: phieuThuQuy.map(receiptToJson), phieuChiQuy: phieuChiQuy.map(disbursementToJson), baoCaoTangGiam, baoCaoThanhTich,
  };
}