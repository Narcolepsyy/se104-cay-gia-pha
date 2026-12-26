-- Số tiền dùng BIGINT; danh mục đang dùng không xóa được; bổ sung ràng buộc CHECK (Bảng 4.1).
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PHIEUCHIQUY" (
    "maPhieuChi" TEXT NOT NULL PRIMARY KEY,
    "maCayGiaPha" TEXT NOT NULL,
    "maThanhVienNhan" TEXT NOT NULL,
    "maLoaiThuChi" TEXT NOT NULL,
    "ngayChi" TEXT NOT NULL,
    "soTienChi" BIGINT NOT NULL,
    "maThuQuy" TEXT NOT NULL,
    "ghiChu" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "CK_PHIEUCHIQUY_soTienChi" CHECK ("soTienChi" > 0),
    CONSTRAINT "PHIEUCHIQUY_maCayGiaPha_fkey" FOREIGN KEY ("maCayGiaPha") REFERENCES "CAYGIAPHA" ("maCayGiaPha") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PHIEUCHIQUY_maThanhVienNhan_fkey" FOREIGN KEY ("maThanhVienNhan") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PHIEUCHIQUY_maLoaiThuChi_fkey" FOREIGN KEY ("maLoaiThuChi") REFERENCES "LOAITHUCHI" ("maLoaiThuChi") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PHIEUCHIQUY_maThuQuy_fkey" FOREIGN KEY ("maThuQuy") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_PHIEUCHIQUY" ("ghiChu", "maCayGiaPha", "maLoaiThuChi", "maPhieuChi", "maThanhVienNhan", "maThuQuy", "ngayChi", "soTienChi") SELECT "ghiChu", "maCayGiaPha", "maLoaiThuChi", "maPhieuChi", "maThanhVienNhan", "maThuQuy", "ngayChi", "soTienChi" FROM "PHIEUCHIQUY";
