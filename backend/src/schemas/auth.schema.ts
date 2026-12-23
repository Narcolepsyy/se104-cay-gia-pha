import { z } from 'zod';

const emptyToNull = (val: unknown) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? null : trimmed;
  }
  return val;
};

export const loginSchema = z.preprocess(
  (raw) => {
    if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      return {
        tenDangNhap: obj.tenDangNhap ?? obj.username,
        matKhau: obj.matKhau ?? obj.password,
      };
    }
    return raw;
  },
  z.object({
    tenDangNhap: z.string({ required_error: 'Vui lòng nhập tên đăng nhập.' }).trim().min(1, 'Vui lòng nhập tên đăng nhập.'),
    matKhau: z.string({ required_error: 'Vui lòng nhập mật khẩu.' }).min(1, 'Vui lòng nhập mật khẩu.'),
  })
);

export const changePasswordSchema = z.preprocess(
  (raw) => {
    if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      return {
        matKhauCu: obj.matKhauCu ?? obj.currentPassword,
        matKhauMoi: obj.matKhauMoi ?? obj.newPassword,
      };
    }
    return raw;
  },
  z.object({
    matKhauCu: z.string({ required_error: 'Vui lòng nhập mật khẩu hiện tại.' }).min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    matKhauMoi: z.string({ required_error: 'Vui lòng nhập mật khẩu mới.' }).min(6, 'Mật khẩu mới phải có tối thiểu 6 ký tự.'),
  })
);

export const accountStatusEnum = z.enum(['Kích hoạt', 'Khóa']);

export const createAccountSchema = z.object({
  tenDangNhap: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập phải có tối thiểu 3 ký tự.')
    .max(50, 'Tên đăng nhập tối đa 50 ký tự.')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Tên đăng nhập chỉ được gồm chữ cái, số, dấu chấm, gạch dưới hoặc gạch nối.'),
  matKhau: z.string().min(6, 'Mật khẩu khởi tạo phải có tối thiểu 6 ký tự.'),
  maThanhVien: z.preprocess(emptyToNull, z.string().nullable().optional()),
  maNhomQuyen: z.string().trim().min(1, 'Vui lòng chọn nhóm quyền.'),
  trangThai: accountStatusEnum.optional().default('Kích hoạt'),
  hoTenHienThi: z.string().trim().max(120).optional(),
});

export const updateAccountSchema = z.object({
  matKhau: z.preprocess(
    (val) => {
      if (typeof val === 'string' && val.trim() === '') return undefined;
      return val;
    },
    z.string().min(6, 'Mật khẩu mới phải có tối thiểu 6 ký tự.').optional()
  ),
  maThanhVien: z.preprocess(emptyToNull, z.string().nullable().optional()),
  maNhomQuyen: z.string().trim().min(1, 'Mã nhóm quyền không được để trống.').optional(),
  trangThai: accountStatusEnum.optional(),
  hoTenHienThi: z.string().trim().max(120).optional(),
});

export const updateAccountStatusSchema = z.object({
  trangThai: accountStatusEnum,
});

export const listAccountsQuerySchema = z.object({
  search: z.string().trim().optional(),
  maNhomQuyen: z.string().trim().optional(),
  trangThai: accountStatusEnum.optional(),
});

export const createRoleSchema = z.object({
  maNhomQuyen: z
    .string()
    .trim()
    .min(2, 'Mã nhóm quyền tối thiểu 2 ký tự.')
    .max(32, 'Mã nhóm quyền tối đa 32 ký tự.')
    .regex(/^[A-Z0-9_]+$/i, 'Mã nhóm quyền chỉ gồm chữ cái, số và dấu gạch dưới.'),
  tenNhomQuyen: z.string().trim().min(2, 'Tên nhóm quyền tối thiểu 2 ký tự.').max(100),
  moTa: z.string().trim().max(500).optional().default(''),
  permissions: z.array(z.string().trim().min(1)).optional().default(['dashboard']),
});

export const updateRolePermissionsSchema = z.object({
  permissions: z.array(z.string().trim().min(1)),
});
