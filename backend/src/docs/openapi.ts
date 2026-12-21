const treeIdParam = { name: 'treeId', in: 'path', required: true, schema: { type: 'string' } };
const catalogParam = { name: 'catalog', in: 'path', required: true, schema: { type: 'string' } };
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
const yearParams = [{ name: 'fromYear', in: 'query', required: true, schema: { type: 'integer' } }, { name: 'toYear', in: 'query', required: true, schema: { type: 'integer' } }];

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
    '/auth/login': { post: { summary: 'Đăng nhập và nhận JWT', responses: { '200': { description: 'JWT và tài khoản' }, '401': { description: 'Sai thông tin đăng nhập' } } } },
    '/settings': { get: { summary: 'Lấy toàn bộ danh mục và tham số', responses: { '200': { description: 'Danh mục và tham số hiện tại' } } } },
    '/settings/catalogs/{catalog}': { parameters: [catalogParam], post: { summary: 'Thêm mục danh mục (quản trị)', responses: { '201': { description: 'Mục vừa tạo' } } } },
    '/settings/catalogs/{catalog}/{id}': { parameters: [catalogParam, idParam], put: { summary: 'Cập nhật mục danh mục (quản trị)', responses: { '200': { description: 'Mục đã cập nhật' } } }, delete: { summary: 'Xóa mục danh mục chưa được tham chiếu (quản trị)', responses: { '200': { description: 'Mục đã xóa' }, '409': { description: 'Mục đang được sử dụng' } } } },
    '/settings/params': { get: { summary: 'Lấy tham số hệ thống', responses: { '200': { description: 'Tham số hiện tại' } } }, put: { summary: 'Cập nhật hai tham số hệ thống (quản trị)', responses: { '200': { description: 'Tham số đã cập nhật' } } } },
    '/trees/{treeId}/reports/demographics': { parameters: [treeIdParam, ...yearParams], get: { summary: 'Báo cáo tăng giảm theo khoảng năm BM5.1', responses: { '200': { description: 'Số sinh, kết hôn, mất theo năm' } } } },
    '/trees/{treeId}/reports/achievements': { parameters: [treeIdParam, ...yearParams], get: { summary: 'Báo cáo thành tích theo khoảng năm BM5.2', responses: { '200': { description: 'Số lượng theo năm và loại thành tích' } } } },
    '/trees/{treeId}/fund/receipts': { parameters: [treeIdParam], get: { summary: 'Danh sách phiếu thu', responses: { '200': { description: 'Phiếu thu' } } }, post: { summary: 'Lập phiếu thu (Thủ quỹ/Tộc trưởng)', responses: { '201': { description: 'Phiếu thu vừa lập' } } } },
    '/trees/{treeId}/fund/receipts/{id}': { parameters: [treeIdParam, idParam], delete: { summary: 'Xóa phiếu thu (Thủ quỹ/Tộc trưởng)', responses: { '200': { description: 'Phiếu đã xóa' } } } },
    '/trees/{treeId}/fund/disbursements': { parameters: [treeIdParam], get: { summary: 'Danh sách phiếu chi', responses: { '200': { description: 'Phiếu chi' } } }, post: { summary: 'Lập phiếu chi (Thủ quỹ/Tộc trưởng)', responses: { '201': { description: 'Phiếu chi vừa lập' }, '409': { description: 'Chi vượt tồn quỹ' } } } },
    '/trees/{treeId}/fund/disbursements/{id}': { parameters: [treeIdParam, idParam], delete: { summary: 'Xóa phiếu chi (Thủ quỹ/Tộc trưởng)', responses: { '200': { description: 'Phiếu đã xóa' } } } },
    '/trees/{treeId}/fund/summary': { parameters: [treeIdParam], get: { summary: 'Tổng thu, tổng chi, tồn quỹ và phân tích theo loại', responses: { '200': { description: 'Tổng hợp quỹ' } } } },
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
    '/trees/{treeId}/graph': {
      get: {
        summary: 'Lấy dữ liệu sơ đồ gia phả (MH02) theo cây',
        description:
          'Trả về danh sách thành viên thuộc cây, các liên kết cha-con / vợ-chồng đã khử trùng và thống kê tổng quan.',
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Dữ liệu TreeGraph gồm members, links và stats' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
    },
    '/trees/{treeId}/members': {
      get: {
        summary: 'Lấy danh sách thành viên thuộc một cây gia phả',
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Danh sách ThanhVien thuộc cây gia phả' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
      post: {
        summary: 'Tiếp nhận thành viên mới (BM1, QĐ1)',
        description:
          'Tự động tính cấp Đời (Thủy tổ = 1, Con = Đời cha/mẹ + 1, Vợ/Chồng = cùng Đời), suy luận maCha/maMe theo giới tính và vợ/chồng đã ghi nhận, kiểm tra ngày sinh/ngày phát sinh và danh mục.',
        parameters: [{ name: 'treeId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateMemberRequest' },
            },
          },
        },
        responses: {
          '201': { description: 'Đã tiếp nhận thành viên mới' },
          '400': { description: 'Dữ liệu, ngày tháng, danh mục hoặc quy tắc QĐ1 không hợp lệ' },
          '404': { description: 'Không tìm thấy cây gia phả' },
        },
      },
    },
    '/members/{id}': {
      put: {
        summary: 'Cập nhật hồ sơ thành viên theo mã',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateMemberRequest' },
            },
          },
        },
        responses: {
          '200': { description: 'Đã cập nhật thành viên' },
          '400': { description: 'Dữ liệu hoặc ràng buộc quan hệ/ngày sinh không hợp lệ' },
          '404': { description: 'Không tìm thấy thành viên' },
          '409': { description: 'Xung đột giới tính với con cái đã liên kết' },
        },
      },
      delete: {
        summary: 'Xóa thành viên theo mã',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Đã xóa thành viên' },
          '404': { description: 'Không tìm thấy thành viên' },
          '409': { description: 'Thành viên đang được tham chiếu bởi hồ sơ khác' },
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
      TreeGraph: {
        type: 'object',
        properties: {
          members: {
            type: 'array',
            items: { $ref: '#/components/schemas/ThanhVien' },
          },
          links: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                source: { type: 'string' },
                target: { type: 'string' },
                type: { type: 'string', enum: ['parent-child', 'spouse'] },
              },
            },
          },
          stats: {
            type: 'object',
            properties: {
              total: { type: 'integer' },
              living: { type: 'integer' },
              deceased: { type: 'integer' },
              generations: { type: 'integer' },
              byGeneration: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    generation: { type: 'integer' },
                    count: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
      ThanhVien: {
        type: 'object',
        properties: {
          maThanhVien: { type: 'string' },
          maCayGiaPha: { type: 'string' },
          maThanhVienCu: { type: 'string', nullable: true },
          maLoaiQuanHe: { type: 'string', nullable: true },
          maCha: { type: 'string', nullable: true },
          maMe: { type: 'string', nullable: true },
          ngayPhatSinh: { type: 'string', example: '2026-05-01' },
          hoTen: { type: 'string' },
          gioiTinh: { type: 'string', enum: ['Nam', 'Nữ'] },
          ngayGioSinh: { type: 'string', example: '2026-05-01T08:00' },
          maQueQuan: { type: 'string' },
          maNgheNghiep: { type: 'string' },
          diaChi: { type: 'string' },
          doi: { type: 'integer', minimum: 1 },
          trangThai: { type: 'string', enum: ['Còn sống', 'Đã mất'] },
        },
      },
      CreateMemberRequest: {
        type: 'object',
        required: ['hoTen', 'gioiTinh', 'ngayGioSinh', 'ngayPhatSinh', 'maQueQuan', 'maNgheNghiep'],
        properties: {
          hoTen: { type: 'string' },
          gioiTinh: { type: 'string', enum: ['Nam', 'Nữ'] },
          ngayGioSinh: { type: 'string', example: '2026-05-01T08:00' },
          ngayPhatSinh: { type: 'string', example: '2026-05-01' },
          maQueQuan: { type: 'string', example: 'QQ01' },
          maNgheNghiep: { type: 'string', example: 'NN13' },
          diaChi: { type: 'string' },
          maThanhVienCu: { type: 'string', nullable: true },
          maLoaiQuanHe: { type: 'string', nullable: true },
          maChaMeConLai: { type: 'string', nullable: true },
          maCha: { type: 'string', nullable: true },
          maMe: { type: 'string', nullable: true },
        },
      },
      UpdateMemberRequest: {
        type: 'object',
        properties: {
          hoTen: { type: 'string' },
          gioiTinh: { type: 'string', enum: ['Nam', 'Nữ'] },
          ngayGioSinh: { type: 'string' },
          ngayPhatSinh: { type: 'string' },
          maQueQuan: { type: 'string' },
          maNgheNghiep: { type: 'string' },
          diaChi: { type: 'string' },
          maThanhVienCu: { type: 'string', nullable: true },
          maLoaiQuanHe: { type: 'string', nullable: true },
          maChaMeConLai: { type: 'string', nullable: true },
          maCha: { type: 'string', nullable: true },
          maMe: { type: 'string', nullable: true },
        },
      },
    },
  },
};
