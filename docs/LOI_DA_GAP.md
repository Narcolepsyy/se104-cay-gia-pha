# Các lỗi đã gặp và cách sửa

Bản ghi của ba đợt sửa ngày 24/12/2026: đợt 1 (mục 1 đến 3) bắt đầu từ commit `5816444` của repo gốc, đợt 2 (mục 4) từ commit `4c457aa`, đợt 3 (mục 5) từ commit `28a27f5`; hai đợt sau theo bản chấm thử dựa trên tiêu chí giảng viên. Yêu cầu đối chiếu là báo cáo SE104 Nhóm 16 (YC1–YC11, BM1–BM11, QĐ1–QĐ11).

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
| YC8 | Chi khen thưởng và phúng viếng vượt định mức; hai phiếu chi gửi cùng lúc làm âm quỹ | Áp định mức QĐ8; ghi quỹ lần lượt; mỗi thành tích chỉ được thưởng một lần (đợt 2) |
| YC8 | Thiếu phiếu in BM8.1, BM8.2 | Mỗi dòng trong sổ quỹ có nút in phiếu |
| YC9 | Con trai của bà cô bên nội bị gọi là "Cậu" | Sửa thành "Chú" |
| YC10 | Tên cây trùng; không giới hạn số cây; quản trị viên sửa được cây của người khác; xóa cây còn dữ liệu không hỏi lại | Chặn trùng; tham số số cây tối đa (mặc định 20); phân quyền theo chủ sở hữu; chỉ xóa được cây rỗng (đợt 2) |
| YC10 | BM10 thiếu quyền của người dùng trên từng cây | Thêm cột "Quyền" |
| YC11 | Cấp quyền nhập liệu cho nhóm Thành viên nhưng máy chủ vẫn chặn; nhóm Khách được cấp quyền ghi; tài khoản Thành viên không cần liên kết | Quyền được cấp có hiệu lực thật; Khách chỉ xem; bắt buộc liên kết |
| YC11 | Đăng nhập sai không giới hạn; chưa có sao lưu tự động | Tạm chặn sau 10 lần sai trong 15 phút; tự sao lưu mỗi 24 giờ, giữ 14 bản |

## 3. Vấn đề gặp trong lúc sửa

- **Prisma không tạo được migration (P3015, P3006):** còn sót một thư mục migration rỗng và một CSDL tạm cũ. Xóa hai thứ này rồi sinh lại. Prisma không hỗ trợ `CHECK`, nên các ràng buộc này được viết tay trong file SQL.
- **Năm test cũ báo lỗi vì trái quy định mới**, ví dụ dùng người đã mất làm chủ trì hoặc đặt sự kiện vui ở quá khứ. Đã đổi dữ liệu đầu vào trong bốn file `members.api`, `events`, `integration`, `extended.api`, không bỏ test nào.
- **Test xưng hô so máy chủ với bản sao thuật toán ở giao diện.** Bản sao này không còn dùng nên đã xóa. Test giữ nguyên 20 cặp; tổ tiên chung mong đợi được lấy từ bản sao cũ và ghi cố định trong test.
- **Khách thấy "Chưa có lịch giỗ" trên trang phả đồ** sau khi dữ liệu được lọc, dù thật ra là không có quyền xem. Các khung này giờ ẩn với người không có quyền.

## 4. Đợt 2: sửa theo tiêu chí giảng viên

