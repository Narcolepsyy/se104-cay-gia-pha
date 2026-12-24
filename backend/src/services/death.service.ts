import type { Prisma, ThanhVien } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { getVietnamTodayIso, nextCode } from '../utils/codeGen.js';
import { addMonths, formatDateVn } from '../utils/dates.js';
import { AppError, fieldError } from '../utils/errors.js';
import { isCondolenceReason } from '../utils/fundReasons.js';
import { writeLock } from '../utils/lock.js';
import {
  firstAnniversaryAfterDeath,
  parseIsoToLocalDate,
  solarDateForLunarInYear,
  solarIsoToLunar,
} from '../utils/lunar.js';
import { spouseRelationIds } from '../utils/relations.js';
import {
  normalizeBirthDateTime,
  parseComparableTimestamp,
  POSTHUMOUS_BIRTH_MONTHS,
} from './member.rules.js';

type Db = Prisma.TransactionClient;

export type DeathDetails = {
  ngayGioMat: string;
  maNguyenNhan: string;
  maDiaDiem: string;
  maNguoiChuTri: string;
  diaDiemCung: string;
};
export type DeathInput = DeathDetails & { maThanhVien: string };

const DEFAULT_WORSHIP_PLACE = 'Từ đường dòng họ';
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Mốc giờ so sánh được mã hóa như UTC, nên cộng bù múi giờ Việt Nam (UTC+7) trước khi so với hiện tại. */
export function isFutureVietnamWallTime(wallTime: number, now = Date.now()): boolean {
  return wallTime > now + VIETNAM_OFFSET_MS;
}

export async function listDeaths(treeId: string) {
  const tree = await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } });
  if (!tree) throw new AppError('Không tìm thấy cây gia phả.', 404, { code: 'TREE_NOT_FOUND' });
  return prisma.ketThuc.findMany({
    where: { thanhVien: { maCayGiaPha: treeId } },
    include: { suKien: true },
    orderBy: { ngayGioMat: 'desc' },
  });
}

export async function listDeathCatalogs() {
  const [nguyenNhanMat, diaDiemMaiTang] = await Promise.all([
    prisma.nguyenNhanMat.findMany({ orderBy: { tenNguyenNhan: 'asc' } }),
    prisma.diaDiemMaiTang.findMany({ orderBy: { tenDiaDiem: 'asc' } }),
  ]);
  return { nguyenNhanMat, diaDiemMaiTang };
}

/** Những việc đã ghi nhận sau ngày mất: con, hôn nhân, thành tích, phiếu quỹ. */
async function findRecordsAfterDeath(db: Db, member: ThanhVien, deathDay: string): Promise<string[]> {
  const { maThanhVien, maCayGiaPha } = member;
  const relations = await db.loaiQuanHe.findMany();
  const [children, marriages, achievements, receipts, disbursements] = await Promise.all([
    db.thanhVien.findMany({ where: { OR: [{ maCha: maThanhVien }, { maMe: maThanhVien }] } }),
    db.thanhVien.findMany({
      where: {
        maCayGiaPha,
        maLoaiQuanHe: { in: [...spouseRelationIds(relations)] },
        OR: [{ maThanhVien }, { maThanhVienCu: maThanhVien }],
      },
    }),
    db.ghiNhanThanhTich.findMany({
      where: { maThanhVien },
      include: { loaiThanhTich: true },
      orderBy: { ngayPhatSinh: 'asc' },
    }),
    db.phieuThuQuy.findMany({
      where: { OR: [{ maThanhVienDong: maThanhVien }, { maThuQuy: maThanhVien }] },
      orderBy: { ngayThu: 'asc' },
    }),
    db.phieuChiQuy.findMany({
      where: { OR: [{ maThanhVienNhan: maThanhVien }, { maThuQuy: maThanhVien }] },
      include: { loaiThuChi: true },
      orderBy: { ngayChi: 'asc' },
    }),
  ]);
  const lastBirthDay =
    member.gioiTinh === 'Nam' ? addMonths(deathDay, POSTHUMOUS_BIRTH_MONTHS) : deathDay;

  return [
    ...children
      .filter((child) => child.ngayGioSinh.slice(0, 10) > lastBirthDay)
      .map((child) => `con ${child.hoTen} sinh ${formatDateVn(child.ngayGioSinh.slice(0, 10))}`),
    ...marriages
      .filter((row) => row.ngayPhatSinh.slice(0, 10) > deathDay)
      .map((row) => `kết hôn ngày ${formatDateVn(row.ngayPhatSinh.slice(0, 10))}`),
    ...achievements
      .filter((row) => row.ngayPhatSinh.slice(0, 10) > deathDay)
      .map((row) => `thành tích "${row.loaiThanhTich.tenLoaiThanhTich}" ngày ${formatDateVn(row.ngayPhatSinh)}`),
    ...receipts
      .filter((row) => row.ngayThu > deathDay)
      .map((row) => `phiếu thu ${row.maPhieuThu} ngày ${formatDateVn(row.ngayThu)}`),
    // Chi phúng viếng đứng tên người đã mất nên luôn sau ngày mất
    ...disbursements
      .filter((row) => row.ngayChi > deathDay && !isCondolenceReason(row.loaiThuChi))
      .map((row) => `phiếu chi ${row.maPhieuChi} ngày ${formatDateVn(row.ngayChi)}`),
  ];
}

