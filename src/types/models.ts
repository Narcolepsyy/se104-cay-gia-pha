// Exact 24-table relational schema from Final/Nhom16QLCGP.pdf (Chapter 4)

export type GioiTinh = 'Nam' | 'Nữ';
export type TrangThaiThanhVien = 'Còn sống' | 'Đã mất';
export type LoaiSuKienType = 'Giỗ' | 'Mừng thọ' | 'Sự kiện vui';
export type PhanLoaiThuChi = 'Thu' | 'Chi';
export type TrangThaiTaiKhoan = 'Kích hoạt' | 'Khóa';
export type LoaiCayType = 'Họ Nội' | 'Họ Ngoại' | 'Vợ/Chồng' | 'Chi nhánh';

// 1. CAYGIAPHA
export interface CayGiaPha {
  maCayGiaPha: string;
  tenCayGiaPha: string;
  loaiCay: LoaiCayType;
  nguoiTao: string; // FK -> TAIKHOAN.tenDangNhap
  ngayTao: string; // YYYY-MM-DD
  moTaLoiBat: string;
  /** Bật thì ai cũng xem được phả đồ; mặc định là riêng tư. */
  congKhai: boolean;
  // Quyền của người đang đăng nhập trên cây này, do máy chủ tính (BM10)
  quyen?: 'Chủ sở hữu' | 'Được biên tập' | 'Chỉ xem' | 'Công khai';
  thuocQuanLy?: boolean;
  laChuSoHuu?: boolean;
  xemQuy?: boolean;
  tenChuCay?: string;
  /** Mã thành viên của chính người đang đăng nhập trong cây này. */
  /** Không phải người trong họ: địa chỉ, ngày sinh người còn sống bị ẩn. */
  anThongTin?: boolean;
  toiLa?: string | null;
  /** Vào cây qua lời mời nên tự rời được. */
  roiDuoc?: boolean;
}

export type QuyenChiaSe = 'Xem' | 'Sửa';

/** 24. CHIASECAY: một người trong danh sách chia sẻ của cây. */
export interface ChiaSeCay {
  maCayGiaPha: string;
  tenDangNhap: string;
  hoTenHienThi: string;
  quyen: QuyenChiaSe;
  trangThai: 'Chờ đồng ý' | 'Đã đồng ý';
  maThanhVien: string | null;
  tenThanhVien: string | null;
  ngayMoi: string;
}

/** Lời mời đang chờ người đăng nhập trả lời. */
export interface LoiMoi {
  maCayGiaPha: string;
  tenCayGiaPha: string;
  nguoiMoi: string;
  quyen: QuyenChiaSe;
  tenThanhVien: string | null;
  ngayMoi: string;
}

// 2. THANHVIEN
export interface ThanhVien {
  maThanhVien: string;
  maCayGiaPha: string;
  maThanhVienCu: string | null; // NULL for Thủy tổ (Đời 1)
  maLoaiQuanHe: string | null; // FK -> LOAIQUANHE (Con / Vợ/Chồng)
  maCha: string | null;
  maMe: string | null;
  ngayPhatSinh: string; // YYYY-MM-DD
  hoTen: string;
  gioiTinh: GioiTinh;
  ngayGioSinh: string; // YYYY-MM-DDTHH:mm
  maQueQuan: string;
  maNgheNghiep: string;
  diaChi: string;
  doi: number; // >= 1
  trangThai: TrangThaiThanhVien;
}

// 3. LOAIQUANHE
export interface LoaiQuanHe {
  maLoaiQuanHe: string;
  tenLoaiQuanHe: string;
}

// 4. QUEQUAN
export interface QueQuan {
  maQueQuan: string;
  tenQueQuan: string;
}

// 5. NGHENGHIEP
export interface NgheNghiep {
  maNgheNghiep: string;
  tenNgheNghiep: string;
}

// 6. GHINHANTHANHTICH
export interface GhiNhanThanhTich {
  maGhiNhan: string;
  maThanhVien: string;
  maLoaiThanhTich: string;
  ngayPhatSinh: string; // YYYY-MM-DD
  noiDungThanhTich: string;
}

// 7. LOAITHANHTICH
export interface LoaiThanhTich {
  maLoaiThanhTich: string;
  tenLoaiThanhTich: string;
  dinhMucKhenThuong: number; // VND (QĐ8)
}

// 8. KETTHUC
export interface KetThuc {
  maKetThuc: string;
  maThanhVien: string; // UNIQUE
  ngayGioMat: string; // YYYY-MM-DDTHH:mm
  maNguyenNhan: string;
  maDiaDiem: string;
}

// 9. NGUYENNHANMAT
export interface NguyenNhanMat {
  maNguyenNhan: string;
  tenNguyenNhan: string;
}

// 10. DIADIEMMAITANG
export interface DiaDiemMaiTang {
  maDiaDiem: string;
  tenDiaDiem: string;
}

// 11. BAOCAOTANGGIAM
export interface BaoCaoTangGiam {
  maCayGiaPha: string;
  nam: number;
  soLuongSinh: number;
  soLuongKetHon: number;
  soLuongMat: number;
}

// 12. BAOCAOTHANHTICH
export interface BaoCaoThanhTich {
  maCayGiaPha: string;
  nam: number;
  maLoaiThanhTich: string;
  soLuong: number;
}

// 13. SUKIEN
export interface SuKien {
  maSuKien: string;
  maCayGiaPha: string;
  maNhanVatChinh: string; // FK -> THANHVIEN
  maNguoiChuTri: string; // FK -> THANHVIEN
  maKetThuc: string | null; // FK -> KETTHUC (for Giỗ)
  maMocTuoi: string | null; // FK -> MOCTUOIMUNGTHO (for Mừng thọ)
  tenSuKien: string;
  loaiSuKien: LoaiSuKienType;
  ngayDienRa: string; // YYYY-MM-DD (solar)
  ngayAmLich: number | null; // 1..30
  thangAmLich: number | null; // 1..12
  diaDiem: string;
  ghiChu: string;
}

