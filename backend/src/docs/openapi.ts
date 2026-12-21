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
    },
  },
};
