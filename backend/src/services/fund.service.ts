import { randomUUID } from 'node:crypto';
import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/errors.js';

export type FundPayload = { memberId: string; reasonId: string; date: string; amount: number; note?: string };

async function requireTree(treeId: string) {
  if (!await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId }, select: { maCayGiaPha: true } })) throw new AppError('Không tìm thấy cây gia phả.', 404);
}

async function validate(treeId: string, actorMemberId: string, input: FundPayload, kind: 'Thu' | 'Chi') {
  await requireTree(treeId);
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new AppError('Số tiền phải là số nguyên lớn hơn 0.', 400);
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? new Date(`${input.date}T00:00:00Z`) : new Date(NaN);
  const vietnamToday = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== input.date || input.date > vietnamToday) throw new AppError('Ngày lập phiếu không hợp lệ.', 400);
  const [member, actor, reason] = await Promise.all([
    prisma.thanhVien.findFirst({ where: { maThanhVien: input.memberId, maCayGiaPha: treeId } }),
    prisma.thanhVien.findUnique({ where: { maThanhVien: actorMemberId } }),
    prisma.loaiThuChi.findUnique({ where: { maLoaiThuChi: input.reasonId } }),
  ]);
  if (!member || !actor || !reason || reason.phanLoai !== kind) throw new AppError('Thành viên, thủ quỹ hoặc loại thu chi không hợp lệ cho cây này.', 400);
}

export async function listReceipts(treeId: string) {
  await requireTree(treeId);
  return prisma.phieuThuQuy.findMany({ where: { maCayGiaPha: treeId }, orderBy: { ngayThu: 'desc' } });
}
export async function listDisbursements(treeId: string) {
  await requireTree(treeId);
  return prisma.phieuChiQuy.findMany({ where: { maCayGiaPha: treeId }, orderBy: { ngayChi: 'desc' } });
}
export async function getFundSummary(treeId: string) {
  await requireTree(treeId);
  const [receipts, disbursements] = await Promise.all([
    prisma.phieuThuQuy.findMany({ where: { maCayGiaPha: treeId }, select: { soTienThu: true, maLoaiThuChi: true, loaiThuChi: { select: { tenLoaiThuChi: true } } } }),
    prisma.phieuChiQuy.findMany({ where: { maCayGiaPha: treeId }, select: { soTienChi: true, maLoaiThuChi: true, loaiThuChi: { select: { tenLoaiThuChi: true } } } }),
  ]);
  const totalIn = receipts.reduce((n, r) => n + r.soTienThu, 0);
  const totalOut = disbursements.reduce((n, r) => n + r.soTienChi, 0);
  const byType = new Map<string, { maLoaiThuChi: string; tenLoaiThuChi: string; totalIn: number; totalOut: number }>();
  for (const row of receipts) {
    const item = byType.get(row.maLoaiThuChi) ?? { maLoaiThuChi: row.maLoaiThuChi, tenLoaiThuChi: row.loaiThuChi.tenLoaiThuChi, totalIn: 0, totalOut: 0 };
    item.totalIn += row.soTienThu;
    byType.set(row.maLoaiThuChi, item);
  }
  for (const row of disbursements) {
    const item = byType.get(row.maLoaiThuChi) ?? { maLoaiThuChi: row.maLoaiThuChi, tenLoaiThuChi: row.loaiThuChi.tenLoaiThuChi, totalIn: 0, totalOut: 0 };
    item.totalOut += row.soTienChi;
    byType.set(row.maLoaiThuChi, item);
  }
  return { totalIn, totalOut, balance: totalIn - totalOut, byType: [...byType.values()] };
}
export async function createReceipt(treeId: string, actorMemberId: string, input: FundPayload) {
  await validate(treeId, actorMemberId, input, 'Thu');
  return prisma.phieuThuQuy.create({ data: { maPhieuThu: `PT-${randomUUID()}`, maCayGiaPha: treeId, maThanhVienDong: input.memberId, maLoaiThuChi: input.reasonId, ngayThu: input.date, soTienThu: input.amount, maThuQuy: actorMemberId, ghiChu: input.note?.trim() ?? '' } });
}
export async function createDisbursement(treeId: string, actorMemberId: string, input: FundPayload) {
  await validate(treeId, actorMemberId, input, 'Chi');
  return prisma.$transaction(async tx => {
    const [receipts, disbursements] = await Promise.all([
      tx.phieuThuQuy.aggregate({ where: { maCayGiaPha: treeId }, _sum: { soTienThu: true } }),
      tx.phieuChiQuy.aggregate({ where: { maCayGiaPha: treeId }, _sum: { soTienChi: true } }),
    ]);
    const balance = (receipts._sum.soTienThu ?? 0) - (disbursements._sum.soTienChi ?? 0);
    if (input.amount > balance) throw new AppError(`Số tiền chi vượt tồn quỹ hiện tại (${balance} VND).`, 409, { code: 'INSUFFICIENT_FUNDS', balance });
    return tx.phieuChiQuy.create({ data: { maPhieuChi: `PC-${randomUUID()}`, maCayGiaPha: treeId, maThanhVienNhan: input.memberId, maLoaiThuChi: input.reasonId, ngayChi: input.date, soTienChi: input.amount, maThuQuy: actorMemberId, ghiChu: input.note?.trim() ?? '' } });
  });
}
export async function deleteReceipt(treeId: string, id: string) {
  await requireTree(treeId);
  const item = await prisma.phieuThuQuy.findFirst({ where: { maPhieuThu: id, maCayGiaPha: treeId } });
  if (!item) throw new AppError('Không tìm thấy phiếu thu.', 404);
  return prisma.$transaction(async tx => {
    const [receipts, disbursements] = await Promise.all([
      tx.phieuThuQuy.aggregate({ where: { maCayGiaPha: treeId }, _sum: { soTienThu: true } }),
      tx.phieuChiQuy.aggregate({ where: { maCayGiaPha: treeId }, _sum: { soTienChi: true } }),
    ]);
    if ((receipts._sum.soTienThu ?? 0) - item.soTienThu < (disbursements._sum.soTienChi ?? 0)) throw new AppError('Không thể xóa phiếu thu vì sẽ làm tồn quỹ âm.', 409);
    return tx.phieuThuQuy.delete({ where: { maPhieuThu: id } });
  });
}
export async function deleteDisbursement(treeId: string, id: string) {
  await requireTree(treeId);
  const item = await prisma.phieuChiQuy.findFirst({ where: { maPhieuChi: id, maCayGiaPha: treeId } });
  if (!item) throw new AppError('Không tìm thấy phiếu chi.', 404);
  return prisma.phieuChiQuy.delete({ where: { maPhieuChi: id } });
}
