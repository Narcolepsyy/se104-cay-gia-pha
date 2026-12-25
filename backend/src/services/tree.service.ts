import { prisma } from '../db/prisma.js';
import type { AuthContext } from '../middleware/auth.middleware.js';
import type { TreeBody } from '../schemas/tree.schema.js';
import { getVietnamTodayIso } from '../utils/codeGen.js';
import { AppError, fieldError } from '../utils/errors.js';
import { writeLock } from '../utils/lock.js';
import { disbursementToJson, receiptToJson, toMoney } from '../utils/money.js';
import { describeTreeAccess, listTreeAccess } from './access.service.js';
import { getParam } from './params.service.js';

/** Các cây của riêng tài khoản; cây công khai của người khác tìm ở searchPublicTrees. */
export async function listTrees(auth: AuthContext) {
  const access = await listTreeAccess(auth);
  const visible = { maCayGiaPha: { in: [...access.keys()] } };
  const [trees, maxDoi] = await Promise.all([
    prisma.cayGiaPha.findMany({
      where: visible,
      orderBy: { maCayGiaPha: 'asc' },
      include: { _count: { select: { thanhVien: true } } },
    }),
    prisma.thanhVien.groupBy({ by: ['maCayGiaPha'], where: visible, _max: { doi: true } }),
  ]);
  const doiMap = new Map(maxDoi.map((g) => [g.maCayGiaPha, g._max.doi ?? 0]));
  return trees.map(({ _count, ...tree }) => ({
    ...tree,
    soThanhVien: _count.thanhVien,
    soDoi: doiMap.get(tree.maCayGiaPha) ?? 0,
    ...describeTreeAccess(auth, access.get(tree.maCayGiaPha)!),
  }));
}

const foldName = (value: string) =>
  value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

/** Chỉ so với các cây của cùng một chủ: hai người lạ đều có thể lập "Họ Nguyễn". */
function assertUniqueName(rows: { tenCayGiaPha: string }[], name: string) {
  if (rows.some((row) => foldName(row.tenCayGiaPha) === foldName(name))) {
    throw fieldError('tenCayGiaPha', `Bạn đã có cây gia phả tên "${name}".`, 'TREE_NAME_EXISTS', 409);
  }
}

export function createTree(body: TreeBody, nguoiTao: string) {
  return writeLock(() => prisma.$transaction(async (tx) => {
    const [rows, limit] = await Promise.all([
      tx.cayGiaPha.findMany({ select: { maCayGiaPha: true, tenCayGiaPha: true, nguoiTao: true } }),
      getParam(tx, 'SoCayGiaPhaToiDa'),
    ]);
    const own = rows.filter((row) => row.nguoiTao === nguoiTao);
    assertUniqueName(own, body.tenCayGiaPha);
    if (own.length >= limit) {
      throw new AppError(`Mỗi tài khoản chỉ được tạo tối đa ${limit} cây gia phả.`, 409, {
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
  }));
}

export async function updateTree(maCayGiaPha: string, body: TreeBody) {
  return prisma.$transaction(async (tx) => {
    const { nguoiTao } = await tx.cayGiaPha.findUniqueOrThrow({ where: { maCayGiaPha } });
    const others = await tx.cayGiaPha.findMany({
      where: { nguoiTao, maCayGiaPha: { not: maCayGiaPha } },
      select: { tenCayGiaPha: true },
    });
    assertUniqueName(others, body.tenCayGiaPha);
    return tx.cayGiaPha.update({ where: { maCayGiaPha }, data: body });
  });
}

/** Cây còn dữ liệu nghiệp vụ thì không xóa được; người dùng phải xóa từng phần trước. */
export function deleteTree(maCayGiaPha: string) {
  return writeLock(async () => {
    if ((await prisma.cayGiaPha.count()) <= 1) {
      throw new AppError('Không thể xóa cây gia phả duy nhất của hệ thống.', 409);
    }
    const { soThanhVien, soSuKien, soPhieu } = await countTreeRecords(maCayGiaPha);
    if (soThanhVien + soSuKien + soPhieu > 0) {
      throw new AppError(
        `Không thể xóa cây còn dữ liệu: ${soThanhVien} thành viên, ${soSuKien} sự kiện, ${soPhieu} phiếu thu chi.`,
        409,
        { code: 'TREE_NOT_EMPTY', soThanhVien, soSuKien, soPhieu }
      );
    }
    await prisma.cayGiaPha.delete({ where: { maCayGiaPha } });
  });
}

async function countTreeRecords(maCayGiaPha: string) {
  const where = { maCayGiaPha };
  const [soThanhVien, soSuKien, soPhieuThu, soPhieuChi] = await Promise.all([
    prisma.thanhVien.count({ where }),
    prisma.suKien.count({ where }),
    prisma.phieuThuQuy.count({ where }),
    prisma.phieuChiQuy.count({ where }),
  ]);
  return { soThanhVien, soSuKien, soPhieuThu, soPhieuChi, soPhieu: soPhieuThu + soPhieuChi };
}

/** Số liệu quỹ chỉ trả cho người được xem quỹ của cây này. */
export async function treeSummary(maCayGiaPha: string, includeFund: boolean) {
  const [counts, thanhTich, thu, chi] = await Promise.all([
    countTreeRecords(maCayGiaPha),
    prisma.ghiNhanThanhTich.count({ where: { thanhVien: { maCayGiaPha } } }),
    prisma.phieuThuQuy.aggregate({ where: { maCayGiaPha }, _sum: { soTienThu: true } }),
    prisma.phieuChiQuy.aggregate({ where: { maCayGiaPha }, _sum: { soTienChi: true } }),
  ]);
  const tongThu = toMoney(thu._sum.soTienThu);
  const tongChi = toMoney(chi._sum.soTienChi);
  return {
    maCayGiaPha,
    soThanhVien: counts.soThanhVien,
    soSuKien: counts.soSuKien,
    soThanhTich: thanhTich,
    ...(includeFund
      ? {
          soPhieuThu: counts.soPhieuThu,
          soPhieuChi: counts.soPhieuChi,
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