| Mã | Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- | :--- |
| F01 | Sửa mục trong danh mục lại sinh ra mục mới, hoặc số tiền trống thành 0 | Giao diện quên gửi mã mục nên máy chủ hiểu là thêm mới; số sai bị ép về 0 | Sửa ngay trên dòng cho cả 8 danh mục, giữ nguyên mã; số âm hoặc trống bị báo lỗi |
| F02 | Hồ sơ thành viên không cho biết quá trình hoạt động | Bảng kết quả không có thao tác chọn; ngăn hồ sơ không đọc sự kiện và phiếu quỹ | Hồ sơ dùng chung có dòng thời gian (sinh, kết hôn, con, thành tích, sự kiện, phiếu), tổng thu chi và nút in |
| F03 | Tham số không có ngày áp dụng | Bảng THAMSO chỉ có tên và giá trị | Migration thêm ngày áp dụng, giá trị trước, người sửa; mỗi tham số có ô giá trị mới riêng |
| F04 | Bấm đúp thì lưu hai lần | Nút không khóa khi đang gửi | Nút dùng chung mờ đi và ghi "Đang lưu..." đến khi có kết quả |
| F05 | Lưu được con sinh sau khi mẹ mất, cha mẹ hoặc cô dâu chú rể quá nhỏ tuổi | Chỉ so ngày sinh của con với ngày sinh cha mẹ | Con không sinh sau ngày mẹ mất, không quá 10 tháng sau ngày cha mất; tuổi tối thiểu là tham số sửa được |
| F06 | Ghi nhầm người mất thì không sửa, không xóa được; ngày mất mâu thuẫn dữ liệu cũ | Máy chủ chỉ so ngày sinh, ngày cưới; màn hình không có cột thao tác | Thêm sửa và xóa; xóa thì trở lại "Còn sống" và lễ giỗ tự tạo mất theo trong cùng giao dịch (còn phiếu phúng viếng thì không xóa được, xem G03) |
| F07 | Một thành tích thưởng được nhiều lần | Phiếu chi không trỏ tới thành tích | Thêm khóa ngoại và ràng buộc duy nhất; không xóa được thành tích đã thưởng |
| F08 | In báo cáo bị cắt dòng, thiếu tên cây và tiêu đề | Khung cuộn cao 420 px không được gỡ khi in | Bản in riêng: đủ dòng, lặp tiêu đề cột, có tên cây, giai đoạn, BM5.1 và BM5.2 |
| F09 | Báo lỗi bằng tiếng Anh của trình duyệt, không rõ ô nào sai | Dùng kiểm tra của trình duyệt; nhiều trang bỏ qua lỗi theo ô mà máy chủ gửi về | `Field` và `HeritageForm` dùng chung: chữ đỏ dưới ô, con trỏ nhảy vào ô sai đầu tiên |
| F10 | Dấu * bắt buộc lúc có lúc không, không có chú thích | Mỗi trang tự viết nhãn | Nhãn dùng chung, có dòng "* bắt buộc nhập" |
| F11 | Nhận tên "12345", "!!!" | Chỉ kiểm tra khác rỗng | Tên phải có chữ cái; chỉ nhận dấu cách, dấu nháy, gạch nối, dấu chấm |
| F12 | Mã mới là chuỗi ngẫu nhiên | Phiếu và thành tích dùng `randomUUID`; mã danh mục đệm cố định 3 chữ số | Mã tăng dần theo mẫu cũ (PT006, TT009), cấp trong giao dịch nên không trùng |
| F13 | Bấm Sửa, Xóa mà như không phản ứng | Form và thông báo nằm ngoài tầm nhìn | Tự cuộn tới form, đặt con trỏ; thông báo dính ở đầu màn hình |
| F14 | Tải lại hoặc bấm Back thì về trang chủ | Màn hình chỉ lưu trong bộ nhớ | Mỗi màn hình có địa chỉ riêng (History API); địa chỉ không có quyền thì báo rõ |
| F15 | Hiện từ kỹ thuật như API, CSDL, HTTP | Thông báo viết cho lập trình viên | Viết lại thông báo; ngày trong thông báo là dd/mm/yyyy |
| F16 | Menu bị cắt chữ, phím tắt lộn xộn | Sắp theo bảng chữ cái của mã; nhãn bị cắt | Sắp theo nghiệp vụ, phím Alt+1 đến Alt+0 tăng dần, nhãn được xuống dòng |
| F17 | Xóa được cả cây đang có dữ liệu | Có đường xóa cưỡng bức | Bỏ đường này; chỉ xóa được cây rỗng, thông báo nêu số thành viên, sự kiện, phiếu |
| F18 | Vừa ghi kết thúc xong, hồ sơ chưa có ngày mất, ngày giỗ | Giao diện chỉ đổi trạng thái thành viên | Cập nhật cả hồ sơ kết thúc và sự kiện sau khi lưu |
| F19 | Báo cáo lỗi vẫn hiện bảng số 0; ô năm trống tự thành số | Ép kiểu khi đang gõ; giữ bảng cũ khi lỗi | Ô trống vẫn trống và báo lỗi; giới hạn 200 năm, từ 1800; lỗi thì không hiện bảng |
| F20 | Ô ngày hiện mm/dd/yyyy trên trình duyệt tiếng Anh | Dùng ô ngày của trình duyệt | `DateInput` luôn là dd/mm/yyyy, giờ 24h, có lịch tiếng Việt (cách gõ sửa lại ở G01) |
| F21 | Phiếu có trước ngày sinh; chi vượt số dư tại ngày chi | Chỉ so với số dư hiện tại | Tính số dư theo từng ngày, cả khi xóa phiếu thu; ngày phiếu không trước ngày sinh |
| F22 | Thành tích sau ngày mất; hai lễ giỗ cho một người | Thiếu kiểm tra | Chặn ở máy chủ; form mở ra chưa chọn thành viên |
| F23 | Chữ lớn vẫn còn chữ 10 px; chữ mờ trên nền sáng | Cỡ chữ đặt bằng px | Đổi sang rem, chữ lớn không dưới 13 px, tương phản từ 4,5:1; phả đồ mở ở cỡ đọc được (85%, xem G12) |
| F24 | Tra cứu, xưng hô nhập sai thì hiện kết quả cũ hoặc im lặng | Không kiểm tra điều kiện lọc | Báo lỗi cạnh ô, ẩn kết quả cũ; in được phiếu BM9 |
| F25 | Nhãn "70–100 tuổi" và năm trên nút viết cứng | Hằng số trong giao diện | Lấy từ danh mục mốc tuổi và năm hiện tại |
| F26 | Trang đăng nhập điền sẵn mật khẩu, hiện "0 cuốn phả", chữ khó hiểu | Dữ liệu chưa tải khi chưa đăng nhập | Ô trống, nút "Đăng nhập", tài khoản dùng thử tách riêng; hết phiên có thông báo |
| F27 | Tên dài không dấu cách làm vỡ bảng | Không giới hạn, không ngắt chữ | Tối đa 100 ký tự, ngắt chữ trong bảng và thông báo |
| F28 | Ký hiệu tiền, nút, màu ô không thống nhất | Mỗi trang định dạng riêng | Dùng chung hàm định dạng tiền "đ", nút và màu cho cả hai nền |
| F29 | Mật khẩu toàn dấu cách được nhận | Chỉ đếm số ký tự | Chặn ở giao diện và máy chủ |
| F30 | File xuất báo cáo lệch cột so với BM5 | BM5.2 thừa cột mã, thiếu STT; BM5.1 không có dòng tổng | Cột trùng BM5.1, BM5.2, có dòng tổng, mở bằng Excel đúng dấu |
| F31 | Một file route chứa nhiều phân hệ | Gom chung từ đầu | Tách route quỹ, thành tích, kết thúc, danh mục; đường dẫn giữ nguyên |

