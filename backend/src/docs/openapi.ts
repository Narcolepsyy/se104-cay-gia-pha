export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Gia Phả Việt API — SE104.R11 Nhóm 16 (UIT)',
    version: '1.0.0',
    description:
      'REST API cho Hệ thống Quản lý Cây Gia Phả với lược đồ CSDL 23 bảng chuẩn Chương 4 báo cáo SE104.',
  },
  servers: [{ url: 'http://localhost:4000/api', description: 'Local development server' }],
  paths: {
    '/': {
      get: {
        summary: 'API metadata & danh sách endpoint gốc',
        responses: {
          '200': { description: 'Trả về ActionResult chứa thông tin phiên bản API' },
        },
      },
    },
    '/health': {
      get: {
        summary: 'Kiểm tra trạng thái server và kết nối CSDL 23 bảng',
        responses: {
          '200': { description: 'Hệ thống hoạt động bình thường' },
          '503': { description: 'Không thể kết nối CSDL' },
        },
      },
    },
    '/trees/{treeId}/members': {
      get: {
        summary: 'Tra cứu thành viên đa tiêu chí (BM3, QĐ3)',
        description:
          'Lọc kết hợp theo họ tên (gần đúng, không phân biệt dấu), đời, giới tính, quê quán, nghề nghiệp, trạng thái, khoảng năm sinh; có phân trang và sắp xếp. Mặc định sắp xếp Đời tăng dần → Ngày sinh. Mỗi dòng gồm STT, Họ tên, Ngày sinh, Đời, tên Cha, tên Mẹ.',
        parameters: [
          { name: 'treeId', in: 'path', required: true, description: 'Mã cây gia phả, ví dụ CGP01', schema: { type: 'string' } },
          { name: 'q', in: 'query', description: 'Từ khóa họ tên hoặc mã thành viên', schema: { type: 'string' } },
          { name: 'doi', in: 'query', description: 'Đời (lọc chính xác)', schema: { type: 'integer' } },
          { name: 'gioiTinh', in: 'query', description: 'Nam | Nữ', schema: { type: 'string', enum: ['Nam', 'Nữ'] } },
          { name: 'maQueQuan', in: 'query', description: 'Mã quê quán', schema: { type: 'string' } },
          { name: 'maNgheNghiep', in: 'query', description: 'Mã nghề nghiệp', schema: { type: 'string' } },
          { name: 'trangThai', in: 'query', description: 'Còn sống | Đã mất', schema: { type: 'string', enum: ['Còn sống', 'Đã mất'] } },
          { name: 'namSinhTu', in: 'query', description: 'Năm sinh từ (bao gồm)', schema: { type: 'integer' } },
          { name: 'namSinhDen', in: 'query', description: 'Năm sinh đến (bao gồm)', schema: { type: 'integer' } },
          { name: 'page', in: 'query', description: 'Trang (mặc định 1)', schema: { type: 'integer' } },
          { name: 'pageSize', in: 'query', description: 'Số dòng mỗi trang (mặc định 20, tối đa 5000)', schema: { type: 'integer' } },
          { name: 'sortBy', in: 'query', description: 'doi | ngaySinh | hoTen | maThanhVien', schema: { type: 'string', enum: ['doi', 'ngaySinh', 'hoTen', 'maThanhVien'] } },
          { name: 'sortDir', in: 'query', description: 'asc | desc', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: {
          '200': { description: 'ActionResult chứa items, pagination, totalInTree' },
          '400': { description: 'Tham số tra cứu không hợp lệ' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
    },
    '/openapi.json': {
      get: {
        summary: 'Tài liệu OpenAPI 3.0 dạng JSON',
        responses: {
          '200': { description: 'OpenAPI 3.0 specification' },
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Đăng nhập hệ thống bằng tài khoản & mật khẩu (cấp JWT)',
        responses: {
          '200': { description: 'Đăng nhập thành công, trả về token, account, role, permissions' },
          '400': { description: 'Dữ liệu đầu vào không hợp lệ' },
          '401': { description: 'Sai tên đăng nhập hoặc mật khẩu' },
          '403': { description: 'Tài khoản bị khóa' },
        },
      },
    },
    '/auth/guest': {
      post: {
        summary: 'Đăng nhập nhanh chế độ Khách tra cứu (cấp JWT NQ_GUEST)',
        responses: {
          '200': { description: 'Đăng nhập thành công' },
          '403': { description: 'Tài khoản khách tra cứu hiện đang bị khóa' },
        },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Lấy thông tin phiên đăng nhập hiện tại và danh sách quyền động',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Thông tin tài khoản, vai trò và danh sách quyền' },
          '401': { description: 'Thiếu hoặc sai JWT' },
          '403': { description: 'Tài khoản bị khóa' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Làm mới JWT phiên đăng nhập và đồng bộ quyền động',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Cấp lại JWT mới kèm thông tin tài khoản & quyền' },
          '401': { description: 'Token hết hạn hoặc không hợp lệ' },
          '403': { description: 'Tài khoản bị khóa' },
        },
      },
    },
    '/bootstrap': {
      get: {
        summary: 'Tải toàn bộ dữ liệu 23 bảng đã ẩn matKhauHash để khởi tạo trạng thái Frontend',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Snapshot CSDL 23 bảng dạng GenealogyDatabase' },
          '401': { description: 'Chưa xác thực' },
        },
      },
    },
    '/backup/export': {
      get: {
        summary: 'Xuất bản sao lưu JSON toàn vẹn 23 bảng từ CSDL (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Dữ liệu sao lưu gồm exportedAt, schemaVersion, database' },
          '401': { description: 'Chưa xác thực' },
          '403': { description: 'Không đủ quyền' },
        },
      },
    },
    '/auth/change-password': {
      put: {
        summary: 'Đổi mật khẩu tài khoản đang đăng nhập',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Đổi mật khẩu thành công' },
          '400': { description: 'Mật khẩu cũ sai hoặc mật khẩu mới không hợp lệ' },
          '401': { description: 'Chưa xác thực' },
        },
      },
      post: {
        summary: 'Đổi mật khẩu tài khoản đang đăng nhập (alias POST)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Đổi mật khẩu thành công' },
          '400': { description: 'Mật khẩu cũ sai hoặc mật khẩu mới không hợp lệ' },
          '401': { description: 'Chưa xác thực' },
        },
      },
    },
    '/accounts': {
      get: {
        summary: 'Lấy danh sách tài khoản người dùng (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'maNhomQuyen', in: 'query', schema: { type: 'string' } },
          { name: 'trangThai', in: 'query', schema: { type: 'string', enum: ['Kích hoạt', 'Khóa'] } },
        ],
        responses: {
          '200': { description: 'Danh sách tài khoản (ẩn matKhauHash)' },
          '401': { description: 'Chưa đăng nhập' },
          '403': { description: 'Không đủ quyền' },
        },
      },
      post: {
        summary: 'Tạo tài khoản mới, kiểm tra ràng buộc 1 thành viên – 1 tài khoản (QĐ11)',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Tạo tài khoản thành công' },
          '400': { description: 'Dữ liệu không hợp lệ' },
          '403': { description: 'Không đủ quyền' },
          '409': { description: 'Trùng tên đăng nhập hoặc thành viên đã gắn tài khoản khác' },
        },
      },
    },
    '/accounts/{username}': {
      get: {
        summary: 'Lấy chi tiết tài khoản theo tên đăng nhập',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Thông tin tài khoản' },
          '404': { description: 'Không tìm thấy tài khoản' },
        },
      },
      put: {
        summary: 'Cập nhật tài khoản (nhóm quyền, trạng thái, mật khẩu, liên kết thành viên QĐ11)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Cập nhật thành công' },
          '400': { description: 'Vi phạm ràng buộc nghiệp vụ' },
          '404': { description: 'Không tìm thấy tài khoản' },
          '409': { description: 'Xung đột QĐ11' },
        },
      },
      delete: {
        summary: 'Xóa tài khoản người dùng (bảo vệ admin và người tạo cây)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Xóa thành công' },
          '400': { description: 'Không thể xóa admin hoặc chính mình' },
          '404': { description: 'Không tìm thấy tài khoản' },
          '409': { description: 'Tài khoản đang là người tạo cây gia phả' },
        },
      },
    },
    '/accounts/{username}/status': {
      patch: {
        summary: 'Khóa / mở khóa trạng thái tài khoản',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Cập nhật trạng thái thành công' },
          '400': { description: 'Không thể khóa admin hoặc chính mình' },
          '404': { description: 'Không tìm thấy tài khoản' },
        },
      },
    },
    '/roles': {
      get: {
        summary: 'Lấy ma trận phân quyền đầy đủ (NHOMNGUOIDUNG, CHUCNANG, PHANQUYEN)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Ma trận phân quyền' },
          '403': { description: 'Không đủ quyền' },
        },
      },
      post: {
        summary: 'Tạo nhóm quyền mới kèm danh sách chức năng',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Tạo nhóm quyền thành công' },
          '409': { description: 'Trùng mã hoặc tên nhóm quyền' },
        },
      },
    },
    '/roles/{id}/permissions': {
      get: {
        summary: 'Lấy danh sách quyền của một nhóm người dùng',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Danh sách mã chức năng được cấp' },
          '404': { description: 'Không tìm thấy nhóm quyền' },
        },
      },
      put: {
        summary: 'Cập nhật toàn bộ danh sách quyền của một nhóm người dùng',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Cập nhật thành công' },
          '400': { description: 'Mã chức năng không hợp lệ hoặc vi phạm bảo vệ NQ_ADMIN' },
          '404': { description: 'Không tìm thấy nhóm quyền' },
        },
      },
    },
    '/trees/{treeId}/events': {
      get: {
        summary: 'Lấy danh sách sự kiện / lịch giỗ / mừng thọ theo cây gia phả (BM7, QĐ7)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'year', in: 'query', schema: { type: 'integer' } },
          { name: 'loaiSuKien', in: 'query', schema: { type: 'string', enum: ['Giỗ', 'Mừng thọ', 'Sự kiện vui'] } },
          { name: 'thangAmLich', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 12 } },
          { name: 'onlyUpcoming', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
          { name: 'asOf', in: 'query', schema: { type: 'string', example: '2026-11-24' } },
        ],
        responses: {
          '200': { description: 'Danh sách sự kiện kèm ngày Dương lịch quy đổi và nhắc giỗ' },
          '403': { description: 'Không có quyền truy cập su-kien' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
      post: {
        summary: 'Thêm mới sự kiện dòng họ (tự động tính Âm lịch từ Dương lịch)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '201': { description: 'Tạo sự kiện thành công' },
          '400': { description: 'Dữ liệu không hợp lệ hoặc thành viên khác cây' },
          '403': { description: 'Không có quyền ghi su-kien' },
        },
      },
    },
    '/trees/{treeId}/events/upcoming': {
      get: {
        summary: 'Lọc ngày giỗ sắp tới theo THAMSO.SoNgayNhacGioTruoc & phát hiện Mừng thọ theo MOCTUOIMUNGTHO',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'year', in: 'query', schema: { type: 'integer' } },
          { name: 'asOf', in: 'query', schema: { type: 'string', example: '2026-11-24' } },
          { name: 'withinDays', in: 'query', schema: { type: 'integer' } },
        ],
        responses: {
          '200': { description: 'Danh sách nhắc giỗ sắp tới và ứng viên mừng thọ' },
          '403': { description: 'Không có quyền truy cập su-kien' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
    },
    '/trees/{treeId}/events/scan-longevity': {
      post: {
        summary: 'Tự động quét và tạo sự kiện Mừng thọ còn thiếu cho năm được chọn',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Kết quả rà soát và danh sách sự kiện vừa tạo' },
          '403': { description: 'Không có quyền ghi su-kien' },
        },
      },
    },
    '/trees/{treeId}/events/{eventId}': {
      put: {
        summary: 'Cập nhật sự kiện (người chủ trì, địa điểm, ghi chú, ngày diễn ra)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'eventId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Cập nhật thành công' },
          '403': { description: 'Không có quyền ghi su-kien' },
          '404': { description: 'Không tìm thấy sự kiện' },
        },
      },
      delete: {
        summary: 'Xóa sự kiện (chặn xóa sự kiện Giỗ gắn liền KETTHUC)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'eventId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Xóa thành công' },
          '403': { description: 'Không có quyền ghi su-kien' },
          '404': { description: 'Không tìm thấy sự kiện' },
          '409': { description: 'Sự kiện Giỗ gắn liền hồ sơ kết thúc' },
        },
      },
    },
    '/trees/{treeId}/kinship/resolve': {
      post: {
        summary: 'Tra cứu quan hệ huyết thống & xưng hô 2 chiều bằng thuật toán LCA (BM9, QĐ9)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Trả về LCA, đường đi huyết thống và danh xưng 2 chiều' },
          '400': { description: 'Trùng thành viên hoặc hai thành viên khác cây gia phả' },
          '403': { description: 'Không có quyền truy cập xung-ho' },
          '404': { description: 'Không tìm thấy cây hoặc thành viên' },
        },
      },
    },
    '/kinship/rules': {
      get: {
        summary: 'Lấy danh sách bảng quy tắc xưng hô (QUYTACXUNGHO)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Danh sách quy tắc xưng hô' },
          '403': { description: 'Không có quyền truy cập xung-ho' },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ActionResult: {
        type: 'object',
        required: ['ok', 'message'],
        properties: {
          ok: { type: 'boolean' },
          message: { type: 'string' },
          data: {},
        },
      },
    },
  },
};
