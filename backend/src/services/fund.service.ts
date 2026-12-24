import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/errors.js';
import { withLock } from '../utils/lock.js';
import {
  disbursementToJson,
  formatVnd,
  MAX_VOUCHER_AMOUNT,
  receiptToJson,
  toMoney,
} from '../utils/money.js';

export type FundPayload = {
  memberId: string;
  reasonId: string;
  date: string;
  amount: number;
  note?: string;
  achievementTypeId?: string | null;
};

type Db = Prisma.TransactionClient;

const REWARD_REASON = 'LTC04';
const CONDOLENCE_REASON = 'LTC05';

function isRewardReason(reason: { maLoaiThuChi: string; tenLoaiThuChi: string }): boolean {
  return (
    reason.maLoaiThuChi === REWARD_REASON ||
    reason.tenLoaiThuChi.toLocaleLowerCase('vi').includes('khen thưởng')
  );
}

function isCondolenceReason(reason: { maLoaiThuChi: string; tenLoaiThuChi: string }): boolean {
  return (
    reason.maLoaiThuChi === CONDOLENCE_REASON ||
    reason.tenLoaiThuChi.toLocaleLowerCase('vi').includes('phúng viếng')
  );
}

async function requireTree(treeId: string) {
  if (!await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId }, select: { maCayGiaPha: true } })) throw new AppError('Không tìm thấy cây gia phả.', 404);
}

async function validate(treeId: string, actorMemberId: string, input: FundPayload, kind: 'Thu' | 'Chi') {
  await requireTree(treeId);
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new AppError('Số tiền phải là số nguyên lớn hơn 0.', 400);
  if (input.amount > MAX_VOUCHER_AMOUNT) throw new AppError(`Số tiền mỗi phiếu tối đa ${formatVnd(MAX_VOUCHER_AMOUNT)}.`, 400);
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? new Date(`${input.date}T00:00:00Z`) : new Date(NaN);
  const vietnamToday = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== input.date || input.date > vietnamToday) throw new AppError('Ngày lập phiếu không hợp lệ.', 400);
  const [member, actor, reason] = await Promise.all([
    prisma.thanhVien.findFirst({ where: { maThanhVien: input.memberId, maCayGiaPha: treeId } }),
    prisma.thanhVien.findUnique({ where: { maThanhVien: actorMemberId } }),
    prisma.loaiThuChi.findUnique({ where: { maLoaiThuChi: input.reasonId } }),
  ]);
  if (!member || !actor || !reason || reason.phanLoai !== kind) throw new AppError('Thành viên, thủ quỹ hoặc loại thu chi không hợp lệ cho cây này.', 400);
  return reason;
}

async function getBalance(db: Db, treeId: string): Promise<number> {
  const [receipts, disbursements] = await Promise.all([
    db.phieuThuQuy.aggregate({ where: { maCayGiaPha: treeId }, _sum: { soTienThu: true } }),
    db.phieuChiQuy.aggregate({ where: { maCayGiaPha: treeId }, _sum: { soTienChi: true } }),
  ]);
  return toMoney(receipts._sum.soTienThu) - toMoney(disbursements._sum.soTienChi);
}

/** QĐ8: chi khen thưởng theo định mức của loại thành tích, chi phúng viếng theo tham số hệ thống. */
async function applyQuota(
  input: FundPayload,
  reason: { maLoaiThuChi: string; tenLoaiThuChi: string }
): Promise<string> {
  const note = input.note?.trim() ?? '';
  if (isRewardReason(reason)) {
    if (!input.achievementTypeId) {
      throw new AppError('Vui lòng chọn loại thành tích được khen thưởng.', 400, {
        code: 'ACHIEVEMENT_TYPE_REQUIRED',
      });
    }
    const [type, achieved] = await Promise.all([
      prisma.loaiThanhTich.findUnique({ where: { maLoaiThanhTich: input.achievementTypeId } }),
      prisma.ghiNhanThanhTich.count({
        where: { maThanhVien: input.memberId, maLoaiThanhTich: input.achievementTypeId },
      }),
    ]);
    if (!type) throw new AppError('Loại thành tích không hợp lệ.', 400);
    if (achieved === 0) {
      throw new AppError(
        `Người nhận chưa có thành tích "${type.tenLoaiThanhTich}" được ghi nhận.`,
        400,
        { code: 'ACHIEVEMENT_NOT_RECORDED' }
      );
    }
    if (input.amount > type.dinhMucKhenThuong) {
      throw new AppError(
        `Định mức chi khen thưởng không đúng quy định QĐ8: tối đa ${formatVnd(type.dinhMucKhenThuong)} cho "${type.tenLoaiThanhTich}".`,
        400,
        { code: 'QUOTA_EXCEEDED', quota: type.dinhMucKhenThuong }
      );
    }
    return [`Khen thưởng: ${type.tenLoaiThanhTich}`, note].filter(Boolean).join('. ');
  }
  if (isCondolenceReason(reason)) {
    const quota = await prisma.thamSo.findUnique({ where: { tenThamSo: 'DinhMucPhungVieng' } });
    if (quota && input.amount > quota.giaTri) {
      throw new AppError(
        `Mức chi phúng viếng vượt định mức QĐ8: tối đa ${formatVnd(quota.giaTri)}.`,
        400,
        { code: 'QUOTA_EXCEEDED', quota: quota.giaTri }
      );
    }
  }
  return note;
}