async function validateDetails(db: Db, member: ThanhVien, input: DeathDetails) {
  const invalidDate = (message: string) => fieldError('ngayGioMat', message, 'INVALID_DATE');
  const date = normalizeBirthDateTime(input.ngayGioMat);
  const deathTime = date && parseComparableTimestamp(date);
  if (!date || !deathTime) throw invalidDate('Ngày giờ mất không có thật trên lịch.');
  if (isFutureVietnamWallTime(deathTime)) throw invalidDate('Ngày giờ mất không được ở tương lai.');
  if (date < member.ngayGioSinh) {
    throw invalidDate(`Ngày giờ mất phải sau khi sinh (${formatDateVn(member.ngayGioSinh, true)}).`);
  }
  const lunar = solarIsoToLunar(date);
  if (!lunar) throw invalidDate('Không đổi được ngày mất sang âm lịch.');

  const later = await findRecordsAfterDeath(db, member, date.slice(0, 10));
  if (later.length > 0) {
    const shown = later.slice(0, 3).join('; ');
    const rest = later.length > 3 ? ` và ${later.length - 3} mục khác` : '';
    throw invalidDate(`Ngày mất mâu thuẫn với dữ liệu đã ghi nhận sau đó: ${shown}${rest}.`);
  }

  const [reason, place, host] = await Promise.all([
    db.nguyenNhanMat.findUnique({ where: { maNguyenNhan: input.maNguyenNhan } }),
    db.diaDiemMaiTang.findUnique({ where: { maDiaDiem: input.maDiaDiem } }),
    db.thanhVien.findFirst({
      where: { maThanhVien: input.maNguoiChuTri, maCayGiaPha: member.maCayGiaPha },
    }),
  ]);
  if (!reason) throw fieldError('maNguyenNhan', 'Nguyên nhân mất không hợp lệ.', 'INVALID_REFERENCE');
  if (!place) throw fieldError('maDiaDiem', 'Nơi an táng không hợp lệ.', 'INVALID_REFERENCE');
  if (!host) throw fieldError('maNguoiChuTri', 'Người chủ trì không hợp lệ.', 'INVALID_REFERENCE');
  if (host.maThanhVien === member.maThanhVien || host.trangThai !== 'Còn sống') {
    const otherLiving = await db.thanhVien.count({
      where: {
        maCayGiaPha: member.maCayGiaPha,
        trangThai: 'Còn sống',
        maThanhVien: { not: member.maThanhVien },
      },
    });
    if (otherLiving > 0) {
      throw fieldError(
        'maNguoiChuTri',
        'Người chủ trì lễ giỗ phải là thành viên còn sống khác người đã mất.',
        'INVALID_HOST'
      );
    }
  }

  const firstAnniversary = firstAnniversaryAfterDeath(lunar.day, lunar.month, date);
  const thisYear = solarDateForLunarInYear(
    lunar.day,
    lunar.month,
    parseIsoToLocalDate(getVietnamTodayIso()).getFullYear()
  );
  return {
    death: { ngayGioMat: date, maNguyenNhan: input.maNguyenNhan, maDiaDiem: input.maDiaDiem },
    event: {
      maNguoiChuTri: host.maThanhVien,
      ngayDienRa: thisYear > firstAnniversary ? thisYear : firstAnniversary,
      ngayAmLich: lunar.day,
      thangAmLich: lunar.month,
      diaDiem: input.diaDiemCung.trim() || DEFAULT_WORSHIP_PLACE,
    },
  };
}

