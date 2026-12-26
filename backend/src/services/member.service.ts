import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { nextCode } from '../utils/codeGen.js';
import { formatDateVn } from '../utils/dates.js';
import { AppError, fieldError } from '../utils/errors.js';
import { writeLock } from '../utils/lock.js';
import {
  buildDeleteConflictMessage,
  computeDependentGenerationUpdates,
  resolveAndValidateMemberCreation,
  resolveAndValidateMemberUpdate,
  type CreateMemberPayload,
  type MemberCatalogs,
  type MemberRecord,
  type MemberReferenceCounts,
  type UpdateMemberPayload,
} from './member.rules.js';
import { getParam } from './params.service.js';

async function loadCatalogs(tx: Prisma.TransactionClient, treeId: string): Promise<MemberCatalogs> {
  const [loaiQuanHe, queQuan, ngheNghiep, deaths, tuoiLamChaMeToiThieu, tuoiKetHonToiThieu] =
    await Promise.all([
      tx.loaiQuanHe.findMany({ select: { maLoaiQuanHe: true, tenLoaiQuanHe: true } }),
      tx.queQuan.findMany({ select: { maQueQuan: true } }),
      tx.ngheNghiep.findMany({ select: { maNgheNghiep: true } }),
      tx.ketThuc.findMany({
        where: { thanhVien: { maCayGiaPha: treeId } },
        select: { maThanhVien: true, ngayGioMat: true },
      }),
      getParam(tx, 'TuoiLamChaMeToiThieu'),
      getParam(tx, 'TuoiKetHonToiThieu'),
    ]);

  return {
    loaiQuanHe,
    queQuanIds: new Set(queQuan.map((q) => q.maQueQuan)),
    ngheNghiepIds: new Set(ngheNghiep.map((n) => n.maNgheNghiep)),
    tuoiLamChaMeToiThieu,
    tuoiKetHonToiThieu,
    ngayMat: new Map(deaths.map((d) => [d.maThanhVien, d.ngayGioMat])),
  };
}

export async function listMembersByTree(treeId: string): Promise<MemberRecord[]> {
  const tree = await prisma.cayGiaPha.findUnique({
    where: { maCayGiaPha: treeId },
    select: { maCayGiaPha: true },
  });
  if (!tree) {
    throw new AppError(`Không tìm thấy cây gia phả "${treeId}".`, 404, {
      code: 'TREE_NOT_FOUND',
    });
  }

  return prisma.thanhVien.findMany({
    where: { maCayGiaPha: treeId },
    orderBy: [{ doi: 'asc' }, { maThanhVien: 'asc' }],
  });
}

export async function createMemberInTree(
  treeId: string,
  input: CreateMemberPayload
): Promise<MemberRecord> {
  return writeLock(() => prisma.$transaction(async (tx) => {
    const tree = await tx.cayGiaPha.findUnique({
      where: { maCayGiaPha: treeId },
      select: { maCayGiaPha: true },
    });
    if (!tree) {
      throw new AppError(`Không tìm thấy cây gia phả "${treeId}".`, 404, {
        code: 'TREE_NOT_FOUND',
      });
    }

    const [membersInTree, allIds, catalogs] = await Promise.all([
      tx.thanhVien.findMany({ where: { maCayGiaPha: treeId } }),
      tx.thanhVien.findMany({ select: { maThanhVien: true } }),
      loadCatalogs(tx, treeId),
    ]);

    const resolved = resolveAndValidateMemberCreation({
      treeId,
      input,
      membersInTree,
      catalogs,
    });

    const maThanhVien = nextCode(
      'TV',
      allIds.map((r) => r.maThanhVien),
      3
    );

    return tx.thanhVien.create({
      data: {
        maThanhVien,
        maCayGiaPha: resolved.maCayGiaPha,
        maThanhVienCu: resolved.maThanhVienCu,
        maLoaiQuanHe: resolved.maLoaiQuanHe,
        maCha: resolved.maCha,
        maMe: resolved.maMe,
        ngayPhatSinh: resolved.ngayPhatSinh,
        hoTen: resolved.hoTen,
        gioiTinh: resolved.gioiTinh,
        ngayGioSinh: resolved.ngayGioSinh,
        maQueQuan: resolved.maQueQuan,
        maNgheNghiep: resolved.maNgheNghiep,
        diaChi: resolved.diaChi,
        doi: resolved.doi,
        trangThai: 'Còn sống',
      },
    });
  }));
}

