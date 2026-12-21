import { z } from 'zod';

const nullableIdSchema = z
  .string()
  .trim()
  .max(50, 'Mã định danh không được vượt quá 50 ký tự.')
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

export const createMemberSchema = z.object({
  hoTen: z
    .string({ required_error: 'Vui lòng nhập Họ và tên thành viên.' })
    .trim()
    .min(1, 'Họ và tên không được để trống.')
    .max(200, 'Họ và tên không được vượt quá 200 ký tự.'),
  gioiTinh: z.enum(['Nam', 'Nữ'], {
    errorMap: () => ({ message: 'Giới tính chỉ chấp nhận "Nam" hoặc "Nữ".' }),
  }),
  ngayGioSinh: z
    .string({ required_error: 'Vui lòng nhập Ngày giờ sinh.' })
    .trim()
    .min(1, 'Ngày giờ sinh không được để trống.'),
  ngayPhatSinh: z
    .string({ required_error: 'Vui lòng nhập Ngày phát sinh quan hệ.' })
    .trim()
    .min(1, 'Ngày phát sinh quan hệ không được để trống.'),
  maQueQuan: z
    .string({ required_error: 'Vui lòng chọn Quê quán.' })
    .trim()
    .min(1, 'Quê quán không được để trống.'),
  maNgheNghiep: z
    .string({ required_error: 'Vui lòng chọn Nghề nghiệp.' })
    .trim()
    .min(1, 'Nghề nghiệp không được để trống.'),
  diaChi: z
    .string()
    .trim()
    .max(500, 'Địa chỉ không được vượt quá 500 ký tự.')
    .optional()
    .default(''),
  maThanhVienCu: nullableIdSchema,
  maLoaiQuanHe: nullableIdSchema,
  maChaMeConLai: nullableIdSchema,
  maCha: nullableIdSchema,
  maMe: nullableIdSchema,
});

export const updateMemberSchema = z
  .object({
    hoTen: z
      .string()
      .trim()
      .min(1, 'Họ và tên không được để trống.')
      .max(200, 'Họ và tên không được vượt quá 200 ký tự.')
      .optional(),
    gioiTinh: z
      .enum(['Nam', 'Nữ'], {
        errorMap: () => ({ message: 'Giới tính chỉ chấp nhận "Nam" hoặc "Nữ".' }),
      })
      .optional(),
    ngayGioSinh: z.string().trim().min(1, 'Ngày giờ sinh không được để trống.').optional(),
    ngayPhatSinh: z
      .string()
      .trim()
      .min(1, 'Ngày phát sinh quan hệ không được để trống.')
      .optional(),
    maQueQuan: z.string().trim().min(1, 'Quê quán không được để trống.').optional(),
    maNgheNghiep: z.string().trim().min(1, 'Nghề nghiệp không được để trống.').optional(),
    diaChi: z.string().trim().max(500, 'Địa chỉ không được vượt quá 500 ký tự.').optional(),
    maThanhVienCu: nullableIdSchema,
    maLoaiQuanHe: nullableIdSchema,
    maChaMeConLai: nullableIdSchema,
    maCha: nullableIdSchema,
    maMe: nullableIdSchema,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Vui lòng cung cấp ít nhất một trường thông tin cần cập nhật.',
  });

export type CreateMemberBody = z.infer<typeof createMemberSchema>;
export type UpdateMemberBody = z.infer<typeof updateMemberSchema>;
