# Gia Phả Việt — Backend API & Database (SE104.R11 · Nhóm 16 · UIT)

Backend Express + TypeScript + Prisma ORM triển khai lược đồ CSDL **23 bảng** theo Chương 4 báo cáo SE104 và đồng bộ 100% với `src/types/models.ts`.

## Cài đặt & Chạy local

```bash
cd backend
cp .env.example .env
npm install
npm run db:migrate -- --name init
npm run db:seed
npm run dev
```

API chạy mặc định tại `http://localhost:4000/api`.

## Các lệnh hữu ích

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Khởi chạy server chế độ hot-reload (`tsx watch`) |
| `npm run build` | Biên dịch TypeScript sang `dist/` |
| `npm run db:generate` | Sinh Prisma Client từ `prisma/schema.prisma` |
| `npm run db:migrate` | Chạy Prisma migration |
| `npm run db:seed` | Nạp dữ liệu mẫu 23 bảng |
| `npm run db:reset` | Xóa CSDL, chạy lại migration và seed |
| `npm test` | Chạy kiểm thử tự động |

Kiểm thử tích hợp chỉ chạy với CSDL SQLite dùng riêng cho test. Tạo một file test mới, áp dụng schema và seed trước khi chạy:

```powershell
$env:DATABASE_URL = "file:./local-disposable-test.db"
$env:QLCGP_TEST_DB_DISPOSABLE = "1"
npx prisma db push
npm run db:seed
npm test
```

`db:seed` xóa dữ liệu trong CSDL được chỉ định; chỉ dùng các lệnh trên với file test riêng. API mới gồm báo cáo năm (`/api/trees/:treeId/reports/*`), danh mục và tham số (`/api/settings/*`), quỹ (`/api/trees/:treeId/fund/*`). Các thao tác ghi danh mục và quỹ yêu cầu đăng nhập bằng `/api/auth/login` và gửi JWT trong header `Authorization: Bearer <token>`.

## Sao lưu và khôi phục

Máy chủ tự sao lưu vào `BACKUP_DIR` (mặc định `./backups`) mỗi `BACKUP_INTERVAL_HOURS` giờ (mặc định 24) và giữ 14 bản tự động gần nhất. Người có quyền `tai-khoan` quản lý bản sao lưu ở màn hình Tài khoản & phân quyền, hoặc qua `/api/backups` và `/api/backup/restore`.

## Chuẩn Response (`ActionResult<T>`)

Mọi endpoint đều trả về JSON thống nhất:

```json
{
  "ok": true,
  "message": "Mô tả kết quả",
  "data": {}
}
```

## Tài khoản mẫu sau khi seed (mật khẩu: `123456`)

- `admin` (`NQ_ADMIN`) — Nguyễn Minh An (Trưởng ban quản trị)
- `thuquy_lan` (`NQ_ADMIN`) — Trần Thị Ngọc Lan (Thủ quỹ)
- `thanhvien_hung` (`NQ_MEMBER`) — Nguyễn Gia Hưng (Thành viên Đời 4)
- `khach_xem` (`NQ_GUEST`) — Khách tra cứu công khai
- `baoquoc_locked` (`NQ_MEMBER`, trạng thái `Khóa`) — Dùng kiểm thử khóa tài khoản
