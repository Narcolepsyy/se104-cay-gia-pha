import type { LoaiThuChi, PhieuChiQuy, Prisma, ThanhVien } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { getVietnamTodayIso, nextCode } from '../utils/codeGen.js';
import { formatDateVn } from '../utils/dates.js';
import { AppError, fieldError } from '../utils/errors.js';
import { isCondolenceReason, isRewardReason } from '../utils/fundReasons.js';
import { writeLock } from '../utils/lock.js';
import {
  disbursementToJson,
  formatVnd,
  MAX_VOUCHER_AMOUNT,
  receiptToJson,
  toMoney,
} from '../utils/money.js';
import { normalizeDateOnly } from './member.rules.js';
import { getParam } from './params.service.js';

export type FundPayload = {
  memberId: string;
  reasonId: string;
  date: string;
  amount: number;
  note?: string;
  achievementId?: string | null;
};

type Db = Prisma.TransactionClient;
type MemberWithDeath = Prisma.ThanhVienGetPayload<{ include: { ketThuc: true } }>;

async function requireTree(treeId: string) {
  const tree = await prisma.cayGiaPha.findUnique({
    where: { maCayGiaPha: treeId },
    select: { maCayGiaPha: true },
  });
  if (!tree) throw new AppError('Không tìm thấy cây gia phả.', 404);
}

async function validate(treeId: string, actorMemberId: string, input: FundPayload, kind: 'Thu' | 'Chi') {
  await requireTree(treeId);
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw fieldError('amount', 'Số tiền phải là số nguyên lớn hơn 0.');
  }
  if (input.amount > MAX_VOUCHER_AMOUNT) {
    throw fieldError('amount', `Số tiền mỗi phiếu tối đa ${formatVnd(MAX_VOUCHER_AMOUNT)}.`);
  }
  const day = normalizeDateOnly(input.date);
  if (!day) throw fieldError('date', 'Ngày lập phiếu không có thật trên lịch.', 'INVALID_DATE');
  if (day > getVietnamTodayIso()) {
    throw fieldError('date', 'Ngày lập phiếu không được ở tương lai.', 'INVALID_DATE');
  }

  const [member, actor, reason] = await Promise.all([
    prisma.thanhVien.findFirst({
      where: { maThanhVien: input.memberId, maCayGiaPha: treeId },
      include: { ketThuc: true },
    }),
    prisma.thanhVien.findUnique({ where: { maThanhVien: actorMemberId } }),
    prisma.loaiThuChi.findUnique({ where: { maLoaiThuChi: input.reasonId } }),
  ]);
  if (!member) throw fieldError('memberId', 'Thành viên không thuộc cây gia phả này.');
  if (!actor) throw new AppError('Tài khoản chưa liên kết với thành viên để lập phiếu.', 400);
  if (!reason || reason.phanLoai !== kind) {
    throw fieldError('reasonId', `Loại thu chi không phải khoản ${kind}.`);
  }

  const birthDay = member.ngayGioSinh.slice(0, 10);
  if (day < birthDay) {
    throw fieldError(
      'date',
      `Ngày lập phiếu không được trước ngày sinh của ${member.hoTen} (${formatDateVn(birthDay)}).`,
      'INVALID_DATE'
    );
  }
  const deathDay = member.ketThuc?.ngayGioMat.slice(0, 10);
  if (deathDay && day > deathDay && !(kind === 'Chi' && isCondolenceReason(reason))) {
    throw fieldError(
      'date',
      `Ngày lập phiếu không được sau ngày ${member.hoTen} mất (${formatDateVn(deathDay)}).`,
      'INVALID_DATE'
    );
  }
  return { member, reason };
}

/**
 * Số tiền còn chi được vào một ngày: mức tồn quỹ thấp nhất cuối mỗi ngày, tính từ ngày đó trở đi.
 * Nhờ vậy một phiếu ghi lùi ngày không làm sổ quỹ âm ở bất kỳ thời điểm nào.
 * Khi sửa phiếu: `without` là mã phiếu đang sửa, `added` là khoản thu thay cho phiếu đó.
 */