async function createAnniversary(
  db: Db,
  member: ThanhVien,
  maKetThuc: string,
  event: Awaited<ReturnType<typeof validateDetails>>['event']
) {
  const events = await db.suKien.findMany({ select: { maSuKien: true } });
  return db.suKien.create({
    data: {
      ...event,
      maSuKien: nextCode('SK', events.map((row) => row.maSuKien)),
      maCayGiaPha: member.maCayGiaPha,
      maNhanVatChinh: member.maThanhVien,
      maKetThuc,
      tenSuKien: `Lễ giỗ ${member.hoTen}`,
      loaiSuKien: 'Giỗ',
      ghiChu: 'Tạo tự động từ hồ sơ kết thúc',
    },
  });
}

/**
 * Các sự kiện sau ngày mất có người này tham gia: việc đang chủ trì chuyển sang người chủ trì
 * trong hồ sơ kết thúc, lễ mừng thọ của chính người mất thì gỡ bỏ.
 */
async function handOverEvents(db: Db, member: ThanhVien, deathIso: string, hostId: string) {
  const { maThanhVien } = member;
  const deathDay = deathIso.slice(0, 10);
  const upcoming = { OR: [{ loaiSuKien: 'Giỗ' }, { ngayDienRa: { gt: deathDay } }] };

  const removed = await db.suKien.findMany({
    where: { maNhanVatChinh: maThanhVien, loaiSuKien: 'Mừng thọ', ngayDienRa: { gt: deathDay } },
    orderBy: { ngayDienRa: 'asc' },
  });
  await db.suKien.deleteMany({ where: { maSuKien: { in: removed.map((row) => row.maSuKien) } } });

  const moved =
    hostId === maThanhVien
      ? []
      : await db.suKien.findMany({
          where: { maNguoiChuTri: maThanhVien, ...upcoming },
          orderBy: { maSuKien: 'asc' },
        });
  await db.suKien.updateMany({
    where: { maSuKien: { in: moved.map((row) => row.maSuKien) } },
    data: { maNguoiChuTri: hostId },
  });

  const host = await db.thanhVien.findUniqueOrThrow({ where: { maThanhVien: hostId } });
  const names = (rows: typeof moved) => rows.map((row) => `"${row.tenSuKien}"`).join(', ');
  return [
    moved.length > 0 &&
      `${host.hoTen} thay ${member.hoTen} chủ trì ${moved.length} sự kiện: ${names(moved)}.`,
    removed.length > 0 && `Đã gỡ lễ mừng thọ sau ngày mất: ${names(removed)}.`,
  ].filter((note): note is string => Boolean(note));
}

export async function createDeath(treeId: string, input: DeathInput) {
  return writeLock(() =>
    prisma.$transaction(async (tx) => {
      const tree = await tx.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } });
      if (!tree) throw new AppError('Không tìm thấy cây gia phả.', 404, { code: 'TREE_NOT_FOUND' });
      const member = await tx.thanhVien.findFirst({
        where: { maThanhVien: input.maThanhVien, maCayGiaPha: treeId },
        include: { ketThuc: true },
      });
      if (!member) {
        throw fieldError('maThanhVien', 'Thành viên không thuộc cây gia phả.', 'MEMBER_NOT_FOUND', 404);
      }
      if (member.ketThuc || member.trangThai === 'Đã mất') {
        throw fieldError('maThanhVien', 'Thành viên đã có hồ sơ kết thúc.', 'DEATH_EXISTS', 409);
      }
      const data = await validateDetails(tx, member, input);
      const ids = await tx.ketThuc.findMany({ select: { maKetThuc: true } });
      const death = await tx.ketThuc.create({
        data: {
          ...data.death,
          maKetThuc: nextCode('KT', ids.map((row) => row.maKetThuc)),
          maThanhVien: member.maThanhVien,
        },
      });
      const updated = await tx.thanhVien.update({
        where: { maThanhVien: member.maThanhVien },
        data: { trangThai: 'Đã mất' },
      });
      const notes = await handOverEvents(tx, member, death.ngayGioMat, data.event.maNguoiChuTri);
      const event = await createAnniversary(tx, updated, death.maKetThuc, data.event);
      return { death, event, member: updated, notes };
    })
  );
}

