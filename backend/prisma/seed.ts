import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding 24-table database for Gia Phả Việt (SE104 Nhóm 16)...');

  const demoPasswordHash = await bcrypt.hash('123456', 10);

  // Clean in reverse FK order for idempotent re-seeding
  await prisma.$transaction([
    prisma.baoCaoThanhTich.deleteMany(),
    prisma.baoCaoTangGiam.deleteMany(),
    prisma.phieuChiQuy.deleteMany(),
    prisma.phieuThuQuy.deleteMany(),
    prisma.suKien.deleteMany(),
    prisma.ketThuc.deleteMany(),
    prisma.ghiNhanThanhTich.deleteMany(),
    prisma.chiaSeCay.deleteMany(),
    prisma.taiKhoan.updateMany({ data: { maThanhVien: null } }),
    prisma.thanhVien.updateMany({
      data: { maThanhVienCu: null, maCha: null, maMe: null },
    }),
    prisma.thanhVien.deleteMany(),
    prisma.cayGiaPha.deleteMany(),
    prisma.taiKhoan.deleteMany(),
    prisma.phanQuyen.deleteMany(),
    prisma.chucNang.deleteMany(),
    prisma.nhomNguoiDung.deleteMany(),
    prisma.loaiThuChi.deleteMany(),
    prisma.mocTuoiMungTho.deleteMany(),
    prisma.diaDiemMaiTang.deleteMany(),
    prisma.nguyenNhanMat.deleteMany(),
    prisma.loaiThanhTich.deleteMany(),
    prisma.ngheNghiep.deleteMany(),
    prisma.queQuan.deleteMany(),
    prisma.loaiQuanHe.deleteMany(),
    prisma.thamSo.deleteMany(),
    prisma.quyTacXungHo.deleteMany(),
  ]);

  // 3. LOAIQUANHE
  await prisma.loaiQuanHe.createMany({
    data: [
      { maLoaiQuanHe: 'LQH01', tenLoaiQuanHe: 'Con' },
      { maLoaiQuanHe: 'LQH02', tenLoaiQuanHe: 'Vợ/Chồng' },
    ],
  });

  // 4. QUEQUAN
  await prisma.queQuan.createMany({
    data: [
      { maQueQuan: 'QQ01', tenQueQuan: 'Hà Nội' },
      { maQueQuan: 'QQ02', tenQueQuan: 'Nam Định' },
      { maQueQuan: 'QQ03', tenQueQuan: 'Thừa Thiên Huế' },
      { maQueQuan: 'QQ04', tenQueQuan: 'TP. Hồ Chí Minh' },
    ],
  });

  // 5. NGHENGHIEP
  await prisma.ngheNghiep.createMany({
    data: [
      { maNgheNghiep: 'NN01', tenNgheNghiep: 'Nông nghiệp' },
      { maNgheNghiep: 'NN02', tenNgheNghiep: 'Giáo viên / Giảng viên' },
      { maNgheNghiep: 'NN03', tenNgheNghiep: 'Bác sĩ / Y tế' },
      { maNgheNghiep: 'NN04', tenNgheNghiep: 'Kỹ sư Công nghệ thông tin' },
      { maNgheNghiep: 'NN05', tenNgheNghiep: 'Kỹ sư Xây dựng' },
      { maNgheNghiep: 'NN06', tenNgheNghiep: 'Kinh doanh / Thương mại' },
      { maNgheNghiep: 'NN07', tenNgheNghiep: 'Cán bộ / Công chức nhà nước' },
      { maNgheNghiep: 'NN08', tenNgheNghiep: 'Kế toán / Tài chính' },
      { maNgheNghiep: 'NN09', tenNgheNghiep: 'Luật sư / Pháp chế' },
      { maNgheNghiep: 'NN10', tenNgheNghiep: 'Kiến trúc sư' },
      { maNgheNghiep: 'NN11', tenNgheNghiep: 'Công nhân / Kỹ thuật viên' },
      { maNgheNghiep: 'NN12', tenNgheNghiep: 'Quân nhân / Công an' },
      { maNgheNghiep: 'NN13', tenNgheNghiep: 'Học sinh / Sinh viên' },
      { maNgheNghiep: 'NN14', tenNgheNghiep: 'Nội trợ' },
      { maNgheNghiep: 'NN15', tenNgheNghiep: 'Nghỉ hưu / Khác' },
    ],
  });

  // 7. LOAITHANHTICH
  await prisma.loaiThanhTich.createMany({
    data: [
      { maLoaiThanhTich: 'LTT01', tenLoaiThanhTich: 'Học sinh Giỏi cấp Huyện / Quận', dinhMucKhenThuong: 500000 },
      { maLoaiThanhTich: 'LTT02', tenLoaiThanhTich: 'Học sinh Giỏi cấp Tỉnh / Thành phố', dinhMucKhenThuong: 1500000 },
      { maLoaiThanhTich: 'LTT03', tenLoaiThanhTich: 'Giải Học sinh Giỏi Quốc gia', dinhMucKhenThuong: 5000000 },
      { maLoaiThanhTich: 'LTT04', tenLoaiThanhTich: 'Đỗ Đại học công lập', dinhMucKhenThuong: 2000000 },
      { maLoaiThanhTich: 'LTT05', tenLoaiThanhTich: 'Tốt nghiệp Đại học loại Giỏi / Xuất sắc', dinhMucKhenThuong: 2500000 },
      { maLoaiThanhTich: 'LTT06', tenLoaiThanhTich: 'Học vị Thạc sĩ', dinhMucKhenThuong: 3000000 },
      { maLoaiThanhTich: 'LTT07', tenLoaiThanhTich: 'Học vị Tiến sĩ', dinhMucKhenThuong: 5000000 },
      { maLoaiThanhTich: 'LTT08', tenLoaiThanhTich: 'Bằng khen Lao động giỏi / Chiến sĩ thi đua', dinhMucKhenThuong: 1500000 },
      { maLoaiThanhTich: 'LTT09', tenLoaiThanhTich: 'Giải thưởng Văn hóa – Nghệ thuật – Thể thao', dinhMucKhenThuong: 1000000 },
      { maLoaiThanhTich: 'LTT10', tenLoaiThanhTich: 'Đóng góp xuất sắc cho dòng họ & cộng đồng', dinhMucKhenThuong: 2000000 },
    ],
  });

  // 9. NGUYENNHANMAT
  await prisma.nguyenNhanMat.createMany({
    data: [
      { maNguyenNhan: 'NNM01', tenNguyenNhan: 'Tuổi cao sức yếu (Thọ chung chính tẩm)' },
      { maNguyenNhan: 'NNM02', tenNguyenNhan: 'Bệnh tim mạch' },
      { maNguyenNhan: 'NNM03', tenNguyenNhan: 'Đột quỵ / Tai biến mạch máu não' },
      { maNguyenNhan: 'NNM04', tenNguyenNhan: 'Bệnh ung thư' },
      { maNguyenNhan: 'NNM05', tenNguyenNhan: 'Bệnh hô hấp mãn tính' },
      { maNguyenNhan: 'NNM06', tenNguyenNhan: 'Bệnh tiểu đường & biến chứng' },
      { maNguyenNhan: 'NNM07', tenNguyenNhan: 'Bệnh gan / thận' },
      { maNguyenNhan: 'NNM08', tenNguyenNhan: 'Tai nạn giao thông' },
      { maNguyenNhan: 'NNM09', tenNguyenNhan: 'Tai nạn lao động / sinh hoạt' },
      { maNguyenNhan: 'NNM10', tenNguyenNhan: 'Hy sinh trong chiến tranh / công vụ' },
      { maNguyenNhan: 'NNM11', tenNguyenNhan: 'Dịch bệnh' },
      { maNguyenNhan: 'NNM12', tenNguyenNhan: 'Nguyên nhân khác' },
    ],
  });

  // 10. DIADIEMMAITANG
  await prisma.diaDiemMaiTang.createMany({
    data: [
      { maDiaDiem: 'DD01', tenDiaDiem: 'Nghĩa trang dòng họ Đông Ngạc, Hà Nội' },
      { maDiaDiem: 'DD02', tenDiaDiem: 'Công viên Nghĩa trang Lạc Hồng Viên' },
      { maDiaDiem: 'DD03', tenDiaDiem: 'Hoa viên Nghĩa trang Bình Dương' },
    ],
  });

  // 14. MOCTUOIMUNGTHO
  await prisma.mocTuoiMungTho.createMany({
    data: [
      { maMocTuoi: 'MT01', tuoiMungTho: 70, danhHieuMungTho: 'Hạ thọ (Thất tuần)' },
      { maMocTuoi: 'MT02', tuoiMungTho: 80, danhHieuMungTho: 'Trung thọ (Bát tuần)' },
      { maMocTuoi: 'MT03', tuoiMungTho: 90, danhHieuMungTho: 'Thượng thọ (Cửu tuần)' },
      { maMocTuoi: 'MT04', tuoiMungTho: 100, danhHieuMungTho: 'Đại thọ (Bách tuế)' },
    ],
  });

  // 17. LOAITHUCHI
  await prisma.loaiThuChi.createMany({
    data: [
      { maLoaiThuChi: 'LTC01', tenLoaiThuChi: 'Đóng góp Quỹ Khuyến học', phanLoai: 'Thu' },
      { maLoaiThuChi: 'LTC02', tenLoaiThuChi: 'Công đức tu bổ Từ đường', phanLoai: 'Thu' },
      { maLoaiThuChi: 'LTC03', tenLoaiThuChi: 'Đóng góp Quỹ chung dòng họ', phanLoai: 'Thu' },
      { maLoaiThuChi: 'LTC04', tenLoaiThuChi: 'Khen thưởng thành tích khuyến học', phanLoai: 'Chi' },
      { maLoaiThuChi: 'LTC05', tenLoaiThuChi: 'Phúng viếng & thăm hỏi hiếu hỷ', phanLoai: 'Chi' },
      { maLoaiThuChi: 'LTC06', tenLoaiThuChi: 'Chi tổ chức lễ giỗ tổ & mừng thọ', phanLoai: 'Chi' },
    ],
  });

  // 19. NHOMNGUOIDUNG
  await prisma.nhomNguoiDung.createMany({
    data: [
      {
        maNhomQuyen: 'NQ_ADMIN',
        tenNhomQuyen: 'Quản trị hệ thống',
        moTa: 'Trưởng tộc / Quản trị viên: Toàn quyền quản lý phả hệ, thành viên, quỹ, sự kiện, thiết lập danh mục và phân quyền – sao lưu dữ liệu.',
      },
      {
        maNhomQuyen: 'NQ_MEMBER',
        tenNhomQuyen: 'Thành viên dòng họ',
        moTa: 'Thành viên đã xác thực: Xem phả đồ, tra cứu thành viên, xem lịch giỗ & mừng thọ, theo dõi sổ quỹ, báo cáo và tra cứu xưng hô.',
      },
      {
        maNhomQuyen: 'NQ_GUEST',
        tenNhomQuyen: 'Khách tra cứu',
        moTa: 'Chế độ chỉ xem công khai: Xem phả đồ tổng quan, danh sách thành viên, tra cứu quan hệ xưng hô và danh sách phả hệ.',
      },
    ],
  });

  // 20. CHUCNANG
  await prisma.chucNang.createMany({
    data: [
      { maChucNang: 'dashboard', tenChucNang: 'Phả đồ trực quan & Tổng quan', tenManHinhTuongUng: 'Phả đồ trực quan', nhomMenu: 'tong-quan' },
      { maChucNang: 'da-pha-he', tenChucNang: 'Quản lý đa phả hệ', tenManHinhTuongUng: 'Quản lý đa phả hệ', bieuMau: 'BM10', nhomMenu: 'tong-quan' },
      { maChucNang: 'tiep-nhan', tenChucNang: 'Tiếp nhận thành viên', tenManHinhTuongUng: 'Tiếp nhận thành viên', bieuMau: 'BM1', nhomMenu: 'ho-so' },
      { maChucNang: 'thanh-tich', tenChucNang: 'Ghi nhận thành tích', tenManHinhTuongUng: 'Ghi nhận thành tích', bieuMau: 'BM2', nhomMenu: 'ho-so' },
      { maChucNang: 'ket-thuc', tenChucNang: 'Ghi nhận kết thúc', tenManHinhTuongUng: 'Ghi nhận kết thúc', bieuMau: 'BM4', nhomMenu: 'ho-so' },
      { maChucNang: 'su-kien', tenChucNang: 'Lịch giỗ ÂL & Mừng thọ', tenManHinhTuongUng: 'Lịch giỗ & Mừng thọ', bieuMau: 'BM7', nhomMenu: 'van-hoa-quy' },
      { maChucNang: 'quy-dong-ho', tenChucNang: 'Thu chi quỹ dòng họ', tenManHinhTuongUng: 'Thu chi quỹ dòng họ', bieuMau: 'BM8', nhomMenu: 'van-hoa-quy' },
      { maChucNang: 'tra-cuu', tenChucNang: 'Tra cứu thành viên', tenManHinhTuongUng: 'Tra cứu thành viên', bieuMau: 'BM3', nhomMenu: 'tra-cuu' },
      { maChucNang: 'xung-ho', tenChucNang: 'Tra cứu quan hệ & xưng hô', tenManHinhTuongUng: 'Tra cứu quan hệ & xưng hô', bieuMau: 'BM9', nhomMenu: 'tra-cuu' },
      { maChucNang: 'bao-cao', tenChucNang: 'Lập báo cáo năm', tenManHinhTuongUng: 'Báo cáo thống kê năm', bieuMau: 'BM5', nhomMenu: 'tra-cuu' },
      { maChucNang: 'quy-dinh', tenChucNang: 'Danh mục & quy định', tenManHinhTuongUng: 'Thiết lập danh mục & quy định', bieuMau: 'QĐ6', nhomMenu: 'quan-tri' },
      { maChucNang: 'tai-khoan', tenChucNang: 'Tài khoản & phân quyền', tenManHinhTuongUng: 'Tài khoản & phân quyền', bieuMau: 'BM11', nhomMenu: 'quan-tri' },
    ],
  });

  // 21. PHANQUYEN
  const adminScreens = [
    'dashboard', 'da-pha-he', 'tiep-nhan', 'thanh-tich', 'ket-thuc', 'su-kien',
    'quy-dong-ho', 'tra-cuu', 'xung-ho', 'bao-cao', 'quy-dinh', 'tai-khoan',
  ];
  const memberScreens = [
    'dashboard', 'da-pha-he', 'tiep-nhan', 'thanh-tich', 'ket-thuc', 'su-kien', 'quy-dong-ho', 'tra-cuu', 'xung-ho', 'bao-cao',
  ];
  const guestScreens = ['dashboard', 'da-pha-he', 'tra-cuu', 'xung-ho'];

  await prisma.phanQuyen.createMany({
    data: [
      ...adminScreens.map((maChucNang) => ({ maNhomQuyen: 'NQ_ADMIN', maChucNang })),
      ...memberScreens.map((maChucNang) => ({ maNhomQuyen: 'NQ_MEMBER', maChucNang })),
      ...guestScreens.map((maChucNang) => ({ maNhomQuyen: 'NQ_GUEST', maChucNang })),
    ],
  });

  // 22. THAMSO
  await prisma.thamSo.createMany({
    data: [
      {
        tenThamSo: 'SoNgayNhacGioTruoc',
        giaTri: 7,
        moTa: 'Số ngày cảnh báo nhắc giỗ âm lịch trước khi đến ngày cúng (mặc định 7 ngày)',
      },
      {
        tenThamSo: 'DinhMucPhungVieng',
        giaTri: 2000000,
        moTa: 'Định mức chi phúng viếng mặc định từ quỹ dòng họ (VND)',
      },
      {
        tenThamSo: 'SoCayGiaPhaToiDa',
        giaTri: 20,
        moTa: 'Số cây gia phả tối đa mỗi tài khoản được tạo',
      },
      {
        tenThamSo: 'TuoiLamChaMeToiThieu',
        giaTri: 16,
        moTa: 'Tuổi tối thiểu của cha, mẹ khi sinh con',
      },
      {
        tenThamSo: 'TuoiKetHonToiThieu',
        giaTri: 16,
        moTa: 'Tuổi tối thiểu của hai vợ chồng vào ngày kết hôn',
      },
    ],
  });

  // 23. QUYTACXUNGHO
  await prisma.quyTacXungHo.createMany({
    data: [
      { maQuyTac: 'QT01', nhanhQuanHe: 'Trực hệ', khoangCachDoi: -3, gioiTinh: 'Nam', danhXung: 'Cụ ông' },
      { maQuyTac: 'QT02', nhanhQuanHe: 'Trực hệ', khoangCachDoi: -3, gioiTinh: 'Nữ', danhXung: 'Cụ bà' },
      { maQuyTac: 'QT03', nhanhQuanHe: 'Trực hệ', khoangCachDoi: -2, gioiTinh: 'Nam', danhXung: 'Ông nội' },
      { maQuyTac: 'QT04', nhanhQuanHe: 'Trực hệ', khoangCachDoi: -2, gioiTinh: 'Nữ', danhXung: 'Bà nội' },
      { maQuyTac: 'QT05', nhanhQuanHe: 'Trực hệ', khoangCachDoi: -1, gioiTinh: 'Nam', danhXung: 'Cha (Bố)' },
      { maQuyTac: 'QT06', nhanhQuanHe: 'Trực hệ', khoangCachDoi: -1, gioiTinh: 'Nữ', danhXung: 'Mẹ' },
      { maQuyTac: 'QT07', nhanhQuanHe: 'Trực hệ', khoangCachDoi: 1, gioiTinh: 'Nam', danhXung: 'Con trai' },
      { maQuyTac: 'QT08', nhanhQuanHe: 'Trực hệ', khoangCachDoi: 1, gioiTinh: 'Nữ', danhXung: 'Con gái' },
      { maQuyTac: 'QT09', nhanhQuanHe: 'Trực hệ', khoangCachDoi: 2, gioiTinh: 'Nam', danhXung: 'Cháu trai' },
      { maQuyTac: 'QT10', nhanhQuanHe: 'Trực hệ', khoangCachDoi: 2, gioiTinh: 'Nữ', danhXung: 'Cháu gái' },
      { maQuyTac: 'QT11', nhanhQuanHe: 'Ngang hàng Nội', khoangCachDoi: -1, gioiTinh: 'Nam', danhXung: 'Bác / Chú' },
      { maQuyTac: 'QT12', nhanhQuanHe: 'Ngang hàng Nội', khoangCachDoi: -1, gioiTinh: 'Nữ', danhXung: 'Bác gái / Cô' },
      { maQuyTac: 'QT13', nhanhQuanHe: 'Ngang hàng Ngoại', khoangCachDoi: -1, gioiTinh: 'Nam', danhXung: 'Cậu' },
      { maQuyTac: 'QT14', nhanhQuanHe: 'Ngang hàng Ngoại', khoangCachDoi: -1, gioiTinh: 'Nữ', danhXung: 'Dì' },
      { maQuyTac: 'QT15', nhanhQuanHe: 'Ngang hàng Nội', khoangCachDoi: 0, gioiTinh: 'Nam', danhXung: 'Anh / Em họ' },
      { maQuyTac: 'QT16', nhanhQuanHe: 'Ngang hàng Nội', khoangCachDoi: 0, gioiTinh: 'Nữ', danhXung: 'Chị / Em họ' },
      { maQuyTac: 'QT17', nhanhQuanHe: 'Vợ/Chồng', khoangCachDoi: 0, gioiTinh: 'Nam', danhXung: 'Chồng' },
      { maQuyTac: 'QT18', nhanhQuanHe: 'Vợ/Chồng', khoangCachDoi: 0, gioiTinh: 'Nữ', danhXung: 'Vợ' },
      { maQuyTac: 'QT19', nhanhQuanHe: 'Dâu/Rể', khoangCachDoi: 1, gioiTinh: 'Nam', danhXung: 'Con rể' },
      { maQuyTac: 'QT20', nhanhQuanHe: 'Dâu/Rể', khoangCachDoi: 1, gioiTinh: 'Nữ', danhXung: 'Con dâu' },
    ],
  });

  // 18. TAIKHOAN (insert without maThanhVien first to satisfy circular FK with CAYGIAPHA/THANHVIEN)
  await prisma.taiKhoan.createMany({
    data: [
      {
        tenDangNhap: 'admin',
        matKhauHash: demoPasswordHash,
        maThanhVien: null,
        maNhomQuyen: 'NQ_ADMIN',
        ngayTao: '2024-02-15',
        trangThai: 'Kích hoạt',
        hoTenHienThi: 'Nguyễn Minh An (Trưởng ban quản trị)',
      },
      {
        tenDangNhap: 'thuquy_lan',
        matKhauHash: demoPasswordHash,
        maThanhVien: null,
        maNhomQuyen: 'NQ_ADMIN',
        ngayTao: '2024-03-01',
        trangThai: 'Kích hoạt',
        hoTenHienThi: 'Trần Thị Ngọc Lan (Thủ quỹ)',
      },
      {
        tenDangNhap: 'thanhvien_hung',
        matKhauHash: demoPasswordHash,
        maThanhVien: null,
        maNhomQuyen: 'NQ_MEMBER',
        ngayTao: '2024-09-12',
        trangThai: 'Kích hoạt',
        hoTenHienThi: 'Nguyễn Gia Hưng (Thành viên Đời 4)',
      },
      {
        tenDangNhap: 'khach_xem',
        matKhauHash: demoPasswordHash,
        maThanhVien: null,
        maNhomQuyen: 'NQ_GUEST',
        ngayTao: '2025-01-10',
        trangThai: 'Kích hoạt',
        hoTenHienThi: 'Khách tra cứu công khai',
      },
      {
        tenDangNhap: 'baoquoc_locked',
        matKhauHash: demoPasswordHash,
        maThanhVien: null,
        maNhomQuyen: 'NQ_MEMBER',
        ngayTao: '2025-05-01',
        trangThai: 'Khóa',
        hoTenHienThi: 'Nguyễn Quốc Bảo (Đang tạm khóa)',
      },
    ],
  });

  // 1. CAYGIAPHA
  await prisma.cayGiaPha.createMany({
    data: [
      {
        maCayGiaPha: 'CGP01',
        tenCayGiaPha: 'Nguyễn Tộc – Chi Đông Ngạc',
        loaiCay: 'Họ Nội',
        nguoiTao: 'admin',
        ngayTao: '2024-02-15',
        congKhai: true,
        moTaLoiBat:
          'Dòng họ Nguyễn chi Đông Ngạc (Bắc Từ Liêm, Hà Nội) truyền đời hiếu học, lấy chữ Nhân – Hiếu – Nghĩa làm gốc. Con cháu từ đời Thủy tổ Nguyễn Văn Tổ lập nghiệp từ đầu thế kỷ XX, nay tỏa đi khắp mọi miền đất nước nhưng vẫn giữ nếp giỗ tổ và quỹ khuyến học hằng năm.',
      },
      {
        maCayGiaPha: 'CGP02',
        tenCayGiaPha: 'Trần Tộc – Chi Nam Định',
        loaiCay: 'Họ Ngoại',
        nguoiTao: 'admin',
        ngayTao: '2025-01-20',
        moTaLoiBat:
          'Chi họ ngoại gốc Thành Nam (Nam Định), nổi tiếng với truyền thống sư phạm và y đức. Sổ gia phả số hóa từ năm 2025 nhằm kết nối các thế hệ con cháu nội ngoại hai miền Bắc – Nam.',
      },
    ],
  });

  // 2. THANHVIEN (ordered sequentially so self-referencing FKs resolve cleanly)
  const members = [
    // CGP01 - Đời 1
    { maThanhVien: 'TV001', maCayGiaPha: 'CGP01', maThanhVienCu: null, maLoaiQuanHe: null, maCha: null, maMe: null, ngayPhatSinh: '1920-02-10', hoTen: 'Nguyễn Văn Tổ', gioiTinh: 'Nam', ngayGioSinh: '1920-02-10T06:00', maQueQuan: 'QQ01', maNgheNghiep: 'NN01', diaChi: 'Làng Đông Ngạc, Bắc Từ Liêm, Hà Nội', doi: 1, trangThai: 'Đã mất' },
    { maThanhVien: 'TV002', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV001', maLoaiQuanHe: 'LQH02', maCha: null, maMe: null, ngayPhatSinh: '1942-11-18', hoTen: 'Phạm Thị Cúc', gioiTinh: 'Nữ', ngayGioSinh: '1923-05-14T09:30', maQueQuan: 'QQ01', maNgheNghiep: 'NN14', diaChi: 'Làng Đông Ngạc, Bắc Từ Liêm, Hà Nội', doi: 1, trangThai: 'Đã mất' },
    // CGP01 - Đời 2
    { maThanhVien: 'TV003', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV001', maLoaiQuanHe: 'LQH01', maCha: 'TV001', maMe: 'TV002', ngayPhatSinh: '1946-03-15', hoTen: 'Nguyễn Văn Trưởng', gioiTinh: 'Nam', ngayGioSinh: '1946-03-15T07:15', maQueQuan: 'QQ01', maNgheNghiep: 'NN02', diaChi: 'Số 18 Phố Kẻ Vẽ, Đông Ngạc, Hà Nội', doi: 2, trangThai: 'Còn sống' },
    { maThanhVien: 'TV004', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV003', maLoaiQuanHe: 'LQH02', maCha: null, maMe: null, ngayPhatSinh: '1973-12-08', hoTen: 'Lê Thị Mai', gioiTinh: 'Nữ', ngayGioSinh: '1956-06-20T10:00', maQueQuan: 'QQ02', maNgheNghiep: 'NN15', diaChi: 'Số 18 Phố Kẻ Vẽ, Đông Ngạc, Hà Nội', doi: 2, trangThai: 'Còn sống' },
    { maThanhVien: 'TV005', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV001', maLoaiQuanHe: 'LQH01', maCha: 'TV001', maMe: 'TV002', ngayPhatSinh: '1950-07-22', hoTen: 'Nguyễn Văn Thứ', gioiTinh: 'Nam', ngayGioSinh: '1950-07-22T15:40', maQueQuan: 'QQ01', maNgheNghiep: 'NN05', diaChi: 'Phường Cổ Nhuế, Bắc Từ Liêm, Hà Nội', doi: 2, trangThai: 'Đã mất' },
    { maThanhVien: 'TV006', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV005', maLoaiQuanHe: 'LQH02', maCha: null, maMe: null, ngayPhatSinh: '1978-02-14', hoTen: 'Hoàng Thị Lan', gioiTinh: 'Nữ', ngayGioSinh: '1956-09-12T11:20', maQueQuan: 'QQ01', maNgheNghiep: 'NN08', diaChi: 'Phường Cổ Nhuế, Bắc Từ Liêm, Hà Nội', doi: 2, trangThai: 'Còn sống' },
    { maThanhVien: 'TV007', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV001', maLoaiQuanHe: 'LQH01', maCha: 'TV001', maMe: 'TV002', ngayPhatSinh: '1954-10-03', hoTen: 'Nguyễn Thị Xuân', gioiTinh: 'Nữ', ngayGioSinh: '1954-10-03T04:50', maQueQuan: 'QQ01', maNgheNghiep: 'NN03', diaChi: 'Quận 3, TP. Hồ Chí Minh', doi: 2, trangThai: 'Còn sống' },
    { maThanhVien: 'TV008', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV007', maLoaiQuanHe: 'LQH02', maCha: null, maMe: null, ngayPhatSinh: '1979-05-19', hoTen: 'Đỗ Mạnh Hùng', gioiTinh: 'Nam', ngayGioSinh: '1952-04-11T08:00', maQueQuan: 'QQ03', maNgheNghiep: 'NN02', diaChi: 'Quận 3, TP. Hồ Chí Minh', doi: 2, trangThai: 'Còn sống' },
    // CGP01 - Đời 3
    { maThanhVien: 'TV009', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV003', maLoaiQuanHe: 'LQH01', maCha: 'TV003', maMe: 'TV004', ngayPhatSinh: '1975-05-12', hoTen: 'Nguyễn Minh An', gioiTinh: 'Nam', ngayGioSinh: '1975-05-12T08:30', maQueQuan: 'QQ01', maNgheNghiep: 'NN04', diaChi: '124 Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh', doi: 3, trangThai: 'Còn sống' },
    { maThanhVien: 'TV010', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV009', maLoaiQuanHe: 'LQH02', maCha: null, maMe: null, ngayPhatSinh: '2001-11-24', hoTen: 'Trần Thị Ngọc Lan', gioiTinh: 'Nữ', ngayGioSinh: '1978-08-20T14:15', maQueQuan: 'QQ02', maNgheNghiep: 'NN08', diaChi: '124 Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh', doi: 3, trangThai: 'Còn sống' },
    { maThanhVien: 'TV011', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV003', maLoaiQuanHe: 'LQH01', maCha: 'TV003', maMe: 'TV004', ngayPhatSinh: '1979-09-18', hoTen: 'Nguyễn Thị Bình', gioiTinh: 'Nữ', ngayGioSinh: '1979-09-18T19:00', maQueQuan: 'QQ01', maNgheNghiep: 'NN03', diaChi: 'Cầu Giấy, Hà Nội', doi: 3, trangThai: 'Còn sống' },
    { maThanhVien: 'TV012', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV005', maLoaiQuanHe: 'LQH01', maCha: 'TV005', maMe: 'TV006', ngayPhatSinh: '1982-01-25', hoTen: 'Nguyễn Quốc Bảo', gioiTinh: 'Nam', ngayGioSinh: '1982-01-25T06:45', maQueQuan: 'QQ01', maNgheNghiep: 'NN06', diaChi: 'Tây Hồ, Hà Nội', doi: 3, trangThai: 'Còn sống' },
    { maThanhVien: 'TV013', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV012', maLoaiQuanHe: 'LQH02', maCha: null, maMe: null, ngayPhatSinh: '2010-10-10', hoTen: 'Vũ Thu Hà', gioiTinh: 'Nữ', ngayGioSinh: '1985-03-19T12:10', maQueQuan: 'QQ01', maNgheNghiep: 'NN10', diaChi: 'Tây Hồ, Hà Nội', doi: 3, trangThai: 'Còn sống' },
    { maThanhVien: 'TV014', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV007', maLoaiQuanHe: 'LQH01', maCha: 'TV008', maMe: 'TV007', ngayPhatSinh: '1983-06-14', hoTen: 'Đỗ Minh Quân', gioiTinh: 'Nam', ngayGioSinh: '1983-06-14T09:15', maQueQuan: 'QQ03', maNgheNghiep: 'NN09', diaChi: 'TP. Thủ Đức, TP. Hồ Chí Minh', doi: 3, trangThai: 'Còn sống' },
    // CGP01 - Đời 4
    { maThanhVien: 'TV015', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV009', maLoaiQuanHe: 'LQH01', maCha: 'TV009', maMe: 'TV010', ngayPhatSinh: '2004-09-04', hoTen: 'Nguyễn Gia Hưng', gioiTinh: 'Nam', ngayGioSinh: '2004-09-04T11:30', maQueQuan: 'QQ01', maNgheNghiep: 'NN13', diaChi: '124 Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh', doi: 4, trangThai: 'Còn sống' },
    { maThanhVien: 'TV016', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV009', maLoaiQuanHe: 'LQH01', maCha: 'TV009', maMe: 'TV010', ngayPhatSinh: '2008-04-16', hoTen: 'Nguyễn Khánh Linh', gioiTinh: 'Nữ', ngayGioSinh: '2008-04-16T07:20', maQueQuan: 'QQ04', maNgheNghiep: 'NN13', diaChi: '124 Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh', doi: 4, trangThai: 'Còn sống' },
    { maThanhVien: 'TV017', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV012', maLoaiQuanHe: 'LQH01', maCha: 'TV012', maMe: 'TV013', ngayPhatSinh: '2012-11-08', hoTen: 'Nguyễn Minh Khôi', gioiTinh: 'Nam', ngayGioSinh: '2012-11-08T16:05', maQueQuan: 'QQ01', maNgheNghiep: 'NN13', diaChi: 'Tây Hồ, Hà Nội', doi: 4, trangThai: 'Còn sống' },
    { maThanhVien: 'TV018', maCayGiaPha: 'CGP01', maThanhVienCu: 'TV012', maLoaiQuanHe: 'LQH01', maCha: 'TV012', maMe: 'TV013', ngayPhatSinh: '2023-08-21', hoTen: 'Nguyễn Bảo Châu', gioiTinh: 'Nữ', ngayGioSinh: '2023-08-21T09:50', maQueQuan: 'QQ01', maNgheNghiep: 'NN13', diaChi: 'Tây Hồ, Hà Nội', doi: 4, trangThai: 'Còn sống' },
    // CGP02
    { maThanhVien: 'TV019', maCayGiaPha: 'CGP02', maThanhVienCu: null, maLoaiQuanHe: null, maCha: null, maMe: null, ngayPhatSinh: '1932-04-12', hoTen: 'Trần Đức Thiện', gioiTinh: 'Nam', ngayGioSinh: '1932-04-12T05:30', maQueQuan: 'QQ02', maNgheNghiep: 'NN02', diaChi: 'TP. Nam Định, Tỉnh Nam Định', doi: 1, trangThai: 'Đã mất' },
    { maThanhVien: 'TV020', maCayGiaPha: 'CGP02', maThanhVienCu: 'TV019', maLoaiQuanHe: 'LQH02', maCha: null, maMe: null, ngayPhatSinh: '1955-01-20', hoTen: 'Bùi Thị Hạnh', gioiTinh: 'Nữ', ngayGioSinh: '1936-03-08T10:00', maQueQuan: 'QQ02', maNgheNghiep: 'NN02', diaChi: 'TP. Nam Định, Tỉnh Nam Định', doi: 1, trangThai: 'Còn sống' },
    { maThanhVien: 'TV021', maCayGiaPha: 'CGP02', maThanhVienCu: 'TV019', maLoaiQuanHe: 'LQH01', maCha: 'TV019', maMe: 'TV020', ngayPhatSinh: '1958-09-14', hoTen: 'Trần Quang Vinh', gioiTinh: 'Nam', ngayGioSinh: '1958-09-14T13:20', maQueQuan: 'QQ02', maNgheNghiep: 'NN03', diaChi: 'Hai Bà Trưng, Hà Nội', doi: 2, trangThai: 'Còn sống' },
    { maThanhVien: 'TV022', maCayGiaPha: 'CGP02', maThanhVienCu: 'TV021', maLoaiQuanHe: 'LQH02', maCha: null, maMe: null, ngayPhatSinh: '1983-10-15', hoTen: 'Đặng Thị Thu', gioiTinh: 'Nữ', ngayGioSinh: '1961-12-01T08:40', maQueQuan: 'QQ01', maNgheNghiep: 'NN08', diaChi: 'Hai Bà Trưng, Hà Nội', doi: 2, trangThai: 'Còn sống' },
    { maThanhVien: 'TV023', maCayGiaPha: 'CGP02', maThanhVienCu: 'TV021', maLoaiQuanHe: 'LQH01', maCha: 'TV021', maMe: 'TV022', ngayPhatSinh: '1986-07-09', hoTen: 'Trần Hoàng Nam', gioiTinh: 'Nam', ngayGioSinh: '1986-07-09T11:00', maQueQuan: 'QQ02', maNgheNghiep: 'NN04', diaChi: 'Quận 1, TP. Hồ Chí Minh', doi: 3, trangThai: 'Còn sống' },
  ];

  for (const m of members) {
    await prisma.thanhVien.create({ data: m });
  }

  // Link TAIKHOAN.maThanhVien (QĐ11)
  await Promise.all([
    prisma.taiKhoan.update({ where: { tenDangNhap: 'admin' }, data: { maThanhVien: 'TV009' } }),
    prisma.taiKhoan.update({ where: { tenDangNhap: 'thuquy_lan' }, data: { maThanhVien: 'TV010' } }),
    prisma.taiKhoan.update({ where: { tenDangNhap: 'thanhvien_hung' }, data: { maThanhVien: 'TV015' } }),
    prisma.taiKhoan.update({ where: { tenDangNhap: 'baoquoc_locked' }, data: { maThanhVien: 'TV012' } }),
  ]);

  // 24. CHIASECAY: một lời mời đang chờ để thử đồng ý hoặc từ chối
  await prisma.chiaSeCay.create({
    data: { maCayGiaPha: 'CGP02', tenDangNhap: 'thanhvien_hung', quyen: 'Xem', ngayMoi: '2026-12-26' },
  });

  // 6. GHINHANTHANHTICH
  const achievements = [
    { maGhiNhan: 'TT001', maThanhVien: 'TV015', maLoaiThanhTich: 'LTT02', ngayPhatSinh: '2022-04-15', noiDungThanhTich: 'Giải Nhì Học sinh Giỏi môn Tin học cấp Thành phố' },
    { maGhiNhan: 'TT002', maThanhVien: 'TV015', maLoaiThanhTich: 'LTT04', ngayPhatSinh: '2022-09-10', noiDungThanhTich: 'Trúng tuyển ngành Kỹ thuật Phần mềm – Trường ĐH Bách Khoa TP.HCM' },
    { maGhiNhan: 'TT003', maThanhVien: 'TV016', maLoaiThanhTich: 'LTT02', ngayPhatSinh: '2024-05-20', noiDungThanhTich: 'Giải Nhất Học sinh Giỏi môn Ngữ văn cấp Thành phố' },
    { maGhiNhan: 'TT004', maThanhVien: 'TV011', maLoaiThanhTich: 'LTT06', ngayPhatSinh: '2023-11-18', noiDungThanhTich: 'Bảo vệ xuất sắc luận văn Thạc sĩ Y học tại ĐH Y Hà Nội' },
    { maGhiNhan: 'TT005', maThanhVien: 'TV012', maLoaiThanhTich: 'LTT08', ngayPhatSinh: '2024-12-22', noiDungThanhTich: 'Chiến sĩ thi đua cơ sở và Bằng khen Doanh nhân tiêu biểu' },
    { maGhiNhan: 'TT006', maThanhVien: 'TV017', maLoaiThanhTich: 'LTT01', ngayPhatSinh: '2025-05-28', noiDungThanhTich: 'Giải Nhì Toán học cấp Quận Tây Hồ' },
    { maGhiNhan: 'TT007', maThanhVien: 'TV016', maLoaiThanhTich: 'LTT04', ngayPhatSinh: '2026-08-25', noiDungThanhTich: 'Đỗ Thủ khoa ngành Ngôn ngữ Anh – ĐH KHXH&NV' },
    { maGhiNhan: 'TT008', maThanhVien: 'TV023', maLoaiThanhTich: 'LTT06', ngayPhatSinh: '2024-06-15', noiDungThanhTich: 'Thạc sĩ Khoa học Máy tính loại Giỏi' },
  ];
  await prisma.ghiNhanThanhTich.createMany({ data: achievements });

  // 8. KETTHUC
  await prisma.ketThuc.createMany({
    data: [
      { maKetThuc: 'KT001', maThanhVien: 'TV001', ngayGioMat: '1998-12-09T14:20', maNguyenNhan: 'NNM01', maDiaDiem: 'DD01' },
      { maKetThuc: 'KT002', maThanhVien: 'TV002', ngayGioMat: '2005-04-05T08:10', maNguyenNhan: 'NNM01', maDiaDiem: 'DD01' },
      { maKetThuc: 'KT003', maThanhVien: 'TV005', ngayGioMat: '2018-11-30T05:15', maNguyenNhan: 'NNM02', maDiaDiem: 'DD01' },
      { maKetThuc: 'KT004', maThanhVien: 'TV019', ngayGioMat: '2012-09-10T17:45', maNguyenNhan: 'NNM01', maDiaDiem: 'DD02' },
    ],
  });

  // 13. SUKIEN
  await prisma.suKien.createMany({
    data: [
      {
        maSuKien: 'SK001', maCayGiaPha: 'CGP01', maNhanVatChinh: 'TV001', maNguoiChuTri: 'TV003',
        maKetThuc: 'KT001', maMocTuoi: null, tenSuKien: 'Lễ giỗ Cụ Nguyễn Văn Tổ', loaiSuKien: 'Giỗ',
        ngayDienRa: '2026-11-29', ngayAmLich: 21, thangAmLich: 10,
        diaDiem: 'Từ đường Nguyễn Tộc, Đông Ngạc, Hà Nội',
        ghiChu: 'Quy đổi tự động từ ngày mất dương lịch 09/12/1998',
      },
      {
        maSuKien: 'SK002', maCayGiaPha: 'CGP01', maNhanVatChinh: 'TV002', maNguoiChuTri: 'TV003',
        maKetThuc: 'KT002', maMocTuoi: null, tenSuKien: 'Lễ giỗ Cụ bà Phạm Thị Cúc', loaiSuKien: 'Giỗ',
        ngayDienRa: '2026-04-14', ngayAmLich: 27, thangAmLich: 2,
        diaDiem: 'Từ đường Nguyễn Tộc, Đông Ngạc, Hà Nội',
        ghiChu: 'Quy đổi tự động từ ngày mất dương lịch 05/04/2005',
      },
      {
        maSuKien: 'SK003', maCayGiaPha: 'CGP01', maNhanVatChinh: 'TV005', maNguoiChuTri: 'TV012',
        maKetThuc: 'KT003', maMocTuoi: null, tenSuKien: 'Lễ giỗ Ông Nguyễn Văn Thứ', loaiSuKien: 'Giỗ',
        ngayDienRa: '2026-12-02', ngayAmLich: 24, thangAmLich: 10,
        diaDiem: 'Tư gia ông Nguyễn Quốc Bảo, Tây Hồ, Hà Nội',
        ghiChu: 'Quy đổi tự động từ ngày mất dương lịch 30/11/2018',
      },
      {
        maSuKien: 'SK004', maCayGiaPha: 'CGP01', maNhanVatChinh: 'TV003', maNguoiChuTri: 'TV009',
        maKetThuc: null, maMocTuoi: 'MT02', tenSuKien: 'Lễ Mừng Trung thọ 80 tuổi cụ Nguyễn Văn Trưởng', loaiSuKien: 'Mừng thọ',
        ngayDienRa: '2026-02-20', ngayAmLich: 4, thangAmLich: 1,
        diaDiem: 'Từ đường Nguyễn Tộc, Đông Ngạc, Hà Nội',
        ghiChu: 'Tổ chức đầu xuân Bính Ngọ (Mùng 4 Tết Âm lịch)',
      },
      {
        maSuKien: 'SK005', maCayGiaPha: 'CGP01', maNhanVatChinh: 'TV009', maNguoiChuTri: 'TV012',
        maKetThuc: null, maMocTuoi: null, tenSuKien: 'Lễ Trao học bổng Khuyến học & Họp mặt Họ Nguyễn', loaiSuKien: 'Sự kiện vui',
        ngayDienRa: '2026-09-02', ngayAmLich: 21, thangAmLich: 7,
        diaDiem: 'Nhà thờ Họ Nguyễn – Đông Ngạc',
        ghiChu: 'Tuyên dương các cháu đỗ Đại học và đạt Học sinh Giỏi năm học 2025–2026',
      },
      {
        maSuKien: 'SK006', maCayGiaPha: 'CGP02', maNhanVatChinh: 'TV019', maNguoiChuTri: 'TV021',
        maKetThuc: 'KT004', maMocTuoi: null, tenSuKien: 'Lễ giỗ Cụ Trần Đức Thiện', loaiSuKien: 'Giỗ',
        ngayDienRa: '2026-09-06', ngayAmLich: 25, thangAmLich: 7,
        diaDiem: 'Nhà thờ Chi Trần, Nam Định',
        ghiChu: 'Quy đổi tự động từ ngày mất dương lịch 10/09/2012',
      },
      {
        maSuKien: 'SK007', maCayGiaPha: 'CGP02', maNhanVatChinh: 'TV020', maNguoiChuTri: 'TV021',
        maKetThuc: null, maMocTuoi: 'MT03', tenSuKien: 'Lễ Mừng Thượng thọ 90 tuổi cụ bà Bùi Thị Hạnh', loaiSuKien: 'Mừng thọ',
        ngayDienRa: '2026-02-21', ngayAmLich: 5, thangAmLich: 1,
        diaDiem: 'TP. Nam Định, Tỉnh Nam Định',
        ghiChu: 'Mừng đại hỷ Cửu tuần cụ bà Bùi Thị Hạnh',
      },
    ],
  });

  // 15. PHIEUTHUQUY
  await prisma.phieuThuQuy.createMany({
    data: [
      { maPhieuThu: 'PT001', maCayGiaPha: 'CGP01', maThanhVienDong: 'TV009', maLoaiThuChi: 'LTC01', ngayThu: '2025-02-05', soTienThu: 15000000, maThuQuy: 'TV010', ghiChu: 'Gia đình anh Nguyễn Minh An ủng hộ quỹ khuyến học đầu xuân 2025' },
      { maPhieuThu: 'PT002', maCayGiaPha: 'CGP01', maThanhVienDong: 'TV012', maLoaiThuChi: 'LTC02', ngayThu: '2025-03-10', soTienThu: 20000000, maThuQuy: 'TV010', ghiChu: 'Công đức sơn son thếp vàng hoành phi Từ đường' },
      { maPhieuThu: 'PT003', maCayGiaPha: 'CGP01', maThanhVienDong: 'TV007', maLoaiThuChi: 'LTC03', ngayThu: '2026-01-25', soTienThu: 10000000, maThuQuy: 'TV010', ghiChu: 'Đóng góp quỹ thường niên chi nhánh miền Nam' },
      { maPhieuThu: 'PT004', maCayGiaPha: 'CGP01', maThanhVienDong: 'TV011', maLoaiThuChi: 'LTC01', ngayThu: '2026-02-20', soTienThu: 8000000, maThuQuy: 'TV010', ghiChu: 'Ủng hộ quỹ khuyến học dịp mừng thọ cụ Trưởng' },
      { maPhieuThu: 'PT005', maCayGiaPha: 'CGP02', maThanhVienDong: 'TV021', maLoaiThuChi: 'LTC03', ngayThu: '2026-02-18', soTienThu: 12000000, maThuQuy: 'TV022', ghiChu: 'Quỹ chung Chi Trần Nam Định năm 2026' },
    ],
  });

  // 16. PHIEUCHIQUY
  await prisma.phieuChiQuy.createMany({
    data: [
      { maPhieuChi: 'PC001', maCayGiaPha: 'CGP01', maThanhVienNhan: 'TV015', maLoaiThuChi: 'LTC04', ngayChi: '2025-02-10', soTienChi: 2000000, maThuQuy: 'TV010', ghiChu: 'Trao thưởng khuyến học Đỗ Đại học công lập', maGhiNhan: 'TT002' },
      { maPhieuChi: 'PC002', maCayGiaPha: 'CGP01', maThanhVienNhan: 'TV016', maLoaiThuChi: 'LTC04', ngayChi: '2025-09-02', soTienChi: 1500000, maThuQuy: 'TV010', ghiChu: 'Trao thưởng Học sinh Giỏi cấp Thành phố', maGhiNhan: 'TT003' },
      { maPhieuChi: 'PC003', maCayGiaPha: 'CGP01', maThanhVienNhan: 'TV003', maLoaiThuChi: 'LTC06', ngayChi: '2026-02-19', soTienChi: 5000000, maThuQuy: 'TV010', ghiChu: 'Chi chuẩn bị lễ mừng thọ 80 tuổi và họp mặt đầu xuân' },
      { maPhieuChi: 'PC004', maCayGiaPha: 'CGP01', maThanhVienNhan: 'TV016', maLoaiThuChi: 'LTC04', ngayChi: '2026-09-02', soTienChi: 2000000, maThuQuy: 'TV010', ghiChu: 'Thưởng đỗ Thủ khoa Đại học theo định mức khuyến học', maGhiNhan: 'TT007' },
    ],
  });

  // 11. BAOCAOTANGGIAM (cached snapshot from seeded records)
  await prisma.baoCaoTangGiam.createMany({
    data: [
      { maCayGiaPha: 'CGP01', nam: 2023, soLuongSinh: 1, soLuongKetHon: 0, soLuongMat: 0 },
      { maCayGiaPha: 'CGP01', nam: 2018, soLuongSinh: 0, soLuongKetHon: 0, soLuongMat: 1 },
      { maCayGiaPha: 'CGP02', nam: 2012, soLuongSinh: 0, soLuongKetHon: 0, soLuongMat: 1 },
    ],
  });

  // 12. BAOCAOTHANHTICH (cached snapshot from seeded achievements)
  await prisma.baoCaoThanhTich.createMany({
    data: [
      { maCayGiaPha: 'CGP01', nam: 2022, maLoaiThanhTich: 'LTT02', soLuong: 1 },
      { maCayGiaPha: 'CGP01', nam: 2022, maLoaiThanhTich: 'LTT04', soLuong: 1 },
      { maCayGiaPha: 'CGP01', nam: 2023, maLoaiThanhTich: 'LTT06', soLuong: 1 },
      { maCayGiaPha: 'CGP01', nam: 2024, maLoaiThanhTich: 'LTT02', soLuong: 1 },
      { maCayGiaPha: 'CGP01', nam: 2024, maLoaiThanhTich: 'LTT08', soLuong: 1 },
      { maCayGiaPha: 'CGP01', nam: 2025, maLoaiThanhTich: 'LTT01', soLuong: 1 },
      { maCayGiaPha: 'CGP01', nam: 2026, maLoaiThanhTich: 'LTT04', soLuong: 1 },
      { maCayGiaPha: 'CGP02', nam: 2024, maLoaiThanhTich: 'LTT06', soLuong: 1 },
    ],
  });

  console.log('Seeded all 24 tables successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