async function getAvailable(
  db: Db,
  treeId: string,
  fromDay: string,
  { without, added }: { without?: string; added?: { day: string; amount: number } } = {}
): Promise<number> {
  const [receipts, disbursements] = await Promise.all([
    db.phieuThuQuy.findMany({ where: { maCayGiaPha: treeId, maPhieuThu: { not: without } } }),
    db.phieuChiQuy.findMany({ where: { maCayGiaPha: treeId, maPhieuChi: { not: without } } }),
  ]);
  const changes = new Map<string, number>([[fromDay, 0]]);
  const add = (day: string, amount: number) => changes.set(day, (changes.get(day) ?? 0) + amount);
  receipts.forEach((row) => add(row.ngayThu, toMoney(row.soTienThu)));
  disbursements.forEach((row) => add(row.ngayChi, -toMoney(row.soTienChi)));
  if (added) add(added.day, added.amount);

  let balance = 0;
  let lowest = Infinity;
  for (const day of [...changes.keys()].sort()) {
    balance += changes.get(day)!;
    if (day >= fromDay) lowest = Math.min(lowest, balance);
  }
  return lowest;
}

/** QĐ8: mỗi bản ghi thành tích được thưởng một lần, không quá định mức của loại thành tích đó. */
async function validateReward(input: FundPayload, current?: PhieuChiQuy) {
  if (!input.achievementId) {
    throw fieldError(
      'achievementId',
      'Vui lòng chọn thành tích được khen thưởng.',
      'ACHIEVEMENT_REQUIRED'
    );
  }
  const achievement = await prisma.ghiNhanThanhTich.findUnique({
    where: { maGhiNhan: input.achievementId },
    include: { loaiThanhTich: true, phieuChiThuong: true },
  });
  if (!achievement || achievement.maThanhVien !== input.memberId) {
    throw fieldError(
      'achievementId',
      'Thành tích này không phải của người nhận.',
      'ACHIEVEMENT_NOT_RECORDED'
    );
  }
  const { loaiThanhTich: type, phieuChiThuong: paid } = achievement;
  if (paid && paid.maPhieuChi !== current?.maPhieuChi) {
    throw fieldError(
      'achievementId',
      `Thành tích này đã được khen thưởng bằng phiếu chi ${paid.maPhieuChi} ngày ${formatDateVn(paid.ngayChi)}.`,
      'ACHIEVEMENT_ALREADY_REWARDED',
      409
    );
  }
  if (input.date < achievement.ngayPhatSinh.slice(0, 10)) {
    throw fieldError(
      'date',
      `Ngày chi không được trước ngày đạt thành tích (${formatDateVn(achievement.ngayPhatSinh.slice(0, 10))}).`,
      'INVALID_DATE'
    );
  }
  const quota = type.dinhMucKhenThuong;
  if (input.amount > quota && !keepsOldAmount(input, current)) {
    throw fieldError(
      'amount',
      quota === 0
        ? `Định mức khen thưởng cho "${type.tenLoaiThanhTich}" hiện là 0 đ nên không chi được.`
        : `Vượt định mức khen thưởng: tối đa ${formatVnd(quota)} cho "${type.tenLoaiThanhTich}".`,
      'QUOTA_EXCEEDED',
      400,
      { quota }
    );
  }
}

/**
 * QĐ8: tổng tiền phúng viếng cho một người không quá định mức, dù chia thành nhiều phiếu.
 * Phiếu thăm hỏi lập trước ngày mất hoặc cho người còn sống chỉ xét riêng từng phiếu.
 */
async function validateCondolence(
  input: FundPayload,
  member: MemberWithDeath,
  current?: PhieuChiQuy
) {
  const deathDay = member.ketThuc?.ngayGioMat.slice(0, 10);
  const quota = await getParam(prisma, 'DinhMucPhungVieng');
  const vouchers = await prisma.phieuChiQuy.findMany({
    where: { maThanhVienNhan: member.maThanhVien, maPhieuChi: { not: current?.maPhieuChi } },
    include: { loaiThuChi: true },
    orderBy: { maPhieuChi: 'asc' },
  });
  const paidVouchers =
    deathDay && normalizeDateOnly(input.date)! >= deathDay
      ? vouchers.filter((row) => isCondolenceReason(row.loaiThuChi) && row.ngayChi >= deathDay)
      : [];
  const paid = paidVouchers.reduce((sum, row) => sum + toMoney(row.soTienChi), 0);
  if (paid + input.amount <= quota || keepsOldAmount(input, current)) return;

  const remaining = Math.max(0, quota - paid);
  const codes = paidVouchers.map((row) => row.maPhieuChi).join(', ');
  throw fieldError(
    'amount',
    quota === 0
      ? 'Định mức phúng viếng hiện là 0 đ nên không chi được.'
      : paid === 0
        ? `Vượt định mức chi phúng viếng: tối đa ${formatVnd(quota)}.`
        : `Đã chi phúng viếng cho ${member.hoTen} ${formatVnd(paid)} (phiếu ${codes}), định mức mỗi người ${formatVnd(quota)}: ${
            remaining > 0 ? `chỉ còn chi được ${formatVnd(remaining)}` : 'không còn chi thêm được'
          }.`,
    'QUOTA_EXCEEDED',
    400,
    { quota, paid, remaining }
  );
}