Các kỳ vọng test cũ đã đổi vì trái quy định mới: xóa cây còn dữ liệu nay luôn trả về 409; phiếu khen thưởng gửi mã thành tích thay cho mã loại; con trong một dữ liệu mẫu được dời năm sinh vì cha mẹ quá nhỏ tuổi. Test tự tạo CSDL riêng từ migration và dữ liệu mẫu, không đọc `dev.db`.

## 5. Đợt 3: sửa theo lần chấm lại

| Mã | Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- | :--- |
| G01 | Gõ 24/12/2025 hoặc 24-12-2025 vào ô ngày thì ô hỏng, không lưu được; dán ngày có dấu cách thừa mất số cuối | Ô ngày tự chèn dấu gạch chéo, người dùng gõ thêm thành hai dấu và bị giới hạn độ dài cắt mất số | Tách phần đọc và định dạng ngày ra `utils/typedDate.ts`, có test; gõ liền số, "/", "-", ".", ngày một chữ số, dán ngày và sửa ở giữa đều đúng |
| G02 | Lịch năm này hiện cả sự kiện vui, mừng thọ của năm khác | Chỉ lễ giỗ được tính theo năm | Lịch, bản in và máy chủ dùng cùng điều kiện năm; sau khi lưu sự kiện, lịch chuyển sang năm của sự kiện đó |
| G03 | Xóa hồ sơ kết thúc trong khi còn phiếu chi phúng viếng | Không kiểm tra phiếu quỹ | Chặn xóa, thông báo nêu số phiếu cần xóa trước |
| G04 | In sổ quỹ mất cột Thủ quỹ, dòng bị xé giữa hai trang; sổ quỹ và lịch sự kiện không có tên cây | In thẳng màn hình đang mở | Sổ quỹ, lịch sự kiện và phả đồ dùng `PrintSheet` như các bản in khác; phả đồ in thành bảng thụt theo đời |
| G05 | Mở màn hình khác mà trang vẫn ở giữa chừng | Trình duyệt giữ vị trí cuộn cũ | Mở màn hình mới thì về đầu trang; bấm Back thì trả lại chỗ cũ |
| G06 | Thêm vợ/chồng mà giới tính vẫn để "Nam" | Giá trị mặc định cố định | Chọn sẵn giới tính khác với người được chọn; vẫn đổi được, chỉ nhắc chứ không chặn |
| G07 | Chi phúng viếng nhiều lần vượt định mức | Định mức chỉ so với từng phiếu | Tính tổng theo từng người; thông báo nêu đã chi bao nhiêu, còn bao nhiêu |
| G08 | Ghi hai thành tích giống hệt nhau | Không kiểm tra trùng | Chặn khi trùng người, loại, ngày và nội dung |
| G09 | Người đã mất vẫn chủ trì sự kiện sắp tới, vẫn còn lễ mừng thọ | Ghi kết thúc không xét các sự kiện khác | Chuyển sự kiện sang người chủ trì mới, bỏ lễ mừng thọ sau ngày mất và liệt kê trong thông báo |
| G10 | Lịch ghi "DL: 14/04/2026" kèm "Còn 100 ngày"; trang chủ ghi "Dự kiến" cho lễ đã qua | Ngày hiện theo năm đang xem, còn số ngày tính tới lần giỗ kế tiếp | Ngày đã qua ghi "Đã qua" kèm lần tới và số ngày còn lại; lễ mừng thọ đã qua ghi "Đã tổ chức" |
| G11 | Lịch chọn ngày trong hộp thoại bị cắt | Lịch nằm trong khung cuộn của hộp thoại | Lịch vẽ ở lớp ngoài cùng, tự lật lên khi thiếu chỗ |
| G12 | Phả đồ mở ra bị cắt hai bên, không rõ là kéo được; bấm "Xem toàn cây" thì chữ quá nhỏ | Tỉ lệ và vị trí ban đầu không theo thủy tổ | Mở ở 85%, thủy tổ ở giữa; có dòng nhắc kéo ngang và hai nút trái, phải |
| G13 | Danh xưng ghép kiểu "Ông bác / Ông chú" dù đã biết tuổi | Không so tuổi với ông bà | So ngày sinh với ông bà ruột, cả bên nội và bên ngoại; chỉ ghép khi thiếu dữ liệu |
| G14 | Phiếu quỹ không sửa được, tài khoản không xóa được trên màn hình | Thiếu chức năng | Thêm sửa phiếu (mã không đổi, kiểm tra như lúc lập) và xóa tài khoản |
| G15 | Nút "Xuất Excel" lại tải về file CSV | Nhãn sai | Nút ghi "Xuất CSV" |
| G16 | Menu bị che dòng cuối khi bật chữ lớn | Khoảng cách dòng quá rộng | Thu gọn khoảng cách, thấy đủ 12 mục ở màn hình 1366x768 |
| G17 | Định mức 0 báo "từ 1 đ đến 0 đ" | Câu báo ghép từ hai giới hạn | Ghi rõ "Định mức hiện là 0 đ nên không chi được" |
| G18 | Thông báo thành công cũ còn lại khi lần lưu sau bị lỗi | Không xóa thông báo trước khi kiểm tra | Mọi trang có thông báo đều xóa thông báo cũ khi bấm Lưu hoặc Xóa |
| G19 | Rà soát tạo lễ mừng thọ đã qua; lễ giỗ hiện ngay ngày mất; Back làm mất bộ lọc; xưng hô ở cây trống không giải thích; ô chọn cắt chữ | Rà soát không so với hôm nay; lịch tính cả năm mất; bộ lọc chỉ nằm trong bộ nhớ của trang | Không tạo lễ đã qua và nói lý do; giỗ đầu bắt đầu từ năm sau; giữ bộ lọc theo từng bước Back; có câu hướng dẫn; nới rộng ô chọn |

