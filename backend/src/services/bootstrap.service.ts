import { prisma } from '../db/prisma.js';
import type { AuthContext } from '../middleware/auth.middleware.js';
import { disbursementToJson, receiptToJson } from '../utils/money.js';
import {
  canViewFund,
  describeTreeAccess,
  hidePrivateDetails,
  hidesLivingDetails,
  isPublicOnly,
  listFunctions,
  listTreeAccess,
} from './access.service.js';
import { BACKUP_SCHEMA_VERSION } from './backup.service.js';
import { listParams } from './params.service.js';
import { listInvitations } from './share.service.js';

/** Không truyền `treeIds` thì lấy toàn bộ (sao lưu); có thì chỉ lấy dữ liệu của các cây đó. */
export async function getDatabaseSnapshot(treeIds?: string[]) {
  const inTrees = treeIds && { maCayGiaPha: { in: treeIds } };
  const ofMembers = inTrees && { thanhVien: inTrees };

  const [
    cayGiaPha,
    thanhVien,
    loaiQuanHe,
    queQuan,
    ngheNghiep,
    ghiNhanThanhTich,
    loaiThanhTich,
    ketThuc,
    nguyenNhanMat,
    diaDiemMaiTang,
    baoCaoTangGiam,
    baoCaoThanhTich,
    suKien,
    mocTuoiMungTho,
    phieuThuQuy,
    phieuChiQuy,
    loaiThuChi,
    taiKhoanRaw,
    nhomNguoiDung,
    chucNangRaw,
    phanQuyen,
    thamSo,
    quyTacXungHo,
    chiaSeCay,
  ] = await Promise.all([
    prisma.cayGiaPha.findMany({ where: inTrees, orderBy: { maCayGiaPha: 'asc' } }),
    prisma.thanhVien.findMany({ where: inTrees, orderBy: [{ maCayGiaPha: 'asc' }, { doi: 'asc' }, { maThanhVien: 'asc' }] }),
    prisma.loaiQuanHe.findMany({ orderBy: { maLoaiQuanHe: 'asc' } }),
    prisma.queQuan.findMany({ orderBy: { maQueQuan: 'asc' } }),
    prisma.ngheNghiep.findMany({ orderBy: { maNgheNghiep: 'asc' } }),
    prisma.ghiNhanThanhTich.findMany({ where: ofMembers, orderBy: { ngayPhatSinh: 'desc' } }),
    prisma.loaiThanhTich.findMany({ orderBy: { maLoaiThanhTich: 'asc' } }),
    prisma.ketThuc.findMany({ where: ofMembers, orderBy: { maKetThuc: 'asc' } }),
    prisma.nguyenNhanMat.findMany({ orderBy: { maNguyenNhan: 'asc' } }),
    prisma.diaDiemMaiTang.findMany({ orderBy: { maDiaDiem: 'asc' } }),
    prisma.baoCaoTangGiam.findMany({ where: inTrees, orderBy: [{ maCayGiaPha: 'asc' }, { nam: 'asc' }] }),
    prisma.baoCaoThanhTich.findMany({ where: inTrees, orderBy: [{ maCayGiaPha: 'asc' }, { nam: 'asc' }, { maLoaiThanhTich: 'asc' }] }),
    prisma.suKien.findMany({ where: inTrees, orderBy: { maSuKien: 'asc' } }),
    prisma.mocTuoiMungTho.findMany({ orderBy: { tuoiMungTho: 'asc' } }),
    prisma.phieuThuQuy.findMany({ where: inTrees, orderBy: { ngayThu: 'desc' } }),
    prisma.phieuChiQuy.findMany({ where: inTrees, orderBy: { ngayChi: 'desc' } }),
    prisma.loaiThuChi.findMany({ orderBy: { maLoaiThuChi: 'asc' } }),
    prisma.taiKhoan.findMany({
      orderBy: [{ ngayTao: 'desc' }, { tenDangNhap: 'asc' }],
      select: {
        tenDangNhap: true,
        maThanhVien: true,
        maNhomQuyen: true,
        ngayTao: true,
        trangThai: true,
        hoTenHienThi: true,
      },
    }),
    prisma.nhomNguoiDung.findMany({ orderBy: { maNhomQuyen: 'asc' } }),
    listFunctions(),
    prisma.phanQuyen.findMany(),
    prisma.thamSo.findMany({ orderBy: { tenThamSo: 'asc' } }),
    prisma.quyTacXungHo.findMany({ orderBy: { maQuyTac: 'asc' } }),
    prisma.chiaSeCay.findMany({ where: inTrees, orderBy: [{ maCayGiaPha: 'asc' }, { tenDangNhap: 'asc' }] }),
  ]);

  const roleOrder = ['NQ_ADMIN', 'NQ_MEMBER', 'NQ_GUEST'];
  const sortedRoles = [...nhomNguoiDung].sort((a, b) => {
    const ia = roleOrder.indexOf(a.maNhomQuyen);
    const ib = roleOrder.indexOf(b.maNhomQuyen);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.maNhomQuyen.localeCompare(b.maNhomQuyen);
  });

  return {
    cayGiaPha,
    thanhVien,
    loaiQuanHe,
    queQuan,
    ngheNghiep,
    ghiNhanThanhTich,
    loaiThanhTich,
    ketThuc,
    nguyenNhanMat,
    diaDiemMaiTang,
    baoCaoTangGiam,
    baoCaoThanhTich,
    suKien,
    mocTuoiMungTho,
    phieuThuQuy: phieuThuQuy.map(receiptToJson),
    phieuChiQuy: phieuChiQuy.map(disbursementToJson),
    loaiThuChi,
    taiKhoan: taiKhoanRaw.map((row) => ({
      ...row,
      matKhauHash: '',
      hoTenHienThi: row.hoTenHienThi ?? undefined,
    })),
    nhomNguoiDung: sortedRoles,
    chucNang: chucNangRaw.map((row) => ({
      ...row,
      bieuMau: row.bieuMau ?? undefined,
    })),
    phanQuyen,
    thamSo,
    quyTacXungHo,
    chiaSeCay,
  };
}

