import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/errors.js';
import { spouseRelationIds } from '../utils/relations.js';

export function parseReportRange(from: unknown, to: unknown) {
  const fromYear = Number(from);
  const toYear = Number(to);
  const currentYear = new Date().getFullYear();
  if (!Number.isInteger(fromYear) || !Number.isInteger(toYear) || fromYear < 1800 || toYear > currentYear || fromYear > toYear || toYear - fromYear > 100) {
    throw new AppError('Khoảng năm báo cáo không hợp lệ.', 400, { code: 'INVALID_YEAR_RANGE' });
  }
  return { fromYear, toYear };
}

async function requireTree(treeId: string) {
  if (!await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId }, select: { maCayGiaPha: true } })) {
    throw new AppError('Không tìm thấy cây gia phả.', 404, { code: 'TREE_NOT_FOUND' });
  }
}

export async function getDemographicsReport(treeId: string, fromYear: number, toYear: number) {
  await requireTree(treeId);
  const [members, deaths, relations] = await Promise.all([
    prisma.thanhVien.findMany({ where: { maCayGiaPha: treeId }, select: { ngayGioSinh: true, ngayPhatSinh: true, maLoaiQuanHe: true } }),
    prisma.ketThuc.findMany({ where: { thanhVien: { maCayGiaPha: treeId } }, select: { ngayGioMat: true } }),
    prisma.loaiQuanHe.findMany(),
  ]);
  const spouseIds = spouseRelationIds(relations);
  const years = Array.from({ length: toYear - fromYear + 1 }, (_, i) => ({ maCayGiaPha: treeId, nam: fromYear + i, soLuongSinh: 0, soLuongKetHon: 0, soLuongMat: 0 }));
  const byYear = new Map(years.map(row => [row.nam, row]));
  for (const member of members) {
    const birth = byYear.get(Number(member.ngayGioSinh.slice(0, 4)));
    if (birth) birth.soLuongSinh++;
    if (member.maLoaiQuanHe && spouseIds.has(member.maLoaiQuanHe)) {
      const marriage = byYear.get(Number(member.ngayPhatSinh.slice(0, 4)));
      if (marriage) marriage.soLuongKetHon++;
    }
  }
  for (const death of deaths) {
    const row = byYear.get(Number(death.ngayGioMat.slice(0, 4)));
    if (row) row.soLuongMat++;
  }
  await prisma.$transaction(years.map(row => prisma.baoCaoTangGiam.upsert({
    where: { maCayGiaPha_nam: { maCayGiaPha: treeId, nam: row.nam } },
    create: row, update: { soLuongSinh: row.soLuongSinh, soLuongKetHon: row.soLuongKetHon, soLuongMat: row.soLuongMat },
  })));
  return years;
}

export async function getAchievementsReport(treeId: string, fromYear: number, toYear: number) {
  await requireTree(treeId);
  const [types, achievements] = await Promise.all([
    prisma.loaiThanhTich.findMany({ orderBy: { maLoaiThanhTich: 'asc' } }),
    prisma.ghiNhanThanhTich.findMany({ where: { thanhVien: { maCayGiaPha: treeId } }, select: { ngayPhatSinh: true, maLoaiThanhTich: true } }),
  ]);
  const counts = new Map<string, number>();
  for (const achievement of achievements) {
    const year = Number(achievement.ngayPhatSinh.slice(0, 4));
    if (year >= fromYear && year <= toYear) {
      const key = `${year}:${achievement.maLoaiThanhTich}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const rows = Array.from({ length: toYear - fromYear + 1 }, (_, i) => fromYear + i).flatMap(nam =>
    types.map(type => ({ maCayGiaPha: treeId, nam, maLoaiThanhTich: type.maLoaiThanhTich, tenLoaiThanhTich: type.tenLoaiThanhTich, soLuong: counts.get(`${nam}:${type.maLoaiThanhTich}`) ?? 0 }))
  );
  await prisma.$transaction([
    prisma.baoCaoThanhTich.deleteMany({ where: { maCayGiaPha: treeId, nam: { gte: fromYear, lte: toYear } } }),
    prisma.baoCaoThanhTich.createMany({ data: rows.filter(row => row.soLuong > 0).map(row => ({ maCayGiaPha: treeId, nam: row.nam, maLoaiThanhTich: row.maLoaiThanhTich, soLuong: row.soLuong })) }),
  ]);
  return rows;
}