Một kỳ vọng test cũ đã đổi: rà soát mừng thọ của năm 2026 trước đây phải tạo 3 lễ, nay dùng năm sau vì ngày mùng 4 Tết 2026 đã qua.

## 6. Đợt 4: lỗi nhỏ ở lần chấm thứ ba

| Mã | Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- | :--- |
| H01 | Phiếu thăm hỏi lúc còn sống bị tính là phúng viếng, nên không lập được phiếu viếng thật | Không so ngày chi với ngày mất | Chỉ phiếu từ ngày mất trở đi mới tính vào định mức và chặn xóa hồ sơ; không dời được ngày mất ra sau phiếu viếng đã lập |
| H02 | Sửa phiếu thưởng nhiều lần thì ghi chú bị lặp chữ | Tên loại thành tích được ghép vào ghi chú rồi cắt ra theo dấu chấm | Ghi chú chỉ giữ phần người dùng nhập; tên thành tích lấy từ bản ghi được thưởng |
| H03 | Ô chọn cắt chữ ở màn hình Kết thúc và Phiếu chi | Các cột chia đều nhau | Nới cột chứa nội dung dài |
| H04 | Tài khoản Thành viên có lựa chọn "Không liên kết" nhưng lại bắt buộc liên kết | Dùng chung một nhãn cho mọi nhóm | Ghi "Chọn thành viên" khi bắt buộc |
| H05 | Khôi phục thành công mà thông báo lỗi cũ còn ở góc màn hình | Lỗi sao lưu hiện ở hai chỗ | Chỉ hiện trong thẻ Sao lưu |