// 14. MOCTUOIMUNGTHO
export interface MocTuoiMungTho {
  maMocTuoi: string;
  tuoiMungTho: number;
  danhHieuMungTho: string;
}

// 15. PHIEUTHUQUY
export interface PhieuThuQuy {
  maPhieuThu: string;
  maCayGiaPha: string;
  maThanhVienDong: string;
  maLoaiThuChi: string;
  ngayThu: string; // YYYY-MM-DD
  soTienThu: number;
  maThuQuy: string;
  ghiChu: string;
}

// 16. PHIEUCHIQUY
export interface PhieuChiQuy {
  maPhieuChi: string;
  maCayGiaPha: string;
  maThanhVienNhan: string;
  maLoaiThuChi: string;
  ngayChi: string; // YYYY-MM-DD
  soTienChi: number;
  maThuQuy: string;
  ghiChu: string;
  maGhiNhan: string | null; // FK -> GHINHANTHANHTICH, chỉ có ở phiếu khen thưởng (QĐ8)
}

// 17. LOAITHUCHI
export interface LoaiThuChi {
  maLoaiThuChi: string;
  tenLoaiThuChi: string;
  phanLoai: PhanLoaiThuChi;
}

// 18. TAIKHOAN
export interface TaiKhoan {
  tenDangNhap: string;
  matKhauHash: string; // demo password stored hashed/tagged for mock auth
  maThanhVien: string | null; // UNIQUE when non-null (QĐ11)
  maNhomQuyen: string;
  ngayTao: string;
  trangThai: TrangThaiTaiKhoan;
  hoTenHienThi?: string;
}

// 19. NHOMNGUOIDUNG
export interface NhomNguoiDung {
  maNhomQuyen: string;
  tenNhomQuyen: string;
  moTa: string;
}

// 20. CHUCNANG
export interface ChucNang {
  maChucNang: ScreenId;
  tenChucNang: string;
  tenManHinhTuongUng: string;
  bieuMau?: string;
  nhomMenu: 'tong-quan' | 'ho-so' | 'van-hoa-quy' | 'tra-cuu' | 'quan-tri';
}

// 21. PHANQUYEN
export interface PhanQuyen {
  maNhomQuyen: string;
  maChucNang: ScreenId;
}

// 22. THAMSO
export interface ThamSo {
  tenThamSo:
    | 'SoNgayNhacGioTruoc'
    | 'DinhMucPhungVieng'
    | 'SoCayGiaPhaToiDa'
    | 'TuoiLamChaMeToiThieu'
    | 'TuoiKetHonToiThieu';
  giaTri: number;
  moTa: string;
  ngayApDung: string; // YYYY-MM-DD
  giaTriCu: number | null;
  nguoiCapNhat: string | null;
  // Nhãn, đơn vị và giới hạn do máy chủ gửi kèm
  nhan: string;
  donVi: string;
  toiThieu: number;
  toiDa: number;
}

// 23. QUYTACXUNGHO
export interface QuyTacXungHo {
  maQuyTac: string;
  nhanhQuanHe: 'Trực hệ' | 'Ngang hàng Nội' | 'Ngang hàng Ngoại' | 'Vợ/Chồng' | 'Dâu/Rể';
  khoangCachDoi: number; // doi(B) - doi(A)
  gioiTinh: GioiTinh;
  danhXung: string;
}

export type ScreenId =
  | 'dashboard'
  | 'tiep-nhan'
  | 'thanh-tich'
  | 'tra-cuu'
  | 'ket-thuc'
  | 'bao-cao'
  | 'quy-dinh'
  | 'su-kien'
  | 'quy-dong-ho'
  | 'xung-ho'
  | 'da-pha-he'
  | 'tai-khoan';

export interface GenealogyDatabase {
  cayGiaPha: CayGiaPha[];
  thanhVien: ThanhVien[];
  loaiQuanHe: LoaiQuanHe[];
  queQuan: QueQuan[];
  ngheNghiep: NgheNghiep[];
  ghiNhanThanhTich: GhiNhanThanhTich[];
  loaiThanhTich: LoaiThanhTich[];
  ketThuc: KetThuc[];
  nguyenNhanMat: NguyenNhanMat[];
  diaDiemMaiTang: DiaDiemMaiTang[];
  baoCaoTangGiam: BaoCaoTangGiam[];
  baoCaoThanhTich: BaoCaoThanhTich[];
  suKien: SuKien[];
  mocTuoiMungTho: MocTuoiMungTho[];
  phieuThuQuy: PhieuThuQuy[];
  phieuChiQuy: PhieuChiQuy[];
  loaiThuChi: LoaiThuChi[];
  taiKhoan: TaiKhoan[];
  nhomNguoiDung: NhomNguoiDung[];
  chucNang: ChucNang[];
  phanQuyen: PhanQuyen[];
  thamSo: ThamSo[];
  quyTacXungHo: QuyTacXungHo[];
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
  fieldErrors?: Record<string, string>;
}

export interface QuickLinkPrefill {
  screen: ScreenId;
  memberId?: string;
  relationCode?: string;
  achievementId?: string;
  /** Mở phiếu chi phúng viếng; phiếu chi khen thưởng thì chỉ cần achievementId. */
  condolence?: boolean;
  /** Mở form sửa hồ sơ của memberId; lưu hoặc hủy xong thì quay lại màn hình trước. */
  edit?: boolean;
}
