import { z } from 'zod';
import { normalizeDateOnly } from '../services/member.rules.js';

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải đúng định dạng YYYY-MM-DD.')
  .refine((value) => normalizeDateOnly(value) !== null, 'Ngày không tồn tại trên lịch.');

export const eventTypeEnum = z.enum(['Giỗ', 'Mừng thọ', 'Sự kiện vui']);

export const listEventsQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2200).optional(),
  loaiSuKien: eventTypeEnum.optional(),
  thangAmLich: z.coerce.number().int().min(1).max(12).optional(),
  onlyUpcoming: z.enum(['true', 'false']).optional(),
  asOf: isoDateSchema.optional(),
});

export const upcomingEventsQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2200).optional(),
  asOf: isoDateSchema.optional(),
  withinDays: z.coerce.number().int().min(1).max(365).optional(),
});

export const createEventSchema = z.object({
  tenSuKien: z.string().trim().min(1, 'Vui lòng nhập tên sự kiện.').max(200),
  loaiSuKien: eventTypeEnum,
  maNhanVatChinh: z.string().trim().min(1, 'Vui lòng chọn nhân vật chính.'),
  maNguoiChuTri: z.string().trim().min(1, 'Vui lòng chọn người chủ trì.'),
  maKetThuc: z.string().trim().min(1).nullable().optional(),
  maMocTuoi: z.string().trim().min(1).nullable().optional(),
  ngayDienRa: isoDateSchema,
  ngayAmLich: z.number().int().min(1).max(30).nullable().optional(),
  thangAmLich: z.number().int().min(1).max(12).nullable().optional(),
  diaDiem: z.string().trim().max(250).optional().default(''),
  ghiChu: z.string().trim().max(500).optional().default(''),
});

export const updateEventSchema = z
  .object({
    tenSuKien: z.string().trim().min(1, 'Tên sự kiện không được để trống.').max(200).optional(),
    loaiSuKien: eventTypeEnum.optional(),
    maNhanVatChinh: z.string().trim().min(1).optional(),
    maNguoiChuTri: z.string().trim().min(1).optional(),
    maMocTuoi: z.string().trim().min(1).nullable().optional(),
    ngayDienRa: isoDateSchema.optional(),
    ngayAmLich: z.number().int().min(1).max(30).nullable().optional(),
    thangAmLich: z.number().int().min(1).max(12).nullable().optional(),
    diaDiem: z.string().trim().max(250).optional(),
    ghiChu: z.string().trim().max(500).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Vui lòng cung cấp ít nhất một trường cần cập nhật.',
  });

export const scanLongevitySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2200).optional(),
});
