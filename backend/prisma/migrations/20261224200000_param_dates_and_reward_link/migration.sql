-- Tham số có ngày áp dụng, giá trị trước đó và người sửa; bổ sung tuổi tối thiểu làm cha/mẹ và kết hôn.
ALTER TABLE "THAMSO" ADD COLUMN "ngayApDung" TEXT NOT NULL DEFAULT '2025-01-01';
ALTER TABLE "THAMSO" ADD COLUMN "giaTriCu" INTEGER;
ALTER TABLE "THAMSO" ADD COLUMN "nguoiCapNhat" TEXT;

INSERT OR IGNORE INTO "THAMSO" ("tenThamSo", "giaTri", "moTa") VALUES
  ('TuoiLamChaMeToiThieu', 16, 'Tuổi tối thiểu của cha, mẹ khi sinh con'),
  ('TuoiKetHonToiThieu', 16, 'Tuổi tối thiểu của hai vợ chồng vào ngày kết hôn');

-- Phiếu chi khen thưởng tham chiếu bản ghi thành tích; mỗi bản ghi chỉ được thưởng một lần.
ALTER TABLE "PHIEUCHIQUY" ADD COLUMN "maGhiNhan" TEXT REFERENCES "GHINHANTHANHTICH" ("maGhiNhan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Phiếu thưởng đã có: chỉ nối khi người nhận có đúng một thành tích hợp định mức và cũng chỉ có một phiếu như vậy.
WITH "ungVien" AS (
  SELECT p."maPhieuChi", g."maGhiNhan"
  FROM "PHIEUCHIQUY" p
  JOIN "GHINHANTHANHTICH" g ON g."maThanhVien" = p."maThanhVienNhan" AND g."ngayPhatSinh" <= p."ngayChi"
  JOIN "LOAITHANHTICH" l ON l."maLoaiThanhTich" = g."maLoaiThanhTich" AND l."dinhMucKhenThuong" = p."soTienChi"
  WHERE p."maLoaiThuChi" = 'LTC04'
)
UPDATE "PHIEUCHIQUY" SET "maGhiNhan" = (
  SELECT u."maGhiNhan" FROM "ungVien" u WHERE u."maPhieuChi" = "PHIEUCHIQUY"."maPhieuChi"
)
WHERE (SELECT COUNT(*) FROM "ungVien" u WHERE u."maPhieuChi" = "PHIEUCHIQUY"."maPhieuChi") = 1
  AND (
    SELECT COUNT(*) FROM "ungVien" u WHERE u."maGhiNhan" IN (
      SELECT v."maGhiNhan" FROM "ungVien" v WHERE v."maPhieuChi" = "PHIEUCHIQUY"."maPhieuChi"
    )
  ) = 1;

CREATE UNIQUE INDEX "PHIEUCHIQUY_maGhiNhan_key" ON "PHIEUCHIQUY" ("maGhiNhan");
