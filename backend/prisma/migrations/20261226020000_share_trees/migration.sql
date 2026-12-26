-- YC10: cây riêng tư theo mặc định, chủ cây mời từng tài khoản hoặc bật công khai.
ALTER TABLE "CAYGIAPHA" ADD COLUMN "congKhai" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "CHIASECAY" (
    "maCayGiaPha" TEXT NOT NULL,
    "tenDangNhap" TEXT NOT NULL,
    "quyen" TEXT NOT NULL,
    "trangThai" TEXT NOT NULL DEFAULT 'Chờ đồng ý',
    "maThanhVien" TEXT,
    "ngayMoi" TEXT NOT NULL,

    PRIMARY KEY ("maCayGiaPha", "tenDangNhap"),
    CONSTRAINT "CHIASECAY_maCayGiaPha_fkey" FOREIGN KEY ("maCayGiaPha") REFERENCES "CAYGIAPHA" ("maCayGiaPha") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CHIASECAY_tenDangNhap_fkey" FOREIGN KEY ("tenDangNhap") REFERENCES "TAIKHOAN" ("tenDangNhap") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CHIASECAY_maThanhVien_fkey" FOREIGN KEY ("maThanhVien") REFERENCES "THANHVIEN" ("maThanhVien") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CHIASECAY_maThanhVien_key" ON "CHIASECAY"("maThanhVien");
CREATE INDEX "CHIASECAY_tenDangNhap_idx" ON "CHIASECAY"("tenDangNhap");

-- Nhóm Thành viên nay tự lập cây được; quyền sửa do từng cây quyết định.
INSERT OR IGNORE INTO "PHANQUYEN" ("maNhomQuyen", "maChucNang")
SELECT n."maNhomQuyen", c."maChucNang" FROM "NHOMNGUOIDUNG" n, "CHUCNANG" c
WHERE n."maNhomQuyen" = 'NQ_MEMBER' AND c."maChucNang" IN ('tiep-nhan', 'thanh-tich', 'ket-thuc');