/** Định mức mới không áp dụng lại cho phiếu cũ: sửa ngày, ghi chú hoặc giảm tiền thì vẫn lưu được. */
function keepsOldAmount(input: FundPayload, current?: PhieuChiQuy): boolean {
  return (
    current !== undefined &&
    input.memberId === current.maThanhVienNhan &&
    input.reasonId === current.maLoaiThuChi &&
    (input.achievementId ?? null) === current.maGhiNhan &&
    input.amount <= toMoney(current.soTienChi)
  );
}

/** Kiểm tra định mức của khoản chi, trả về thành tích được thưởng (nếu có) và ghi chú trên phiếu. */
async function applyQuota(
  input: FundPayload,
  member: MemberWithDeath,
  reason: LoaiThuChi,
  current?: PhieuChiQuy
) {
  const note = input.note?.trim() ?? '';
  if (isRewardReason(reason)) {
    await validateReward(input, current);
    return { maGhiNhan: input.achievementId!, ghiChu: note };
  }
  if (isCondolenceReason(reason)) await validateCondolence(input, member, current);
  return { maGhiNhan: null, ghiChu: note };
}

export async function listReceipts(treeId: string) {
  await requireTree(treeId);
  const rows = await prisma.phieuThuQuy.findMany({
    where: { maCayGiaPha: treeId },
    orderBy: { ngayThu: 'desc' },
  });
  return rows.map(receiptToJson);
}

export async function listDisbursements(treeId: string) {
  await requireTree(treeId);
  const rows = await prisma.phieuChiQuy.findMany({
    where: { maCayGiaPha: treeId },
    orderBy: { ngayChi: 'desc' },
  });
  return rows.map(disbursementToJson);
}

export async function getFundSummary(treeId: string) {
  await requireTree(treeId);
  const loaiThuChi = { select: { tenLoaiThuChi: true } } as const;
  const [receipts, disbursements] = await Promise.all([
    prisma.phieuThuQuy.findMany({
      where: { maCayGiaPha: treeId },
      select: { soTienThu: true, maLoaiThuChi: true, loaiThuChi },
    }),
    prisma.phieuChiQuy.findMany({
      where: { maCayGiaPha: treeId },
      select: { soTienChi: true, maLoaiThuChi: true, loaiThuChi },
    }),
  ]);

  type Total = { maLoaiThuChi: string; tenLoaiThuChi: string; totalIn: number; totalOut: number };
  const byType = new Map<string, Total>();
  const totalOf = (row: { maLoaiThuChi: string; loaiThuChi: { tenLoaiThuChi: string } }): Total => {
    const item = byType.get(row.maLoaiThuChi) ?? {
      maLoaiThuChi: row.maLoaiThuChi,
      tenLoaiThuChi: row.loaiThuChi.tenLoaiThuChi,
      totalIn: 0,
      totalOut: 0,
    };
    byType.set(row.maLoaiThuChi, item);
    return item;
  };
  for (const row of receipts) totalOf(row).totalIn += toMoney(row.soTienThu);
  for (const row of disbursements) totalOf(row).totalOut += toMoney(row.soTienChi);

  const totals = [...byType.values()];
  const totalIn = totals.reduce((sum, item) => sum + item.totalIn, 0);
  const totalOut = totals.reduce((sum, item) => sum + item.totalOut, 0);
  return { totalIn, totalOut, balance: totalIn - totalOut, byType: totals };
}

function receiptData(input: FundPayload) {
  return {
    maThanhVienDong: input.memberId,
    maLoaiThuChi: input.reasonId,
    ngayThu: input.date,
    soTienThu: input.amount,
    ghiChu: input.note?.trim() ?? '',
  };
}

/** Kiểm tra phiếu chi (phiếu mới, hoặc `current` khi sửa) và trả về dữ liệu để ghi. */
async function disbursementData(
  treeId: string,
  actorMemberId: string,
  input: FundPayload,
  current?: PhieuChiQuy
) {
  const { member, reason } = await validate(treeId, actorMemberId, input, 'Chi');
  const quota = await applyQuota(input, member, reason, current);
  const available = await getAvailable(prisma, treeId, input.date, { without: current?.maPhieuChi });
  if (input.amount > available) {
    const when =
      input.date < getVietnamTodayIso() ? `tính từ ngày ${formatDateVn(input.date)}` : 'hiện tại';
    throw fieldError(
      'amount',
      `Số tiền chi vượt tồn quỹ ${when}: còn chi được ${formatVnd(available)}.`,
      'INSUFFICIENT_FUNDS',
      409,
      { balance: available }
    );
  }
  return {
    maThanhVienNhan: input.memberId,
    maLoaiThuChi: input.reasonId,
    ngayChi: input.date,
    soTienChi: input.amount,
    ...quota,
  };
}