## 7. Đợt 5: sửa giao diện theo nguyên tắc thiết kế của giảng viên

| Mã | Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- | :--- |
| U01, U10 | Nút Lưu có 7 tên và 5 biểu tượng; Thêm, Sửa, In, Làm mới mỗi trang một kiểu | Mỗi trang tự viết nút | Mỗi việc một nút dùng chung trong `actions.tsx`; form chỉ còn Hủy và Lưu |
| U02 | Tìm thấy thành viên rồi vẫn phải sang màn hình khác tìm lại để sửa | Tra cứu và hồ sơ không nối với form sửa | Thêm nút Sửa trên từng dòng và trong hồ sơ; lưu hoặc hủy xong về đúng kết quả đang tìm; tài khoản không có quyền thì không thấy nút |
| U03 | Trang báo không có quyền không có lối ra | Chỉ có một câu chữ | Có tên màn hình và nút Đóng về Phả đồ |
| U04 | Bản in nhiều trang chỉ có tiêu đề ở trang đầu | Tiêu đề nằm ngoài bảng | `PrintSheet` đặt tiêu đề, tên cây và kỳ vào phần đầu bảng để trình duyệt lặp lại |
| U05, U12, U23 | Chữ 9–11 px, xem toàn cây thì tên còn 6 px; chữ xám quá nhạt | Cỡ và màu ghi thẳng ở từng chỗ | Chữ bảng và form từ 14 px, không chữ nào dưới 12 px; xem toàn cây dùng thẻ chỉ có tên; chữ phụ đạt 4,5:1 |
| U06, U27 | Báo cáo dài mất biểu đồ, quỹ và trang chủ chỉ có số | Biểu đồ chỉ vẽ được ít cột | Bộ biểu đồ dùng chung, tự gộp năm hoặc quý, có đơn vị, chú thích và số trên cột, in được |
| U07 | Sổ quỹ không chọn được kỳ | Chỉ lọc theo loại phiếu | Chọn tháng, quý, năm hoặc khoảng ngày; có tồn đầu kỳ, tổng thu, tổng chi, tồn cuối kỳ trên màn hình, bản in và CSV |
| U08, U15 | Con trỏ chạy ra sau hộp thoại; mở màn hình phải bấm chuột vào ô đầu | Mỗi hộp thoại tự xử lý phím | `useFocusTrap` dùng chung; lịch có Hôm nay và Đóng |
| U09 | Chữ trên ảnh ở trang đăng nhập khó đọc | Chữ đặt thẳng lên ảnh | Chữ nằm trên khối nền đặc |
| U21, U24, U26 | Ba phông chữ, 45 màu chữ; bảng nền tối cuộn thì chữ lẫn vào tiêu đề | Mã màu rải trong trang, nền tiêu đề trong suốt | Một phông kèm sẵn trong app, một bộ màu trong `index.css`, tiêu đề bảng nền đặc |
| U13, U14 | Form tiếp nhận không chia nhóm; báo cáo và khung lọc xếp lộn xộn | Các ô nối nhau thành một khối | Chia nhóm Quan hệ và Thông tin cá nhân; báo cáo theo thứ tự chọn năm, tổng hợp, biểu đồ, bảng |
| U16 | Bấm nhầm menu hay Esc là mất hết chữ đang gõ | Không so với dữ liệu đã lưu | Hỏi lại khi rời form có thay đổi, kể cả nút Back, đổi cây và đăng xuất |
| U17 | Xóa chỉ hỏi "Chắc chắn?" | Nút xóa đổi chữ tại chỗ | Hộp thoại nêu tên đối tượng và hậu quả, con trỏ đặt ở Hủy |
| U18, U28 | Mất mạng thì ghi 0 kết quả; nút đóng thông báo nhỏ và mờ | Lỗi và không có dữ liệu dùng chung một câu | Dải báo chung có Thử lại và Đóng, bảng ghi "Chưa tải được danh sách" |
| U19 | Hai màn hình không có phím tắt, không có chỗ xem phím | Danh sách phím nằm trong khung trang | 12 màn hình đều có phím; bảng Phím tắt mở bằng nút hoặc `F1`; phím đổi nền thành `Alt+T` |
| U11, U20, U22 | Ô số liệu lệch hàng; hàng nút đặt chỗ khác nhau; ô đang chọn viền đỏ như báo lỗi | Căn giữa theo nội dung, màu đỏ dùng cho mọi việc | Bốn ô cùng một mẫu; nút chính ngoài cùng bên phải; ô đang chọn viền xanh ngọc, đỏ chỉ cho lỗi và xóa |
| U25 | Gõ số tiền không có dấu chấm nên dễ thừa số 0 | Ô nhập số thường | Ô số tiền tự chia nhóm ba số khi gõ |

