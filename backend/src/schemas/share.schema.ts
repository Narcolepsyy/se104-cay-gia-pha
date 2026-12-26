import { z } from 'zod';

const QUYEN = ['Xem', 'Sửa'] as const;
const quyen = z.enum(QUYEN, { errorMap: () => ({ message: 'Hãy chọn quyền Xem hoặc Sửa.' }) });

/** Bỏ trống nghĩa là người này không thuộc dòng họ. */
const memberId = z
  .string()
  .trim()
  .nullable()
  .transform((value) => value || null);

export const shareInputSchema = z.object({
  tenDangNhap: z
    .string({ required_error: 'Vui lòng nhập tên đăng nhập.' })
    .trim()
    .min(1, 'Vui lòng nhập tên đăng nhập.')
    .max(50, 'Tên đăng nhập tối đa 50 ký tự.'),
  quyen,
  maThanhVien: memberId.optional(),
});

export const shareUpdateSchema = z.object({
  quyen: quyen.optional(),
  maThanhVien: memberId.optional(),
});

export const ownerMemberSchema = z.object({ maThanhVien: memberId });

export const publicSearchSchema = z.object({
  q: z.string().trim().max(100, 'Từ khóa tối đa 100 ký tự.').default(''),
});

export type ShareInput = z.infer<typeof shareInputSchema>;
export type ShareUpdate = z.infer<typeof shareUpdateSchema>;
