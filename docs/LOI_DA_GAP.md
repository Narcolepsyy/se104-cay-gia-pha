# Các lỗi đã gặp và cách sửa

Bản ghi của đợt sửa ngày 24/12/2026, bắt đầu từ commit `5816444` của repo gốc. Yêu cầu đối chiếu là báo cáo SE104 Nhóm 16 (YC1–YC11, BM1–BM11, QĐ1–QĐ11).

## 1. Bốn lỗi ưu tiên

| Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- |
| Lập một phiếu quỹ trên khoảng 2,1 tỷ đồng thì sổ quỹ, màn hình chính và sao lưu cùng hỏng | Cột số tiền là `Int` 32 bit của Prisma, trong khi SQLite vẫn ghi được số lớn hơn nên lần đọc sau bị lỗi | Đổi cột số tiền sang `BIGINT`, giới hạn mỗi phiếu 999.999.999.999 đ (`utils/money.ts`) |
| Xóa một loại quan hệ làm thành viên mất liên kết với cha mẹ, vợ chồng | Khóa ngoại đặt `SetNull` | Khóa ngoại chuyển sang `Restrict`; không xóa được loại gốc hoặc mục đang dùng; không đổi được "Con" thành "Vợ/Chồng" |
| Khách vẫn tải được sổ quỹ và danh sách tài khoản qua `/api/bootstrap` | API trả toàn bộ 23 bảng cho mọi người đăng nhập | Lọc dữ liệu theo quyền và theo cây; giao diện không còn lưu dữ liệu gia phả trong trình duyệt |
| Nút khôi phục sao lưu chỉ đổi dữ liệu trên trình duyệt, máy chủ không thay đổi | Phía máy chủ chưa có chức năng khôi phục | Thêm sao lưu và khôi phục thật ở máy chủ, chạy trong một giao dịch, tự giữ một bản trước khi thay |

## 2. Quy định còn thiếu theo từng yêu cầu

| Yêu cầu | Lỗi hoặc thiếu sót | Đã sửa |
| :--- | :--- | :--- |
| YC1 | Chọn được người không phải vợ/chồng làm cha/mẹ còn lại; sửa ngày sinh thành sau ngày mất, ngày cưới hoặc ngày đạt thành tích | Máy chủ từ chối các trường hợp này |
| YC1 | Màn hình Tiếp nhận mở mất 2,25 đến 3,4 giây với cây 2.000 thành viên | Bảng chia trang 50 dòng, có ô lọc; đo lại còn 0,55 đến 0,74 giây |
| YC2 | Bắt buộc nhập nội dung thành tích; nhận ngày ở tương lai | Nội dung được bỏ trống; chặn ngày tương lai |
| YC4 | Người chủ trì giỗ có thể là người đã mất; cây không còn ai sống thì không ghi nhận được | Chủ trì phải còn sống; riêng trường hợp không còn ai khác thì cho phép |
| YC5 | Báo cáo chỉ đếm kết hôn theo mã `LQH02`; giao diện tự tính số khi máy chủ lỗi | Đếm theo bản chất quan hệ, chỉ hiển thị số từ máy chủ |
| YC6 | Danh mục nhận tên trùng; đổi được loại Thu/Chi của mục đã có phiếu; chưa in được danh mục | Chặn trùng và đổi loại; thêm nút in |
| YC7 | Lập giỗ cho người còn sống, mừng thọ sai tuổi; sự kiện vui ở quá khứ; chỉ nhắc giỗ | Kiểm tra theo từng loại sự kiện; nhắc cả mừng thọ và sự kiện vui |
| YC7 | Rà soát mừng thọ phải bấm tay | Máy chủ tự rà soát trong 30 ngày trước mùng 4 Tết |
| YC8 | Chi khen thưởng và phúng viếng vượt định mức; hai phiếu chi gửi cùng lúc làm âm quỹ | Áp định mức QĐ8; ghi quỹ lần lượt |
| YC8 | Thiếu phiếu in BM8.1, BM8.2 | Mỗi dòng trong sổ quỹ có nút in phiếu |
| YC9 | Con trai của bà cô bên nội bị gọi là "Cậu" | Sửa thành "Chú" |
| YC10 | Tên cây trùng; không giới hạn số cây; quản trị viên sửa được cây của người khác; xóa cây còn dữ liệu không hỏi lại | Chặn trùng; tham số số cây tối đa (mặc định 20); phân quyền theo chủ sở hữu; phải gõ lại tên cây mới xóa được |
| YC10 | BM10 thiếu quyền của người dùng trên từng cây | Thêm cột "Quyền" |
| YC11 | Cấp quyền nhập liệu cho nhóm Thành viên nhưng máy chủ vẫn chặn; nhóm Khách được cấp quyền ghi; tài khoản Thành viên không cần liên kết | Quyền được cấp có hiệu lực thật; Khách chỉ xem; bắt buộc liên kết |
| YC11 | Đăng nhập sai không giới hạn; chưa có sao lưu tự động | Tạm chặn sau 10 lần sai trong 15 phút; tự sao lưu mỗi 24 giờ, giữ 14 bản |

## 3. Vấn đề gặp trong lúc sửa

- **Prisma không tạo được migration (P3015, P3006):** còn sót một thư mục migration rỗng và một CSDL tạm cũ. Xóa hai thứ này rồi sinh lại. Prisma không hỗ trợ `CHECK`, nên các ràng buộc này được viết tay trong file SQL.
- **Năm test cũ báo lỗi vì trái quy định mới**, ví dụ dùng người đã mất làm chủ trì hoặc đặt sự kiện vui ở quá khứ. Đã đổi dữ liệu đầu vào trong bốn file `members.api`, `events`, `integration`, `extended.api`, không bỏ test nào.
- **Test xưng hô so máy chủ với bản sao thuật toán ở giao diện.** Bản sao này không còn dùng nên đã xóa. Test giữ nguyên 20 cặp; tổ tiên chung mong đợi được lấy từ bản sao cũ và ghi cố định trong test.
- **Khách thấy "Chưa có lịch giỗ" trên trang phả đồ** sau khi dữ liệu được lọc, dù thật ra là không có quyền xem. Các khung này giờ ẩn với người không có quyền.

## 4. Lưu ý khi nâng cấp

- Chạy `npm run db:migrate` trong `backend/` (Docker tự chạy). Migration sẽ dừng nếu dữ liệu cũ vi phạm ràng buộc, chẳng hạn phiếu có số tiền bằng 0.
- File sao lưu tải về không chứa mật khẩu. Khi khôi phục, tài khoản đang có trên máy chủ giữ mật khẩu hiện tại; tài khoản không còn trên máy chủ bị khóa cho đến khi được đặt mật khẩu mới.
- Bản sao lưu trên máy chủ nằm trong `BACKUP_DIR` và có chứa mật khẩu đã băm, nên không đưa thư mục này lên Git.

## 5. Chưa làm

- Báo cáo ghi ASP.NET và SQL Server, còn code dùng Express và SQLite. Nhóm cần chọn sửa báo cáo hay sửa code.
- Chưa lưu ảnh chân dung thành viên.