## 8. Đợt 6: sửa giao diện theo lần chấm lại

| Mã | Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- | :--- |
| V01 | Dán `1500000.50` vào ô số tiền thì thành 150.000.050 đ rồi lưu luôn; `2,5 triệu` thành 25, `-2000000` thành 2.000.000 | Ô nhập xóa mọi ký tự không phải số | `utils/typedMoney.ts` chỉ nhận số nguyên có dấu nhóm đúng chỗ, kèm hoặc không kèm đ, VND; nội dung khác được giữ nguyên, báo lỗi dưới ô và không cho lưu |
| V02 | Sửa giữa số tiền thì con trỏ nhảy về cuối, xóa nhầm chữ số; Ctrl+Z không dùng được | Đặt lại con trỏ theo giá trị mới của React | Tính số và vị trí con trỏ cùng lúc bằng một hàm thuần; Backspace ở dấu chấm xóa chữ số trước nó; ô tự giữ lịch sử hoàn tác |
| V03, V04 | Cột của hai nhóm năm dính nhau; số trên cột chồng lên nhau hoặc bị cột bên che | Cột chia đều hết chỗ, số không có chỗ riêng | Mỗi nhóm có khoảng cách riêng; biểu đồ nhiều dãy ghi số thành hàng dưới trục; đơn vị tự đổi nghìn, triệu, tỷ; màn hình hẹp thì cuộn ngang |
| V05 | Chọn 01/02 đến 07/02 mà biểu đồ vẽ cả tháng và ghi sai tồn quỹ | Mốc thời gian không cắt theo khoảng đã chọn | `timeGroups` chỉ trả về phần nằm trong khoảng; biểu đồ, bảng và dòng tổng cùng tính bằng `utils/fund.ts` |
| V06 | Tìm trên phả đồ báo "Tìm thấy 1" nhưng không thấy người đó | Chỉ tô viền, không cuộn | Tự cuộn tới người đầu tiên và tô đậm; Enter hoặc nút Người kế tiếp, Người trước để xem lần lượt; tìm không cần dấu |
| V07 | Lưu phiếu xong mà sổ không hiện phiếu đó, thông báo không có số phiếu | Bộ lọc loại phiếu không đổi theo | Bộ lọc và kỳ xem tự mở rộng khi che mất phiếu; thông báo ghi số phiếu và số tiền. Các danh sách khác cũng vậy |
| V08 | Ngày lọc sai mà sổ ghi "0 chứng từ" | Không phân biệt lọc sai với không có dữ liệu | Ghi "Bộ lọc chưa hợp lệ" và chỉ chỗ sửa |
| V09 | Cuộn sổ quỹ thì mất tên cột | Chỉ báo cáo năm có tiêu đề cố định | Mọi bảng dùng `table-scroll`, tên cột đứng yên dưới thanh trên cùng và dưới dải thông báo |
| V10 | Bản in: chữ "đ" rớt dòng, bốn dòng tổng bị tách trang | Cột tiền cố định 15%, mỗi dòng tổng là một dòng rời | Cột tiền, ngày, mã rộng theo nội dung; bốn dòng tổng nằm trong một nhóm không tách trang |
| V11 | Nút Làm mới rớt hàng, ô ngày giỗ cao hơn, mũi tên đè thẻ, khoảng trống dài dưới phả đồ | Chỗ trống tính thiếu ở từng trang | Các bộ lọc nằm một hàng; ô ngày giỗ dùng `Field`; mũi tên nằm ở dòng hướng dẫn; mừng thọ và lời bạt chuyển xuống dưới cây |
| V12, U08 | Lưu hoặc xóa xong thì con trỏ mất, phải Tab lại từ menu | Nút mở đã bị vẽ lại hoặc bị xóa | `useFocusKeeper` đưa con trỏ về nút đó, nút cùng loại ở dòng kế bên, hoặc tiêu đề danh sách |
| U01 | Trang Quy định còn "Lưu tham số", "Lưu danh mục" | `SaveButton` cho đổi tên | Mọi nút chỉ ghi "Lưu"; tiêu đề khung nói rõ đang lưu gì |

