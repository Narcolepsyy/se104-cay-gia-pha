import { prisma } from '../db/prisma.js';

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
    prisma.chucNang.findMany({ orderBy: [{ nhomMenu: 'asc' }, { maChucNang: 'asc' }] }),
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
    phieuThuQuy,
    phieuChiQuy,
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

export async function exportBackupSnapshot() {
  const database = await getDatabaseSnapshot();
  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: 'giaphaviet-v1',
    database,
  };
}
