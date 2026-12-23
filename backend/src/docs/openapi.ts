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
    '/openapi.json': {
      get: {
        summary: 'Tài liệu OpenAPI 3.0 dạng JSON',
        responses: {
          '200': { description: 'OpenAPI 3.0 specification' },
        },
      },
    },
    '/trees': {
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Danh sách cây gia phả kèm số thành viên, số đời',
        responses: {
          '200': { description: 'ActionResult chứa mảng cây gia phả' },
        },
      },
      post: {
        tags: ['Trees (MH12)'],
        summary: 'Khởi tạo cây gia phả mới (BM10, QĐ10)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TreeInput' },
            },
          },
        },
        responses: {
          '201': { description: 'Đã tạo cây' },
          '400': { description: 'Dữ liệu không hợp lệ' },
        },
      },
    },
    '/trees/{treeId}': {
      parameters: [
        {
          name: 'treeId',
          in: 'path',
          required: true,
          schema: { type: 'string' },
          description: 'ID của cây gia phả',
        },
      ],
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Xem chi tiết một cây gia phả',
        responses: {
          '200': { description: 'ActionResult chứa thông tin cây gia phả' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
      put: {
        tags: ['Trees (MH12)'],
        summary: 'Cập nhật thông tin cây gia phả',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TreeInput' },
            },
          },
        },
        responses: {
          '200': { description: 'Đã cập nhật cây gia phả' },
          '400': { description: 'Dữ liệu không hợp lệ' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
      delete: {
        tags: ['Trees (MH12)'],
        summary: 'Xóa cây gia phả',
        responses: {
          '200': { description: 'Đã xóa cây gia phả' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
    },
    '/trees/{treeId}/summary': {
      parameters: [
        {
          name: 'treeId',
          in: 'path',
          required: true,
          schema: { type: 'string' },
          description: 'ID của cây gia phả',
        },
      ],
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Thống kê tóm tắt của cây gia phả',
        responses: {
          '200': { description: 'ActionResult chứa dữ liệu thống kê tóm tắt' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
    },
    '/trees/{treeId}/export': {
      parameters: [
        {
          name: 'treeId',
          in: 'path',
          required: true,
          schema: { type: 'string' },
          description: 'ID của cây gia phả',
        },
      ],
      get: {
        tags: ['Trees (MH12)'],
        summary: 'Xuất dữ liệu cây gia phả',
        responses: {
          '200': { description: 'Dữ liệu cây gia phả đã xuất' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
    },
  },
  components: {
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
      TreeInput: {
        type: 'object',
        required: ['tenCayGiaPha', 'loaiCay'],
        properties: {
          tenCayGiaPha: { type: 'string', maxLength: 120 },
          loaiCay: { type: 'string', enum: ['Họ Nội', 'Họ Ngoại', 'Vợ/Chồng', 'Chi nhánh'] },
          moTaLoiBat: { type: 'string', maxLength: 2000 },
        },
      },
    },
  },
};