## 9. Đợt 7: năm lỗi nhỏ của lần chấm thứ ba

| Mã | Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- | :--- |
| X01 | Gõ tên trên phả đồ với tốc độ bình thường thì trang cuộn đi rồi bị kéo ngược về ô nhập, không thấy người tìm được | Trình duyệt cuộn về ô đang gõ ở mỗi phím, còn phả đồ chỉ cuộn khi kết quả đổi | Khung tìm kiếm dính dưới thanh trên cùng khi đang tìm; mỗi phím gõ thêm đều hẹn cuộn lại, có chừa chỗ cho khung này |
| X02 | Bật chữ lớn, lọc sổ quỹ theo tháng thì mất số tháng và năm bị cắt | Các ô bị ép co lại trên một hàng | Chữ lớn hoặc màn hình dưới 1366 px thì bộ lọc được xuống hàng |
| X03 | Màn hình 1280 px: nút Sửa, Xóa của bảng thành viên nằm ngoài khung, dòng sổ quỹ cao | Độ rộng cột tối thiểu dành cho điện thoại áp dụng cả cho máy tính | Chỉ áp dụng dưới 1024 px |
| X04 | Đang tìm mà chọn số đời thì ô chọn tự nhảy về đủ đời | Mở lại đủ đời mỗi khi người tìm được bị ẩn | Chỉ mở lại khi tìm mới hoặc chuyển người; người dùng tự chọn thì giữ nguyên và ghi rõ người đó đang ẩn. Sau đó đã bỏ ô chọn số đời, phả đồ luôn hiện đủ |
| X05 | Thông báo dài ba dòng che tên cột | Vị trí tên cột tính theo thông báo một dòng | Tên cột bám theo chiều cao thật của thông báo |
| X06 | Tạo cây mới xong nhưng vẫn làm việc trên cây cũ, trái bước 5 của yêu cầu 10 trong báo cáo | Lưu xong chỉ tải lại danh sách | Chuyển sang cây vừa tạo và ghi rõ trong thông báo |

