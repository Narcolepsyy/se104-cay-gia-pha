export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Gia Phả Việt API — SE104.R11 Nhóm 16 (UIT)',
    version: '1.0.0',
    description:
      'REST API cho Hệ thống Quản lý Cây Gia Phả với lược đồ CSDL 24 bảng chuẩn Chương 4 báo cáo SE104, tích hợp xác thực JWT & phân quyền động RBAC (MH01–MH13).',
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
        summary: 'Kiểm tra trạng thái server và kết nối CSDL 24 bảng',
        responses: {
          '200': { description: 'Hệ thống hoạt động bình thường' },
          '503': { description: 'Không thể kết nối CSDL' },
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
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Đăng nhập hệ thống bằng tài khoản & mật khẩu (cấp JWT)',
        responses: {
          '200': { description: 'Đăng nhập thành công, trả về token, account, role, permissions' },
          '400': { description: 'Dữ liệu đầu vào không hợp lệ' },
          '401': { description: 'Sai tên đăng nhập hoặc mật khẩu' },
          '403': { description: 'Tài khoản bị khóa' },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Tự đăng ký tài khoản nhóm Thành viên, trả về phiên đăng nhập như /auth/login',
        responses: {
          '201': { description: 'Đã tạo tài khoản và đăng nhập' },
          '400': { description: 'Dữ liệu đầu vào không hợp lệ' },
          '409': { description: 'Tên đăng nhập đã tồn tại' },
          '429': { description: 'Đăng ký quá nhiều lần từ một địa chỉ' },
        },
      },
    },
    '/auth/guest': {
      post: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Đăng nhập nhanh chế độ Khách tra cứu (cấp JWT NQ_GUEST)',
        responses: {
          '200': { description: 'Đăng nhập thành công' },
          '403': { description: 'Tài khoản khách tra cứu hiện đang bị khóa' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth & RBAC (MH01, MH13)'],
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
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Làm mới JWT phiên đăng nhập và đồng bộ quyền động',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Cấp lại JWT mới kèm thông tin tài khoản & quyền' },
          '401': { description: 'Token hết hạn hoặc không hợp lệ' },
          '403': { description: 'Tài khoản bị khóa' },
        },
      },
    },
    '/auth/change-password': {
      put: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Đổi mật khẩu tài khoản đang đăng nhập',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Đổi mật khẩu thành công' },
          '400': { description: 'Mật khẩu cũ sai hoặc mật khẩu mới không hợp lệ' },
          '401': { description: 'Chưa xác thực' },
        },
      },
      post: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Đổi mật khẩu tài khoản đang đăng nhập (alias POST)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Đổi mật khẩu thành công' },
          '400': { description: 'Mật khẩu cũ sai hoặc mật khẩu mới không hợp lệ' },
          '401': { description: 'Chưa xác thực' },
        },
      },
    },
    '/bootstrap': {
      get: {
        tags: ['Integration'],
        summary: 'Tải dữ liệu khởi tạo cho Frontend, lọc theo quyền và cây của tài khoản',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Snapshot CSDL 24 bảng dạng GenealogyDatabase' },
          '401': { description: 'Chưa xác thực' },
        },
      },
    },
    '/backup/export': {
      get: {
        tags: ['Integration'],
        summary: 'Xuất bản sao lưu JSON toàn vẹn 24 bảng từ CSDL (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Dữ liệu sao lưu gồm exportedAt, schemaVersion, database' },
          '401': { description: 'Chưa xác thực' },
          '403': { description: 'Không đủ quyền' },
        },
      },
    },
    '/backup/restore': {
      post: {
        tags: ['Integration'],
        summary: 'Khôi phục dữ liệu từ file sao lưu (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
        responses: {
          '200': { description: 'Đã khôi phục' },
          '400': { description: 'File sao lưu không hợp lệ, dữ liệu giữ nguyên' },
          '403': { description: 'Không đủ quyền' },
        },
      },
    },
    '/backups': {
      get: {
        tags: ['Integration'],
        summary: 'Danh sách bản sao lưu trên máy chủ (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Danh sách bản sao lưu' },
          '403': { description: 'Không đủ quyền' },
        },
      },
      post: {
        tags: ['Integration'],
        summary: 'Tạo bản sao lưu trên máy chủ (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Đã tạo bản sao lưu' },
          '403': { description: 'Không đủ quyền' },
        },
      },
    },
    '/backups/{fileName}': {
      get: {
        tags: ['Integration'],
        summary: 'Tải một bản sao lưu, không kèm mật khẩu (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'fileName', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Nội dung bản sao lưu' },
          '404': { description: 'Không tìm thấy bản sao lưu' },
          '403': { description: 'Không đủ quyền' },
        },
      },
    },
    '/backups/{fileName}/restore': {
      post: {
        tags: ['Integration'],
        summary: 'Khôi phục từ bản sao lưu trên máy chủ (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'fileName', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Đã khôi phục' },
          '404': { description: 'Không tìm thấy bản sao lưu' },
          '403': { description: 'Không đủ quyền' },
        },
      },
    },
    '/accounts': {
      get: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Lấy danh sách tài khoản người dùng (RBAC: tai-khoan)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách tài khoản' }, '403': { description: 'Không đủ quyền' } },
      },
      post: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Tạo tài khoản mới (QĐ11)',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Tạo tài khoản thành công' }, '409': { description: 'Trùng username hoặc mã thành viên' } },
      },
    },
    '/accounts/{username}': {
      get: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Lấy chi tiết tài khoản theo tên đăng nhập',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Chi tiết tài khoản' }, '404': { description: 'Không tìm thấy' } },
      },
      put: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Cập nhật tài khoản',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Cập nhật thành công' }, '409': { description: 'Xung đột QĐ11' } },
      },
      delete: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Xóa tài khoản',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Xóa thành công' }, '400': { description: 'Tài khoản admin hoặc chính tài khoản đang đăng nhập' }, '409': { description: 'Tài khoản đang là người tạo cây' } },
      },
    },
    '/accounts/{username}/status': {
      patch: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Khóa / mở khóa tài khoản',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Cập nhật trạng thái thành công' } },
      },
    },
    '/roles': {
      get: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Lấy ma trận phân quyền',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Ma trận phân quyền' } },
      },
      post: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Tạo nhóm quyền mới',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Tạo nhóm quyền thành công' } },
      },
    },
    '/roles/{id}/permissions': {
      get: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Lấy quyền của nhóm người dùng',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Danh sách mã chức năng' } },
      },
      put: {
        tags: ['Auth & RBAC (MH01, MH13)'],
        summary: 'Cập nhật quyền của nhóm người dùng',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Cập nhật thành công' } },
      },
    },
    '/trees': {
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Danh sách cây gia phả kèm số thành viên, số đời (RBAC: da-pha-he)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách cây gia phả' } },
      },
      post: {
        tags: ['Trees (MH12)'],
        summary: 'Tạo cây gia phả mới (người tạo lấy từ JWT)',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Đã khởi tạo cây gia phả' }, '403': { description: 'Không có quyền ghi' } },
      },
    },
    '/trees/{treeId}': {
      parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Chi tiết cây gia phả',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Thông tin cây gia phả' }, '404': { description: 'Không tìm thấy' } },
      },
      put: {
        tags: ['Trees (MH12)'],
        summary: 'Cập nhật thông tin cây gia phả',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Đã cập nhật' }, '404': { description: 'Không tìm thấy' } },
      },
      delete: {
        tags: ['Trees (MH12)'],
        summary: 'Xóa cây gia phả rỗng',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Đã xóa' },
          '409': { description: 'Cây duy nhất, hoặc còn thành viên, sự kiện, phiếu thu chi (kèm số lượng)' },
        },
      },
    },
    '/trees/public': {
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Tìm cây công khai theo tên, tối đa 20 kết quả',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }],
        responses: { '200': { description: 'Các cây công khai khớp tên' } },
      },
    },
    '/trees/{treeId}/shares': {
      parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Danh sách người được mời (chỉ chủ cây)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách chia sẻ' }, '403': { description: 'Không phải chủ cây' } },
      },
      post: {
        tags: ['Trees (MH12)'],
        summary: 'Mời một tài khoản xem hoặc sửa cây (chỉ chủ cây)',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Đã gửi lời mời' },
          '404': { description: 'Không có tài khoản này' },
          '409': { description: 'Đã mời, hoặc thành viên đã gắn với tài khoản khác' },
        },
      },
    },
    '/trees/{treeId}/shares/{username}': {
      parameters: [
        { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'username', in: 'path', required: true, schema: { type: 'string' } },
      ],
      put: {
        tags: ['Trees (MH12)'],
        summary: 'Đổi quyền hoặc thành viên gắn với người được mời (chỉ chủ cây)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Đã cập nhật' } },
      },
      delete: {
        tags: ['Trees (MH12)'],
        summary: 'Thu hồi lời mời hoặc quyền xem (chỉ chủ cây)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Đã thu hồi' } },
      },
    },
    '/trees/{treeId}/me': {
      put: {
        tags: ['Trees (MH12)'],
        summary: 'Chủ cây chọn mình là ai trong cây',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Đã lưu' } },
      },
    },
    '/invitations/{treeId}/accept': {
      post: {
        tags: ['Trees (MH12)'],
        summary: 'Đồng ý lời mời vào cây',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Đã vào cây' }, '404': { description: 'Lời mời không còn hiệu lực' } },
      },
    },
    '/invitations/{treeId}': {
      delete: {
        tags: ['Trees (MH12)'],
        summary: 'Từ chối lời mời, hoặc rời cây đã nhận',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Đã gỡ khỏi danh sách' } },
      },
    },
    '/trees/{treeId}/summary': {
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Thống kê tổng quan theo cây gia phả',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Số liệu tổng quan' } },
      },
    },
    '/trees/{treeId}/export': {
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Xuất JSON dữ liệu riêng của một cây gia phả',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Dữ liệu cây gia phả đã xuất' } },
      },
    },
    '/trees/{treeId}/members': {
      get: {
        tags: ['Members (MH03, MH05)'],
        summary: 'Tra cứu thành viên đa tiêu chí BM3 có phân trang, lọc không dấu (RBAC: tra-cuu)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'doi', in: 'query', schema: { type: 'integer' } },
          { name: 'gioiTinh', in: 'query', schema: { type: 'string', enum: ['Nam', 'Nữ'] } },
          { name: 'maQueQuan', in: 'query', schema: { type: 'string' } },
          { name: 'maNgheNghiep', in: 'query', schema: { type: 'string' } },
          { name: 'trangThai', in: 'query', schema: { type: 'string', enum: ['Còn sống', 'Đã mất'] } },
          { name: 'namSinhTu', in: 'query', schema: { type: 'integer' } },
          { name: 'namSinhDen', in: 'query', schema: { type: 'integer' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'pageSize', in: 'query', schema: { type: 'integer' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['doi', 'ngaySinh', 'hoTen', 'maThanhVien'] } },
          { name: 'sortDir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: { '200': { description: 'Danh sách phân trang và thống kê' }, '404': { description: 'Không tìm thấy cây' } },
      },
      post: {
        tags: ['Members (MH03, MH05)'],
        summary: 'Tiếp nhận thành viên mới kiểm tra QĐ1 (RBAC write: tiep-nhan)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Tiếp nhận thành công' }, '400': { description: 'Vi phạm QĐ1' } },
      },
    },
    '/trees/{treeId}/members/all': {
      get: {
        tags: ['Members (MH03, MH05)'],
        summary: 'Lấy toàn bộ danh sách thành viên thô của cây cho dropdown/bảng quản lý',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Mảng ThanhVien[]' } },
      },
    },
    '/members/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      put: {
        tags: ['Members (MH03, MH05)'],
        summary: 'Cập nhật hồ sơ thành viên (RBAC write: tiep-nhan)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Cập nhật thành công' } },
      },
      delete: {
        tags: ['Members (MH03, MH05)'],
        summary: 'Xóa hồ sơ thành viên (RBAC write: tiep-nhan)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Xóa thành công' }, '409': { description: 'Còn dữ liệu tham chiếu' } },
      },
    },
    '/trees/{treeId}/graph': {
      get: {
        tags: ['Graph (MH02)'],
        summary: 'Lấy dữ liệu sơ đồ phả đồ (members, links, stats) (RBAC: dashboard)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Dữ liệu đồ thị gia phả' } },
      },
    },
    '/trees/{treeId}/deaths': {
      parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        tags: ['Deaths (MH06)'],
        summary: 'Danh sách hồ sơ kết thúc kèm sự kiện giỗ',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách KETTHUC' } },
      },
      post: {
        tags: ['Deaths (MH06)'],
        summary: 'Ghi nhận kết thúc, tạo lịch giỗ Âm lịch, chuyển sự kiện người mất chủ trì (RBAC write: ket-thuc)',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Ghi nhận thành công' } },
      },
    },
    '/trees/{treeId}/deaths/{id}': {
      parameters: [
        { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
      ],
      put: {
        tags: ['Deaths (MH06)'],
        summary: 'Sửa hồ sơ kết thúc, ngày giỗ đổi theo ngày mất (RBAC write: ket-thuc)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Cập nhật thành công' }, '400': { description: 'Ngày mất mâu thuẫn dữ liệu đã có' } },
      },
      delete: {
        tags: ['Deaths (MH06)'],
        summary: 'Xóa hồ sơ kết thúc: thành viên về "Còn sống", lễ giỗ tự tạo bị xóa theo (RBAC write: ket-thuc)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Đã xóa' }, '404': { description: 'Không tìm thấy' }, '409': { description: 'Còn phiếu chi phúng viếng cho người này' } },
      },
    },
    '/trees/{treeId}/achievements': {
      parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        tags: ['Achievements (MH04)'],
        summary: 'Danh sách thành tích theo cây',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách GHINHANTHANHTICH' } },
      },
      post: {
        tags: ['Achievements (MH04)'],
        summary: 'Ghi nhận thành tích mới (RBAC write: thanh-tich)',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Ghi nhận thành công' }, '409': { description: 'Trùng người, loại, ngày và nội dung' } },
      },
    },
    '/trees/{treeId}/achievements/{id}': {
      parameters: [
        { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
      ],
      put: {
        tags: ['Achievements (MH04)'],
        summary: 'Cập nhật thành tích (RBAC write: thanh-tich)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Cập nhật thành công' } },
      },
      delete: {
        tags: ['Achievements (MH04)'],
        summary: 'Xóa thành tích (RBAC write: thanh-tich)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Xóa thành công' }, '409': { description: 'Thành tích đã được chi thưởng' } },
      },
    },
    '/trees/{treeId}/reports/demographics': {
      get: {
        tags: ['Reports (MH07)'],
        summary: 'Báo cáo tăng giảm thành viên BM5.1 (RBAC: bao-cao)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'fromYear', in: 'query', schema: { type: 'integer' } },
          { name: 'toYear', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Dữ liệu báo cáo BM5.1' } },
      },
    },
    '/trees/{treeId}/reports/achievements': {
      get: {
        tags: ['Reports (MH07)'],
        summary: 'Báo cáo thành tích năm BM5.2 (RBAC: bao-cao)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'fromYear', in: 'query', schema: { type: 'integer' } },
          { name: 'toYear', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Dữ liệu báo cáo BM5.2' } },
      },
    },
    '/settings': {
      get: {
        tags: ['Settings (MH08)'],
        summary: 'Lấy toàn bộ danh mục và tham số hệ thống',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh mục & tham số' } },
      },
    },
    '/settings/death-catalogs': {
      get: {
        tags: ['Settings (MH08)'],
        summary: 'Lấy danh mục nguyên nhân mất & địa điểm mai táng',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh mục kết thúc' } },
      },
    },
    '/settings/achievement-types': {
      get: {
        tags: ['Settings (MH08)'],
        summary: 'Lấy danh mục loại thành tích & định mức khen thưởng',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách loại thành tích' } },
      },
    },
    '/settings/params': {
      get: {
        tags: ['Settings (MH08)'],
        summary: 'Lấy tham số kèm ngày áp dụng, giá trị trước đó, người sửa và giới hạn cho phép',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách THAMSO' } },
      },
      put: {
        tags: ['Settings (MH08)'],
        summary: 'Đổi một hoặc nhiều tham số; ngày áp dụng là hôm nay (RBAC write: quy-dinh)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Cập nhật thành công' } },
      },
    },
    '/settings/catalogs/{catalog}': {
      post: {
        tags: ['Settings (MH08)'],
        summary: 'Thêm mục danh mục (RBAC write: quy-dinh)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'catalog', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Thêm thành công' } },
      },
    },
    '/settings/catalogs/{catalog}/{id}': {
      parameters: [
        { name: 'catalog', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
      ],
      put: {
        tags: ['Settings (MH08)'],
        summary: 'Cập nhật mục danh mục (RBAC write: quy-dinh)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Cập nhật thành công' } },
      },
      delete: {
        tags: ['Settings (MH08)'],
        summary: 'Xóa mục danh mục (RBAC write: quy-dinh)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Xóa thành công' }, '409': { description: 'Đang được sử dụng' } },
      },
    },
    '/trees/{treeId}/fund/receipts': {
      parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        tags: ['Clan Fund (MH10)'],
        summary: 'Danh sách phiếu thu (RBAC: quy-dong-ho)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách PHIEUTHUQUY' } },
      },
      post: {
        tags: ['Clan Fund (MH10)'],
        summary: 'Lập phiếu thu (RBAC write: quy-dong-ho + liên kết thành viên)',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Đã lập phiếu thu' } },
      },
    },
    '/trees/{treeId}/fund/receipts/{id}': {
      put: {
        tags: ['Clan Fund (MH10)'],
        summary: 'Sửa phiếu thu, kiểm tra như khi lập; mã phiếu không đổi (RBAC write: quy-dong-ho + liên kết thành viên)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Đã cập nhật' }, '404': { description: 'Không tìm thấy' }, '409': { description: 'Làm tồn quỹ âm' } },
      },
      delete: {
        tags: ['Clan Fund (MH10)'],
        summary: 'Xóa phiếu thu (chặn làm âm quỹ)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Đã xóa' }, '409': { description: 'Làm tồn quỹ âm' } },
      },
    },
    '/trees/{treeId}/fund/disbursements': {
      parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        tags: ['Clan Fund (MH10)'],
        summary: 'Danh sách phiếu chi (RBAC: quy-dong-ho)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách PHIEUCHIQUY' } },
      },
      post: {
        tags: ['Clan Fund (MH10)'],
        summary:
          'Lập phiếu chi (RBAC write: quy-dong-ho + liên kết thành viên). Khen thưởng phải có achievementId',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Đã lập phiếu chi' }, '409': { description: 'Vượt tồn quỹ tính đến ngày chi, hoặc thành tích đã được thưởng' } },
      },
    },
    '/trees/{treeId}/fund/disbursements/{id}': {
      put: {
        tags: ['Clan Fund (MH10)'],
        summary: 'Sửa phiếu chi, kiểm tra như khi lập; mã phiếu không đổi (RBAC write: quy-dong-ho + liên kết thành viên)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Đã cập nhật' }, '404': { description: 'Không tìm thấy' }, '409': { description: 'Vượt tồn quỹ tính đến ngày chi, hoặc thành tích đã được thưởng' } },
      },
      delete: {
        tags: ['Clan Fund (MH10)'],
        summary: 'Xóa phiếu chi',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Đã xóa' } },
      },
    },
    '/trees/{treeId}/fund/summary': {
      get: {
        tags: ['Clan Fund (MH10)'],
        summary: 'Tổng hợp thu, chi và tồn quỹ (RBAC: quy-dong-ho)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Tổng thu/chi/tồn quỹ' } },
      },
    },
    '/trees/{treeId}/events': {
      get: {
        tags: ['Events (MH09)'],
        summary: 'Lấy danh sách sự kiện / lịch giỗ / mừng thọ (RBAC: su-kien)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Danh sách sự kiện' } },
      },
      post: {
        tags: ['Events (MH09)'],
        summary: 'Thêm mới sự kiện (RBAC write: su-kien)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Tạo sự kiện thành công' } },
      },
    },
    '/trees/{treeId}/events/upcoming': {
      get: {
        tags: ['Events (MH09)'],
        summary: 'Lọc ngày giỗ sắp tới & phát hiện Mừng thọ theo cấu hình động',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Nhắc giỗ và ứng viên mừng thọ' } },
      },
    },
    '/trees/{treeId}/events/scan-longevity': {
      post: {
        tags: ['Events (MH09)'],
        summary: 'Rà soát và tạo sự kiện Mừng thọ còn thiếu; không tạo khi mùng 4 Tết đã qua',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Kết quả rà soát' } },
      },
    },
    '/trees/{treeId}/events/{eventId}': {
      put: {
        tags: ['Events (MH09)'],
        summary: 'Cập nhật sự kiện (RBAC write: su-kien)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'eventId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Cập nhật thành công' } },
      },
      delete: {
        tags: ['Events (MH09)'],
        summary: 'Xóa sự kiện (chặn xóa sự kiện Giỗ gắn liền KETTHUC)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'eventId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Xóa thành công' }, '409': { description: 'Gắn liền hồ sơ kết thúc' } },
      },
    },
    '/trees/{treeId}/kinship/resolve': {
      post: {
        tags: ['Kinship (MH11)'],
        summary: 'Tra cứu quan hệ huyết thống & xưng hô 2 chiều bằng LCA (RBAC: xung-ho)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Kết quả LCA và xưng hô 2 chiều' } },
      },
    },
    '/kinship/rules': {
      get: {
        tags: ['Kinship (MH11)'],
        summary: 'Lấy danh sách quy tắc xưng hô QUYTACXUNGHO',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Danh sách quy tắc' } },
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