/** Cây công khai của người khác đang được mở. Khách không chỉ định cây nào thì mở cây công khai đầu tiên. */
async function findOpenedPublicTree(auth: AuthContext, treeId?: string) {
  const wanted = treeId
    ? await prisma.cayGiaPha.findFirst({
        where: { maCayGiaPha: treeId, congKhai: true },
        select: { maCayGiaPha: true },
      })
    : null;
  if (wanted || auth.maNhomQuyen !== 'NQ_GUEST') return wanted?.maCayGiaPha;
  const first = await prisma.cayGiaPha.findFirst({
    where: { congKhai: true },
    orderBy: { maCayGiaPha: 'asc' },
    select: { maCayGiaPha: true },
  });
  return first?.maCayGiaPha;
}

/**
 * Ảnh chụp dữ liệu đã lọc theo quyền: chỉ gồm cây được xem, và phần tài khoản không được xem thì trả
 * danh sách rỗng, không trả rồi ẩn ở giao diện.
 */
export async function getSnapshotFor(auth: AuthContext, openTreeId?: string) {
  const access = await listTreeAccess(auth);
  const opened = await findOpenedPublicTree(auth, openTreeId);
  if (opened && !access.has(opened)) access.set(opened, { quyen: 'Công khai', maThanhVien: null });

  const [{ chiaSeCay: _shares, ...snapshot }, thamSo, owners, loiMoi] = await Promise.all([
    getDatabaseSnapshot([...access.keys()]),
    listParams(),
    prisma.cayGiaPha.findMany({
      where: { maCayGiaPha: { in: [...access.keys()] } },
      select: {
        maCayGiaPha: true,
        taiKhoanTao: { select: { tenDangNhap: true, hoTenHienThi: true } },
      },
    }),
    listInvitations(auth.tenDangNhap),
  ]);
  const can = (...codes: string[]) => codes.some((code) => auth.permissions.includes(code));
  const accounts = can('tai-khoan');
  const ownRole = (row: { maNhomQuyen: string }) => accounts || row.maNhomQuyen === auth.maNhomQuyen;
  const ownerName = new Map(
    owners.map((row) => [
      row.maCayGiaPha,
      row.taiKhoanTao.hoTenHienThi ?? row.taiKhoanTao.tenDangNhap,
    ])
  );
  const publicOnly = (row: { maCayGiaPha: string }) => isPublicOnly(access.get(row.maCayGiaPha));
  const hidesLiving = (row: { maCayGiaPha: string }) =>
    hidesLivingDetails(access.get(row.maCayGiaPha));
  /** Phần chỉ dành cho người được mời, và chỉ khi nhóm quyền có chức năng tương ứng. */
  const forMembers = <T extends { maCayGiaPha: string }>(allowed: boolean, rows: T[]) =>
    allowed ? rows.filter((row) => !publicOnly(row)) : [];

  const fund = <T extends { maCayGiaPha: string }>(rows: T[]) =>
    can('quy-dong-ho') ? rows.filter((row) => canViewFund(access.get(row.maCayGiaPha))) : [];

  const database = {
    ...snapshot,
    thamSo,
    cayGiaPha: snapshot.cayGiaPha.map((tree) => ({
      ...tree,
      nguoiTao: publicOnly(tree) ? '' : tree.nguoiTao,
      tenChuCay: ownerName.get(tree.maCayGiaPha) ?? '',
      ...describeTreeAccess(auth, access.get(tree.maCayGiaPha)!),
    })),
    thanhVien: snapshot.thanhVien.map((row) => (hidesLiving(row) ? hidePrivateDetails(row) : row)),
    phieuThuQuy: fund(snapshot.phieuThuQuy),
    phieuChiQuy: fund(snapshot.phieuChiQuy),
    // Mừng thọ cho biết tuổi, tức là năm sinh
    suKien: forMembers(can('su-kien', 'ket-thuc'), snapshot.suKien).filter(
      (row) => row.loaiSuKien !== 'Mừng thọ' || !hidesLiving(row)
    ),
    baoCaoTangGiam: forMembers(can('bao-cao'), snapshot.baoCaoTangGiam),
    baoCaoThanhTich: forMembers(can('bao-cao'), snapshot.baoCaoThanhTich),
    taiKhoan: accounts
      ? snapshot.taiKhoan
      : snapshot.taiKhoan.filter((row) => row.tenDangNhap === auth.tenDangNhap),
    nhomNguoiDung: snapshot.nhomNguoiDung.filter(ownRole),
    phanQuyen: snapshot.phanQuyen.filter(ownRole),
  };
  return { database, loiMoi };
}

export async function exportBackupSnapshot() {
  const database = await getDatabaseSnapshot();
  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: BACKUP_SCHEMA_VERSION,
    database,
  };
}
