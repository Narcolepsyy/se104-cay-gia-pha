import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { getVietnamTodayIso, nextCode } from '../utils/codeGen.js';
import { formatDateVn } from '../utils/dates.js';
import { AppError, fieldError } from '../utils/errors.js';
import { writeLock } from '../utils/lock.js';
import { normalizeBirthDateTime } from './member.rules.js';

export type AchievementInput = {
  maThanhVien: string;
  maLoaiThanhTich: string;
  ngayPhatSinh: string;
  noiDungThanhTich: string;
};

type Db = Prisma.TransactionClient;

const included = { loaiThanhTich: true } as const;

async function requireTree(db: Db, treeId: string) {
  const tree = await db.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } });
  if (!tree) throw new AppError('Không tìm thấy cây gia phả.', 404, { code: 'TREE_NOT_FOUND' });
}

async function requireAchievement(db: Db, treeId: string, id: string) {
  const existing = await db.ghiNhanThanhTich.findFirst({
    where: { maGhiNhan: id, thanhVien: { maCayGiaPha: treeId } },
    include: { phieuChiThuong: true },
  });
  if (!existing) {
    throw new AppError('Không tìm thấy thành tích trong cây gia phả.', 404, {
      code: 'ACHIEVEMENT_NOT_FOUND',
    });
  }
  return existing;
}

const sameText = (text: string) =>
  text.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

async function validateInput(db: Db, treeId: string, input: AchievementInput, currentId?: string) {
  const [member, type] = await Promise.all([
    db.thanhVien.findFirst({
      where: { maThanhVien: input.maThanhVien, maCayGiaPha: treeId },
      include: { ketThuc: true },
    }),
    db.loaiThanhTich.findUnique({ where: { maLoaiThanhTich: input.maLoaiThanhTich } }),
  ]);
  if (!member) {
    throw fieldError('maThanhVien', 'Thành viên không thuộc cây gia phả.', 'MEMBER_NOT_FOUND', 404);
  }
  if (!type) throw fieldError('maLoaiThanhTich', 'Loại thành tích không hợp lệ.', 'INVALID_TYPE');

  const day = normalizeBirthDateTime(input.ngayPhatSinh)?.slice(0, 10);
  const birthDay = member.ngayGioSinh.slice(0, 10);
  const deathDay = member.ketThuc?.ngayGioMat.slice(0, 10);
  const invalidDate = (message: string) => fieldError('ngayPhatSinh', message, 'INVALID_DATE');
  if (!day) throw invalidDate('Ngày phát sinh không có thật trên lịch.');
  if (day > getVietnamTodayIso()) throw invalidDate('Ngày phát sinh không được ở tương lai.');
  if (day < birthDay) {
    throw invalidDate(`Ngày phát sinh phải từ ngày sinh của ${member.hoTen} (${formatDateVn(birthDay)}).`);
  }
  if (deathDay && day > deathDay) {
    throw invalidDate(`Ngày phát sinh không được sau ngày ${member.hoTen} mất (${formatDateVn(deathDay)}).`);
  }
  const sameDay = await db.ghiNhanThanhTich.findMany({
    where: {
      maThanhVien: input.maThanhVien,
      maLoaiThanhTich: input.maLoaiThanhTich,
      ngayPhatSinh: { startsWith: day },
      maGhiNhan: { not: currentId },
    },
  });
  const duplicate = sameDay.find(
    (row) => sameText(row.noiDungThanhTich) === sameText(input.noiDungThanhTich)
  );
  if (duplicate) {
    throw fieldError(
      'noiDungThanhTich',
      `Thành tích này của ${member.hoTen} đã được ghi nhận, mã ${duplicate.maGhiNhan}. Nếu là thành tích khác, hãy ghi rõ nội dung để phân biệt.`,
      'ACHIEVEMENT_EXISTS',
      409
    );
  }
  return { ...input, ngayPhatSinh: day };
}

export async function listAchievementTypes() {
  return prisma.loaiThanhTich.findMany({ orderBy: { tenLoaiThanhTich: 'asc' } });
}

export async function listAchievements(treeId: string) {
  await requireTree(prisma, treeId);
  return prisma.ghiNhanThanhTich.findMany({
    where: { thanhVien: { maCayGiaPha: treeId } },
    include: included,
    orderBy: { ngayPhatSinh: 'desc' },
  });
}

export async function createAchievement(treeId: string, input: AchievementInput) {
  return writeLock(async () => {
    await requireTree(prisma, treeId);
    const data = await validateInput(prisma, treeId, input);
    const ids = await prisma.ghiNhanThanhTich.findMany({ select: { maGhiNhan: true } });
    return prisma.ghiNhanThanhTich.create({
      data: { maGhiNhan: nextCode('TT', ids.map((row) => row.maGhiNhan)), ...data },
      include: included,
    });
  });
}

export async function updateAchievement(treeId: string, id: string, input: AchievementInput) {
  return writeLock(async () => {
    const existing = await requireAchievement(prisma, treeId, id);
    const data = await validateInput(prisma, treeId, input, id);
    const reward = existing.phieuChiThuong;
    if (
      reward &&
      (data.maThanhVien !== existing.maThanhVien || data.maLoaiThanhTich !== existing.maLoaiThanhTich)
    ) {
      throw new AppError(
        `Thành tích đã được khen thưởng bằng phiếu chi ${reward.maPhieuChi}, không thể đổi thành viên hoặc loại thành tích.`,
        409,
        { code: 'ACHIEVEMENT_REWARDED' }
      );
    }
    if (reward && data.ngayPhatSinh > reward.ngayChi) {
      throw fieldError(
        'ngayPhatSinh',
        `Ngày phát sinh không được sau ngày khen thưởng (${formatDateVn(reward.ngayChi)}).`,
        'INVALID_DATE'
      );
    }
    return prisma.ghiNhanThanhTich.update({ where: { maGhiNhan: id }, data, include: included });
  });
}

export async function deleteAchievement(treeId: string, id: string) {
  return writeLock(async () => {
    const existing = await requireAchievement(prisma, treeId, id);
    if (existing.phieuChiThuong) {
      throw new AppError(
        `Không thể xóa thành tích đã được khen thưởng bằng phiếu chi ${existing.phieuChiThuong.maPhieuChi}.`,
        409,
        { code: 'ACHIEVEMENT_REWARDED' }
      );
    }
    return prisma.ghiNhanThanhTich.delete({ where: { maGhiNhan: id } });
  });
}
