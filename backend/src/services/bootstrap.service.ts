import { prisma } from '../db/prisma.js';
import type { AuthContext } from '../middleware/auth.middleware.js';
import { disbursementToJson, receiptToJson } from '../utils/money.js';
import { describeTreeAccess, listFunctions, listManagedTreeIds } from './access.service.js';
import { BACKUP_SCHEMA_VERSION } from './backup.service.js';
import { listParams } from './params.service.js';

export async function getDatabaseSnapshot() {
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
  ] = await Promise.all([
    prisma.cayGiaPha.findMany({ orderBy: { maCayGiaPha: 'asc' } }),
    prisma.thanhVien.findMany({ orderBy: [{ maCayGiaPha: 'asc' }, { doi: 'asc' }, { maThanhVien: 'asc' }] }),
    prisma.loaiQuanHe.findMany({ orderBy: { maLoaiQuanHe: 'asc' } }),
    prisma.queQuan.findMany({ orderBy: { maQueQuan: 'asc' } }),
    prisma.ngheNghiep.findMany({ orderBy: { maNgheNghiep: 'asc' } }),
    prisma.ghiNhanThanhTich.findMany({ orderBy: { ngayPhatSinh: 'desc' } }),
    prisma.loaiThanhTich.findMany({ orderBy: { maLoaiThanhTich: 'asc' } }),
    prisma.ketThuc.findMany({ orderBy: { maKetThuc: 'asc' } }),
    prisma.nguyenNhanMat.findMany({ orderBy: { maNguyenNhan: 'asc' } }),
    prisma.diaDiemMaiTang.findMany({ orderBy: { maDiaDiem: 'asc' } }),
    prisma.baoCaoTangGiam.findMany({ orderBy: [{ maCayGiaPha: 'asc' }, { nam: 'asc' }] }),
    prisma.baoCaoThanhTich.findMany({ orderBy: [{ maCayGiaPha: 'asc' }, { nam: 'asc' }, { maLoaiThanhTich: 'asc' }] }),
    prisma.suKien.findMany({ orderBy: { maSuKien: 'asc' } }),
    prisma.mocTuoiMungTho.findMany({ orderBy: { tuoiMungTho: 'asc' } }),
    prisma.phieuThuQuy.findMany({ orderBy: { ngayThu: 'desc' } }),
    prisma.phieuChiQuy.findMany({ orderBy: { ngayChi: 'desc' } }),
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
  };
}

/** Ảnh chụp dữ liệu đã lọc theo quyền: phần tài khoản không được xem thì trả danh sách rỗng, không trả rồi ẩn ở giao diện. */
export async function getSnapshotFor(auth: AuthContext) {
  const [snapshot, managed, thamSo] = await Promise.all([
    getDatabaseSnapshot(),
    listManagedTreeIds(auth),
    listParams(),
  ]);
  const can = (...codes: string[]) => codes.some((code) => auth.permissions.includes(code));
  const fund = can('quy-dong-ho');
  const accounts = can('tai-khoan');
  const events = can('su-kien', 'ket-thuc');
  const reports = can('bao-cao');
  const ownRole = (row: { maNhomQuyen: string }) => accounts || row.maNhomQuyen === auth.maNhomQuyen;

  return {
    ...snapshot,
    thamSo,
    cayGiaPha: snapshot.cayGiaPha.map((tree) => ({
      ...tree,
      ...describeTreeAccess(auth, managed, tree),
    })),
    phieuThuQuy: fund ? snapshot.phieuThuQuy.filter((row) => managed.has(row.maCayGiaPha)) : [],
    phieuChiQuy: fund ? snapshot.phieuChiQuy.filter((row) => managed.has(row.maCayGiaPha)) : [],
    suKien: events ? snapshot.suKien : [],
    baoCaoTangGiam: reports ? snapshot.baoCaoTangGiam : [],
    baoCaoThanhTich: reports ? snapshot.baoCaoThanhTich : [],
    taiKhoan: accounts
      ? snapshot.taiKhoan
      : snapshot.taiKhoan.filter((row) => row.tenDangNhap === auth.tenDangNhap),
    nhomNguoiDung: snapshot.nhomNguoiDung.filter(ownRole),
    phanQuyen: snapshot.phanQuyen.filter(ownRole),
  };
}

export async function exportBackupSnapshot() {
  const database = await getDatabaseSnapshot();
  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: BACKUP_SCHEMA_VERSION,
    database,
  };
}