export async function listReceipts(treeId: string) {
  await requireTree(treeId);
  return (await prisma.phieuThuQuy.findMany({ where: { maCayGiaPha: treeId }, orderBy: { ngayThu: 'desc' } })).map(receiptToJson);
}
export async function listDisbursements(treeId: string) {
  await requireTree(treeId);
  return (await prisma.phieuChiQuy.findMany({ where: { maCayGiaPha: treeId }, orderBy: { ngayChi: 'desc' } })).map(disbursementToJson);
}
export async function getFundSummary(treeId: string) {
  await requireTree(treeId);
  const [receipts, disbursements] = await Promise.all([
    prisma.phieuThuQuy.findMany({ where: { maCayGiaPha: treeId }, select: { soTienThu: true, maLoaiThuChi: true, loaiThuChi: { select: { tenLoaiThuChi: true } } } }),
    prisma.phieuChiQuy.findMany({ where: { maCayGiaPha: treeId }, select: { soTienChi: true, maLoaiThuChi: true, loaiThuChi: { select: { tenLoaiThuChi: true } } } }),
  ]);
  const totalIn = receipts.reduce((n, r) => n + toMoney(r.soTienThu), 0);
  const totalOut = disbursements.reduce((n, r) => n + toMoney(r.soTienChi), 0);
  const byType = new Map<string, { maLoaiThuChi: string; tenLoaiThuChi: string; totalIn: number; totalOut: number }>();
  for (const row of receipts) {
    const item = byType.get(row.maLoaiThuChi) ?? { maLoaiThuChi: row.maLoaiThuChi, tenLoaiThuChi: row.loaiThuChi.tenLoaiThuChi, totalIn: 0, totalOut: 0 };
    item.totalIn += toMoney(row.soTienThu);
    byType.set(row.maLoaiThuChi, item);
  }
  for (const row of disbursements) {
    const item = byType.get(row.maLoaiThuChi) ?? { maLoaiThuChi: row.maLoaiThuChi, tenLoaiThuChi: row.loaiThuChi.tenLoaiThuChi, totalIn: 0, totalOut: 0 };
    item.totalOut += toMoney(row.soTienChi);
    byType.set(row.maLoaiThuChi, item);
  }
  return { totalIn, totalOut, balance: totalIn - totalOut, byType: [...byType.values()] };
}
/** Mọi thao tác ghi quỹ xếp hàng: số dư được đọc và phiếu được ghi trong cùng một lượt. */
const fundWrite = <T>(task: () => Promise<T>) => withLock('fund', task);

export async function createReceipt(treeId: string, actorMemberId: string, input: FundPayload) {
  return fundWrite(async () => {
    await validate(treeId, actorMemberId, input, 'Thu');
    const created = await prisma.phieuThuQuy.create({
      data: {
        maPhieuThu: `PT-${randomUUID()}`,
        maCayGiaPha: treeId,
        maThanhVienDong: input.memberId,
        maLoaiThuChi: input.reasonId,
        ngayThu: input.date,
        soTienThu: input.amount,
        maThuQuy: actorMemberId,
        ghiChu: input.note?.trim() ?? '',
      },
    });
    return receiptToJson(created);
  });
}

export async function createDisbursement(treeId: string, actorMemberId: string, input: FundPayload) {
  return fundWrite(async () => {
    const reason = await validate(treeId, actorMemberId, input, 'Chi');
    const note = await applyQuota(input, reason);
    const created = await prisma.$transaction(async (tx) => {
      const balance = await getBalance(tx, treeId);
      if (input.amount > balance) {
        throw new AppError(`Số tiền chi vượt tồn quỹ hiện tại (${formatVnd(balance)}).`, 409, {
          code: 'INSUFFICIENT_FUNDS',
          balance,
        });
      }
      return tx.phieuChiQuy.create({
        data: {
          maPhieuChi: `PC-${randomUUID()}`,
          maCayGiaPha: treeId,
          maThanhVienNhan: input.memberId,
          maLoaiThuChi: input.reasonId,
          ngayChi: input.date,
          soTienChi: input.amount,
          maThuQuy: actorMemberId,
          ghiChu: note,
        },
      });
    });
    return disbursementToJson(created);
  });
}

export async function deleteReceipt(treeId: string, id: string) {
  await requireTree(treeId);
  return fundWrite(async () => {
    const deleted = await prisma.$transaction(async (tx) => {
      const item = await tx.phieuThuQuy.findFirst({
        where: { maPhieuThu: id, maCayGiaPha: treeId },
      });
      if (!item) throw new AppError('Không tìm thấy phiếu thu.', 404);
      if ((await getBalance(tx, treeId)) < toMoney(item.soTienThu)) {
        throw new AppError('Không thể xóa phiếu thu vì sẽ làm tồn quỹ âm.', 409);
      }
      return tx.phieuThuQuy.delete({ where: { maPhieuThu: id } });
    });
    return receiptToJson(deleted);
  });
}

export async function deleteDisbursement(treeId: string, id: string) {
  await requireTree(treeId);
  return fundWrite(async () => {
    const item = await prisma.phieuChiQuy.findFirst({
      where: { maPhieuChi: id, maCayGiaPha: treeId },
    });
    if (!item) throw new AppError('Không tìm thấy phiếu chi.', 404);
    return disbursementToJson(await prisma.phieuChiQuy.delete({ where: { maPhieuChi: id } }));
  });
}