async function requireDeath(db: Db, treeId: string, id: string) {
  const existing = await db.ketThuc.findFirst({
    where: { maKetThuc: id, thanhVien: { maCayGiaPha: treeId } },
    include: { thanhVien: true, suKien: { where: { loaiSuKien: 'Giỗ' } } },
  });
  if (!existing) {
    throw new AppError('Không tìm thấy hồ sơ kết thúc trong cây gia phả.', 404, {
      code: 'DEATH_NOT_FOUND',
    });
  }
  return existing;
}

/** Sửa hồ sơ kết thúc; lễ giỗ tự tạo được tính lại theo ngày mất mới. */
export async function updateDeath(treeId: string, id: string, input: DeathDetails) {
  return writeLock(() =>
    prisma.$transaction(async (tx) => {
      const existing = await requireDeath(tx, treeId, id);
      const member = existing.thanhVien;
      const data = await validateDetails(tx, member, input);
      const newDay = data.death.ngayGioMat.slice(0, 10);
      const paidBefore = (
        await findCondolences(tx, member.maThanhVien, existing.ngayGioMat.slice(0, 10))
      ).filter((row) => row.ngayChi < newDay);
      if (paidBefore.length > 0) {
        throw fieldError(
          'ngayGioMat',
          `Ngày mất không được sau ngày đã chi phúng viếng (phiếu ${listVouchers(paidBefore)}).`,
          'INVALID_DATE'
        );
      }
      const death = await tx.ketThuc.update({ where: { maKetThuc: id }, data: data.death });
      const [anniversary] = existing.suKien;
      const event = anniversary
        ? await tx.suKien.update({ where: { maSuKien: anniversary.maSuKien }, data: data.event })
        : await createAnniversary(tx, member, id, data.event);
      const notes = await handOverEvents(tx, member, death.ngayGioMat, data.event.maNguoiChuTri);
      return { death, event, member, notes };
    })
  );
}

/** Phiếu phúng viếng đã chi cho một người từ ngày mất trở đi; phiếu thăm hỏi lúc còn sống không tính. */
async function findCondolences(db: Db, maThanhVien: string, deathDay: string) {
  const vouchers = await db.phieuChiQuy.findMany({
    where: { maThanhVienNhan: maThanhVien, ngayChi: { gte: deathDay } },
    include: { loaiThuChi: true },
    orderBy: { maPhieuChi: 'asc' },
  });
  return vouchers.filter((row) => isCondolenceReason(row.loaiThuChi));
}

const listVouchers = (vouchers: { maPhieuChi: string; ngayChi: string }[]) =>
  vouchers.map((row) => `${row.maPhieuChi} ngày ${formatDateVn(row.ngayChi)}`).join(', ');

/**
 * Xóa hồ sơ kết thúc: thành viên trở lại "Còn sống", lễ giỗ của người đó mất theo.
 * Đã chi phúng viếng thì phải xóa phiếu chi trước, nếu không sổ quỹ có phiếu viếng người còn sống.
 */
export async function deleteDeath(treeId: string, id: string) {
  return writeLock(() =>
    prisma.$transaction(async (tx) => {
      const { maThanhVien, thanhVien, ngayGioMat } = await requireDeath(tx, treeId, id);
      const condolences = await findCondolences(tx, maThanhVien, ngayGioMat.slice(0, 10));
      if (condolences.length > 0) {
        throw new AppError(
          `Không thể xóa hồ sơ kết thúc của ${thanhVien.hoTen} vì đã chi phúng viếng (phiếu ${listVouchers(condolences)}). Hãy xóa phiếu chi này ở màn hình Thu chi quỹ trước.`,
          409,
          { code: 'CONDOLENCE_EXISTS' }
        );
      }
      await tx.suKien.deleteMany({ where: { maNhanVatChinh: maThanhVien, loaiSuKien: 'Giỗ' } });
      await tx.ketThuc.delete({ where: { maKetThuc: id } });
      const member = await tx.thanhVien.update({
        where: { maThanhVien },
        data: { trangThai: 'Còn sống' },
      });
      return { maKetThuc: id, member };
    })
  );
}