async function requireReceipt(treeId: string, id: string) {
  const item = await prisma.phieuThuQuy.findFirst({ where: { maPhieuThu: id, maCayGiaPha: treeId } });
  if (!item) throw new AppError('Không tìm thấy phiếu thu.', 404);
  return item;
}

async function requireDisbursement(treeId: string, id: string) {
  const item = await prisma.phieuChiQuy.findFirst({ where: { maPhieuChi: id, maCayGiaPha: treeId } });
  if (!item) throw new AppError('Không tìm thấy phiếu chi.', 404);
  return item;
}

export async function createReceipt(treeId: string, actorMemberId: string, input: FundPayload) {
  return writeLock(async () => {
    await validate(treeId, actorMemberId, input, 'Thu');
    const ids = await prisma.phieuThuQuy.findMany({ select: { maPhieuThu: true } });
    const created = await prisma.phieuThuQuy.create({
      data: {
        ...receiptData(input),
        maPhieuThu: nextCode('PT', ids.map((row) => row.maPhieuThu)),
        maCayGiaPha: treeId,
        maThuQuy: actorMemberId,
      },
    });
    return receiptToJson(created);
  });
}

export async function createDisbursement(treeId: string, actorMemberId: string, input: FundPayload) {
  return writeLock(async () => {
    const data = await disbursementData(treeId, actorMemberId, input);
    const ids = await prisma.phieuChiQuy.findMany({ select: { maPhieuChi: true } });
    const created = await prisma.phieuChiQuy.create({
      data: {
        ...data,
        maPhieuChi: nextCode('PC', ids.map((row) => row.maPhieuChi)),
        maCayGiaPha: treeId,
        maThuQuy: actorMemberId,
      },
    });
    return disbursementToJson(created);
  });
}

/** Sửa phiếu thu: mã phiếu và thủ quỹ lập phiếu giữ nguyên, sổ quỹ không được âm vào ngày nào. */
export async function updateReceipt(
  treeId: string,
  id: string,
  actorMemberId: string,
  input: FundPayload
) {
  return writeLock(async () => {
    const current = await requireReceipt(treeId, id);
    await validate(treeId, actorMemberId, input, 'Thu');
    const fromDay = input.date < current.ngayThu ? input.date : current.ngayThu;
    const lowest = await getAvailable(prisma, treeId, fromDay, {
      without: id,
      added: { day: input.date, amount: input.amount },
    });
    if (lowest < 0) {
      throw fieldError(
        input.amount < toMoney(current.soTienThu) ? 'amount' : 'date',
        `Không thể sửa phiếu thu ${id} như vậy: quỹ sẽ thiếu ${formatVnd(-lowest)} cho các khoản đã chi từ ngày ${formatDateVn(fromDay)}.`,
        'INSUFFICIENT_FUNDS',
        409
      );
    }
    return receiptToJson(
      await prisma.phieuThuQuy.update({ where: { maPhieuThu: id }, data: receiptData(input) })
    );
  });
}

export async function updateDisbursement(
  treeId: string,
  id: string,
  actorMemberId: string,
  input: FundPayload
) {
  return writeLock(async () => {
    const current = await requireDisbursement(treeId, id);
    const data = await disbursementData(treeId, actorMemberId, input, current);
    return disbursementToJson(
      await prisma.phieuChiQuy.update({ where: { maPhieuChi: id }, data })
    );
  });
}

export async function deleteReceipt(treeId: string, id: string) {
  await requireTree(treeId);
  return writeLock(async () => {
    const item = await requireReceipt(treeId, id);
    if ((await getAvailable(prisma, treeId, item.ngayThu)) < toMoney(item.soTienThu)) {
      throw new AppError(
        `Không thể xóa phiếu thu ${id} vì các khoản chi từ ngày ${formatDateVn(item.ngayThu)} sẽ vượt số dư quỹ.`,
        409
      );
    }
    return receiptToJson(await prisma.phieuThuQuy.delete({ where: { maPhieuThu: id } }));
  });
}

export async function deleteDisbursement(treeId: string, id: string) {
  await requireTree(treeId);
  return writeLock(async () => {
    await requireDisbursement(treeId, id);
    return disbursementToJson(await prisma.phieuChiQuy.delete({ where: { maPhieuChi: id } }));
  });
}