DROP TABLE "PHIEUCHIQUY";
ALTER TABLE "new_PHIEUCHIQUY" RENAME TO "PHIEUCHIQUY";
CREATE INDEX "PHIEUCHIQUY_maCayGiaPha_idx" ON "PHIEUCHIQUY"("maCayGiaPha");
CREATE TABLE "new_PHIEUTHUQUY" (
    "maPhieuThu" TEXT NOT NULL PRIMARY KEY,
    "maCayGiaPha" TEXT NOT NULL,
    "maThanhVienDong" TEXT NOT NULL,
    "maLoaiThuChi" TEXT NOT NULL,
    "ngayThu" TEXT NOT NULL,
    "soTienThu" BIGINT NOT NULL,
    "maThuQuy" TEXT NOT NULL,
    "ghiChu" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "CK_PHIEUTHUQUY_soTienThu" CHECK ("soTienThu" > 0),
    CONSTRAINT "PHIEUTHUQUY_maCayGiaPha_fkey" FOREIGN KEY ("maCayGiaPha") REFERENCES "CAYGIAPHA" ("maCayGiaPha") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PHIEUTHUQUY_maThanhVienDong_fkey" FOREIGN KEY ("maThanhVienDong") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PHIEUTHUQUY_maLoaiThuChi_fkey" FOREIGN KEY ("maLoaiThuChi") REFERENCES "LOAITHUCHI" ("maLoaiThuChi") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PHIEUTHUQUY_maThuQuy_fkey" FOREIGN KEY ("maThuQuy") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_PHIEUTHUQUY" ("ghiChu", "maCayGiaPha", "maLoaiThuChi", "maPhieuThu", "maThanhVienDong", "maThuQuy", "ngayThu", "soTienThu") SELECT "ghiChu", "maCayGiaPha", "maLoaiThuChi", "maPhieuThu", "maThanhVienDong", "maThuQuy", "ngayThu", "soTienThu" FROM "PHIEUTHUQUY";
DROP TABLE "PHIEUTHUQUY";
ALTER TABLE "new_PHIEUTHUQUY" RENAME TO "PHIEUTHUQUY";
CREATE INDEX "PHIEUTHUQUY_maCayGiaPha_idx" ON "PHIEUTHUQUY"("maCayGiaPha");
CREATE TABLE "new_SUKIEN" (
    "maSuKien" TEXT NOT NULL PRIMARY KEY,
    "maCayGiaPha" TEXT NOT NULL,
    "maNhanVatChinh" TEXT NOT NULL,
    "maNguoiChuTri" TEXT NOT NULL,
    "maKetThuc" TEXT,
    "maMocTuoi" TEXT,
    "tenSuKien" TEXT NOT NULL,
    "loaiSuKien" TEXT NOT NULL,
    "ngayDienRa" TEXT NOT NULL,
    "ngayAmLich" INTEGER,
    "thangAmLich" INTEGER,
    "diaDiem" TEXT NOT NULL DEFAULT '',
    "ghiChu" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "CK_SUKIEN_loaiSuKien" CHECK ("loaiSuKien" IN ('Giỗ', 'Mừng thọ', 'Sự kiện vui')),
    CONSTRAINT "CK_SUKIEN_ngayAmLich" CHECK ("ngayAmLich" IS NULL OR "ngayAmLich" BETWEEN 1 AND 30),
    CONSTRAINT "CK_SUKIEN_thangAmLich" CHECK ("thangAmLich" IS NULL OR "thangAmLich" BETWEEN 1 AND 12),
    CONSTRAINT "SUKIEN_maCayGiaPha_fkey" FOREIGN KEY ("maCayGiaPha") REFERENCES "CAYGIAPHA" ("maCayGiaPha") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SUKIEN_maNhanVatChinh_fkey" FOREIGN KEY ("maNhanVatChinh") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SUKIEN_maNguoiChuTri_fkey" FOREIGN KEY ("maNguoiChuTri") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SUKIEN_maKetThuc_fkey" FOREIGN KEY ("maKetThuc") REFERENCES "KETTHUC" ("maKetThuc") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SUKIEN_maMocTuoi_fkey" FOREIGN KEY ("maMocTuoi") REFERENCES "MOCTUOIMUNGTHO" ("maMocTuoi") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_SUKIEN" ("diaDiem", "ghiChu", "loaiSuKien", "maCayGiaPha", "maKetThuc", "maMocTuoi", "maNguoiChuTri", "maNhanVatChinh", "maSuKien", "ngayAmLich", "ngayDienRa", "tenSuKien", "thangAmLich") SELECT "diaDiem", "ghiChu", "loaiSuKien", "maCayGiaPha", "maKetThuc", "maMocTuoi", "maNguoiChuTri", "maNhanVatChinh", "maSuKien", "ngayAmLich", "ngayDienRa", "tenSuKien", "thangAmLich" FROM "SUKIEN";
DROP TABLE "SUKIEN";
ALTER TABLE "new_SUKIEN" RENAME TO "SUKIEN";
CREATE INDEX "SUKIEN_maCayGiaPha_idx" ON "SUKIEN"("maCayGiaPha");
CREATE TABLE "new_THANHVIEN" (
    "maThanhVien" TEXT NOT NULL PRIMARY KEY,
    "maCayGiaPha" TEXT NOT NULL,
    "maThanhVienCu" TEXT,
    "maLoaiQuanHe" TEXT,
    "maCha" TEXT,
    "maMe" TEXT,
    "ngayPhatSinh" TEXT NOT NULL,
    "hoTen" TEXT NOT NULL,
    "gioiTinh" TEXT NOT NULL,
    "ngayGioSinh" TEXT NOT NULL,
    "maQueQuan" TEXT NOT NULL,
    "maNgheNghiep" TEXT NOT NULL,
    "diaChi" TEXT NOT NULL DEFAULT '',
    "doi" INTEGER NOT NULL DEFAULT 1,
    "trangThai" TEXT NOT NULL DEFAULT 'Còn sống',
    CONSTRAINT "CK_THANHVIEN_gioiTinh" CHECK ("gioiTinh" IN ('Nam', 'Nữ')),
    CONSTRAINT "CK_THANHVIEN_trangThai" CHECK ("trangThai" IN ('Còn sống', 'Đã mất')),
    CONSTRAINT "CK_THANHVIEN_doi" CHECK ("doi" >= 1),
    CONSTRAINT "THANHVIEN_maCayGiaPha_fkey" FOREIGN KEY ("maCayGiaPha") REFERENCES "CAYGIAPHA" ("maCayGiaPha") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "THANHVIEN_maThanhVienCu_fkey" FOREIGN KEY ("maThanhVienCu") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "THANHVIEN_maLoaiQuanHe_fkey" FOREIGN KEY ("maLoaiQuanHe") REFERENCES "LOAIQUANHE" ("maLoaiQuanHe") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "THANHVIEN_maCha_fkey" FOREIGN KEY ("maCha") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "THANHVIEN_maMe_fkey" FOREIGN KEY ("maMe") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "THANHVIEN_maQueQuan_fkey" FOREIGN KEY ("maQueQuan") REFERENCES "QUEQUAN" ("maQueQuan") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "THANHVIEN_maNgheNghiep_fkey" FOREIGN KEY ("maNgheNghiep") REFERENCES "NGHENGHIEP" ("maNgheNghiep") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_THANHVIEN" ("diaChi", "doi", "gioiTinh", "hoTen", "maCayGiaPha", "maCha", "maLoaiQuanHe", "maMe", "maNgheNghiep", "maQueQuan", "maThanhVien", "maThanhVienCu", "ngayGioSinh", "ngayPhatSinh", "trangThai") SELECT "diaChi", "doi", "gioiTinh", "hoTen", "maCayGiaPha", "maCha", "maLoaiQuanHe", "maMe", "maNgheNghiep", "maQueQuan", "maThanhVien", "maThanhVienCu", "ngayGioSinh", "ngayPhatSinh", "trangThai" FROM "THANHVIEN";
DROP TABLE "THANHVIEN";
ALTER TABLE "new_THANHVIEN" RENAME TO "THANHVIEN";
CREATE INDEX "THANHVIEN_maCayGiaPha_idx" ON "THANHVIEN"("maCayGiaPha");
CREATE INDEX "THANHVIEN_maCayGiaPha_doi_idx" ON "THANHVIEN"("maCayGiaPha", "doi");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

