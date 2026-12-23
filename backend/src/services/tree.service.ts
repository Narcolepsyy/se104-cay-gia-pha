import { prisma } from '../db/prisma.js';
import type { TreeBody } from '../schemas/tree.schema.js';

export async function listTrees() {
  const [trees, maxDoi] = await Promise.all([
    prisma.cayGiaPha.findMany({
      orderBy: { maCayGiaPha: 'asc' },
      include: { _count: { select: { thanhVien: true } } },
    }),
    prisma.thanhVien.groupBy({ by: ['maCayGiaPha'], _max: { doi: true } }),
  ]);
  const doiMap = new Map(maxDoi.map((g) => [g.maCayGiaPha, g._max.doi ?? 0]));
  return trees.map(({ _count, ...tree }) => ({
    ...tree,
    soThanhVien: _count.thanhVien,
    soDoi: doiMap.get(tree.maCayGiaPha) ?? 0,
  }));
}

export async function createTree(body: TreeBody, nguoiTao: string) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.cayGiaPha.findMany({ select: { maCayGiaPha: true } });
    const maxNo = rows.reduce((mx, r) => Math.max(mx, Number(r.maCayGiaPha.replace(/\D/g, '')) || 0), 0);
    return tx.cayGiaPha.create({
      data: {
        ...body,
        maCayGiaPha: `CGP${String(maxNo + 1).padStart(2, '0')}`,
        nguoiTao,
        ngayTao: new Date().toISOString().slice(0, 10),
      },
    });
  });
}

export async function updateTree(maCayGiaPha: string, body: TreeBody) {
  return prisma.cayGiaPha.update({ where: { maCayGiaPha }, data: body });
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

export async function treeSummary(maCayGiaPha: string) {
  const [thanhVien, suKien, phieuThu, phieuChi, thanhTich, thu, chi] = await Promise.all([
    prisma.thanhVien.count({ where: { maCayGiaPha } }),
    prisma.suKien.count({ where: { maCayGiaPha } }),
    prisma.phieuThuQuy.count({ where: { maCayGiaPha } }),
    prisma.phieuChiQuy.count({ where: { maCayGiaPha } }),
    prisma.ghiNhanThanhTich.count({ where: { thanhVien: { maCayGiaPha } } }),
    prisma.phieuThuQuy.aggregate({ where: { maCayGiaPha }, _sum: { soTienThu: true } }),
    prisma.phieuChiQuy.aggregate({ where: { maCayGiaPha }, _sum: { soTienChi: true } }),
  ]);
  const tongThu = thu._sum.soTienThu ?? 0;
  const tongChi = chi._sum.soTienChi ?? 0;
  return {
    maCayGiaPha,
    soThanhVien: thanhVien,
    soSuKien: suKien,
    soPhieuThu: phieuThu,
    soPhieuChi: phieuChi,
    soThanhTich: thanhTich,
    tongThu,
    tongChi,
    tonQuy: tongThu - tongChi,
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
    phieuThuQuy, phieuChiQuy, baoCaoTangGiam, baoCaoThanhTich,
  };
}