/** Ngày sinh mới không được sau ngày mất, thành tích và phiếu quỹ đã ghi nhận. */
async function assertBirthBeforeRecords(tx: Prisma.TransactionClient, memberId: string, birth: string) {
  const [death, achievement, receipt, disbursement] = await Promise.all([
    tx.ketThuc.findUnique({ where: { maThanhVien: memberId } }),
    tx.ghiNhanThanhTich.findFirst({
      where: { maThanhVien: memberId },
      orderBy: { ngayPhatSinh: 'asc' },
    }),
    tx.phieuThuQuy.findFirst({ where: { maThanhVienDong: memberId }, orderBy: { ngayThu: 'asc' } }),
    tx.phieuChiQuy.findFirst({ where: { maThanhVienNhan: memberId }, orderBy: { ngayChi: 'asc' } }),
  ]);
  const birthDay = birth.slice(0, 10);
  const conflicts = [
    death && death.ngayGioMat < birth && `đã mất ngày ${formatDateVn(death.ngayGioMat.slice(0, 10))}`,
    achievement &&
      achievement.ngayPhatSinh.slice(0, 10) < birthDay &&
      `có thành tích ngày ${formatDateVn(achievement.ngayPhatSinh.slice(0, 10))}`,
    receipt && receipt.ngayThu < birthDay && `có phiếu thu ${receipt.maPhieuThu} ngày ${formatDateVn(receipt.ngayThu)}`,
    disbursement &&
      disbursement.ngayChi < birthDay &&
      `có phiếu chi ${disbursement.maPhieuChi} ngày ${formatDateVn(disbursement.ngayChi)}`,
  ].filter(Boolean);
  if (conflicts.length > 0) {
    throw fieldError(
      'ngayGioSinh',
      `Ngày sinh không hợp lệ vì thành viên ${conflicts.join(', ')}.`,
      'INVALID_DATE'
    );
  }
}

export async function updateMemberById(
  memberId: string,
  input: UpdateMemberPayload
): Promise<MemberRecord> {
  return writeLock(() => prisma.$transaction(async (tx) => {
    const existing = await tx.thanhVien.findUnique({
      where: { maThanhVien: memberId },
    });
    if (!existing) {
      throw new AppError(`Không tìm thấy thành viên "${memberId}".`, 404, {
        code: 'MEMBER_NOT_FOUND',
      });
    }

    const [membersInTree, catalogs] = await Promise.all([
      tx.thanhVien.findMany({ where: { maCayGiaPha: existing.maCayGiaPha } }),
      loadCatalogs(tx, existing.maCayGiaPha),
    ]);

    const resolved = resolveAndValidateMemberUpdate({
      existing,
      input,
      membersInTree,
      catalogs,
    });

    if (resolved.ngayGioSinh !== existing.ngayGioSinh) {
      await assertBirthBeforeRecords(tx, memberId, resolved.ngayGioSinh);
    }

    const updated = await tx.thanhVien.update({
      where: { maThanhVien: memberId },
      data: {
        maThanhVienCu: resolved.maThanhVienCu,
        maLoaiQuanHe: resolved.maLoaiQuanHe,
        maCha: resolved.maCha,
        maMe: resolved.maMe,
        ngayPhatSinh: resolved.ngayPhatSinh,
        hoTen: resolved.hoTen,
        gioiTinh: resolved.gioiTinh,
        ngayGioSinh: resolved.ngayGioSinh,
        maQueQuan: resolved.maQueQuan,
        maNgheNghiep: resolved.maNgheNghiep,
        diaChi: resolved.diaChi,
        doi: resolved.doi,
      },
    });

    if (resolved.doi !== existing.doi) {
      const dependentUpdates = computeDependentGenerationUpdates(
        memberId,
        resolved.doi,
        membersInTree,
        catalogs.loaiQuanHe
      );
      for (const dep of dependentUpdates) {
        await tx.thanhVien.update({
          where: { maThanhVien: dep.maThanhVien },
          data: { doi: dep.doi },
        });
      }
    }

    return updated;
  }));
}

export async function deleteMemberById(memberId: string): Promise<{
  maThanhVien: string;
  hoTen: string;
  maCayGiaPha: string;
}> {
  return writeLock(() => prisma.$transaction(async (tx) => {
    const existing = await tx.thanhVien.findUnique({
      where: { maThanhVien: memberId },
      select: { maThanhVien: true, hoTen: true, maCayGiaPha: true },
    });
    if (!existing) {
      throw new AppError(`Không tìm thấy thành viên "${memberId}".`, 404, {
        code: 'MEMBER_NOT_FOUND',
      });
    }

    const [con, thanhVienLienKet, suKien, phieuThu, phieuChi] = await Promise.all([
      tx.thanhVien.count({
        where: {
          maThanhVien: { not: memberId },
          OR: [{ maCha: memberId }, { maMe: memberId }],
        },
      }),
      tx.thanhVien.count({
        where: {
          maThanhVien: { not: memberId },
          maThanhVienCu: memberId,
        },
      }),
      tx.suKien.count({
        where: {
          OR: [{ maNhanVatChinh: memberId }, { maNguoiChuTri: memberId }],
        },
      }),
      tx.phieuThuQuy.count({
        where: {
          OR: [{ maThanhVienDong: memberId }, { maThuQuy: memberId }],
        },
      }),
      tx.phieuChiQuy.count({
        where: {
          OR: [{ maThanhVienNhan: memberId }, { maThuQuy: memberId }],
        },
      }),
    ]);

    const references: MemberReferenceCounts = {
      con,
      thanhVienLienKet,
      suKien,
      phieuThu,
      phieuChi,
    };

    const conflictMessage = buildDeleteConflictMessage(existing, references);
    if (conflictMessage) {
      throw new AppError(conflictMessage, 409, {
        code: 'MEMBER_IN_USE',
        references,
      });
    }

    await tx.taiKhoan.updateMany({
      where: { maThanhVien: memberId },
      data: { maThanhVien: null },
    });

    await tx.thanhVien.delete({
      where: { maThanhVien: memberId },
    });

    return existing;
  }));
}