## 10. Đợt 8: nhiều người cùng dùng, mỗi cây có chủ riêng

| Mã | Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- | :--- |
| Y01 | Khách và mọi tài khoản tải được mọi cây, kể cả địa chỉ, ngày sinh người còn sống | Máy chủ chỉ kiểm tra quyền theo cây khi ghi, không kiểm tra khi đọc | Mọi đường đọc đều kiểm tra quyền xem; cây mặc định riêng tư; cây công khai ẩn địa chỉ, ngày sinh người còn sống |
| Y02 | Người thường không tự tạo được tài khoản và cây | Chỉ quản trị tạo tài khoản, chỉ nhóm Quản trị tạo cây | Có đăng ký; ai cũng tạo được cây và là chủ cây đó |
| Y03 | Hai tài khoản không có cách tự nhiên để xem chung một cây | Quyền chỉ suy ra từ người tạo và người được liên kết | Bảng `CHIASECAY`: chủ cây mời với quyền Xem hoặc Sửa, người được mời đồng ý mới thấy cây |
| Y04 | Quản trị gốc xem và sửa được cây của mọi người | Có ngoại lệ cho tài khoản `admin` | Bỏ ngoại lệ; quản trị chỉ lo tài khoản, quy định và sao lưu. File sao lưu vẫn chứa toàn bộ dữ liệu |
| Y05 | Hai người lạ không thể đặt cây trùng tên | Tên cây phải duy nhất trên toàn hệ thống | Tên chỉ cần duy nhất trong các cây của cùng một chủ |
| Y06 | Người ngoài họ được mời chỉ xem vẫn thấy địa chỉ, ngày sinh người còn sống | Chỉ ẩn với người xem cây công khai | Ẩn cả với người được mời quyền Xem mà không gắn với ai trong cây; ẩn luôn lễ mừng thọ vì lộ năm sinh |

## 11. Lưu ý khi nâng cấp

- Sau migration `share_trees`, mọi cây đang có đều thành riêng tư. Chủ cây vào Quản lý đa phả hệ, bấm Chia sẻ để mời người hoặc bật công khai cho khách xem.

- Chạy `npm run db:migrate` trong `backend/` (Docker tự chạy). Migration sẽ dừng nếu dữ liệu cũ vi phạm ràng buộc, chẳng hạn phiếu có số tiền bằng 0.
- File sao lưu tải về không chứa mật khẩu. Khi khôi phục, tài khoản đang có trên máy chủ giữ mật khẩu hiện tại; tài khoản không còn trên máy chủ bị khóa cho đến khi được đặt mật khẩu mới.
- File sao lưu tạo trước đợt 2 vẫn khôi phục được: tham số nhận ngày áp dụng mặc định 01/01/2025, phiếu thưởng cũ được gắn với thành tích khi khớp duy nhất theo người nhận và định mức.
- Bản sao lưu trên máy chủ nằm trong `BACKUP_DIR` và có chứa mật khẩu đã băm, nên không đưa thư mục này lên Git.

## 12. Chưa làm

- Báo cáo ghi ASP.NET và SQL Server, còn code dùng Express và SQLite. Nhóm cần chọn sửa báo cáo hay sửa code.
- Chưa lưu ảnh chân dung thành viên.
