import { z } from 'zod';
import { MAX_NAME_LENGTH, titleText } from '../utils/text.js';

const emptyToNull = (val: unknown) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? null : trimmed;
  }
  return val;
};

const newPassword = z
  .string({ required_error: 'Vui lòng nhập mật khẩu.' })
  .min(1, 'Vui lòng nhập mật khẩu.')
  .refine((value) => value.trim().length > 0, 'Mật khẩu không được chỉ gồm khoảng trắng.')
  .refine((value) => value.length >= 6, 'Mật khẩu phải có ít nhất 6 ký tự.')
  .refine((value) => value.length <= 72, 'Mật khẩu tối đa 72 ký tự.');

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
    matKhauMoi: newPassword,
  })
);

const displayName = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  titleText('Tên hiển thị', MAX_NAME_LENGTH).optional()
);

export const accountStatusEnum = z.enum(['Kích hoạt', 'Khóa']);

const username = z
  .string({ required_error: 'Vui lòng nhập tên đăng nhập.' })
  .trim()
  .min(1, 'Vui lòng nhập tên đăng nhập.')
  .min(3, 'Tên đăng nhập phải có tối thiểu 3 ký tự.')
  .max(50, 'Tên đăng nhập tối đa 50 ký tự.')
  .regex(/^[a-zA-Z0-9._-]+$/, 'Tên đăng nhập chỉ gồm chữ cái không dấu, số, dấu chấm, gạch dưới hoặc gạch nối.');

/** Người dùng tự đăng ký: chỉ ba ô, nhóm quyền do hệ thống đặt. */
export const registerSchema = z.object({
  tenDangNhap: username,
  matKhau: newPassword,
  hoTenHienThi: titleText('Họ và tên', MAX_NAME_LENGTH),
});

export const createAccountSchema = z.object({
  tenDangNhap: username,
  matKhau: newPassword,
  maThanhVien: z.preprocess(emptyToNull, z.string().nullable().optional()),
  maNhomQuyen: z.string().trim().min(1, 'Vui lòng chọn nhóm quyền.'),
  trangThai: accountStatusEnum.optional().default('Kích hoạt'),
  hoTenHienThi: displayName,
});

export const updateAccountSchema = z.object({
  matKhau: z.preprocess((value) => (value === '' ? undefined : value), newPassword.optional()),
  maThanhVien: z.preprocess(emptyToNull, z.string().nullable().optional()),
  maNhomQuyen: z.string().trim().min(1, 'Mã nhóm quyền không được để trống.').optional(),
  trangThai: accountStatusEnum.optional(),
  hoTenHienThi: displayName,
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
