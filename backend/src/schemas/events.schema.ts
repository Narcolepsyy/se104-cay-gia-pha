import { z } from 'zod';
import { normalizeDateOnly } from '../services/member.rules.js';
import { titleText } from '../utils/text.js';

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng nhập ngày theo dạng ngày/tháng/năm.')
  .refine((value) => normalizeDateOnly(value) !== null, 'Ngày không có thật trên lịch.');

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
  tenSuKien: titleText('Tên sự kiện', 200),
  loaiSuKien: eventTypeEnum,
  maNhanVatChinh: z.string().trim().min(1, 'Vui lòng chọn nhân vật chính.'),
  maNguoiChuTri: z.string().trim().min(1, 'Vui lòng chọn người chủ trì.'),
  maKetThuc: z.string().trim().min(1).nullable().optional(),
  maMocTuoi: z.string().trim().min(1).nullable().optional(),
  ngayDienRa: isoDateSchema,
  ngayAmLich: z.number().int().min(1).max(30).nullable().optional(),
  thangAmLich: z.number().int().min(1).max(12).nullable().optional(),
  diaDiem: z.string().trim().max(250, 'Địa điểm tối đa 250 ký tự.').optional().default(''),
  ghiChu: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự.').optional().default(''),
});

export const updateEventSchema = z
  .object({
    tenSuKien: titleText('Tên sự kiện', 200).optional(),
    loaiSuKien: eventTypeEnum.optional(),
    maNhanVatChinh: z.string().trim().min(1, 'Vui lòng chọn nhân vật chính.').optional(),
    maNguoiChuTri: z.string().trim().min(1, 'Vui lòng chọn người chủ trì.').optional(),
    maMocTuoi: z.string().trim().min(1).nullable().optional(),
    ngayDienRa: isoDateSchema.optional(),
    ngayAmLich: z.number().int().min(1).max(30).nullable().optional(),
    thangAmLich: z.number().int().min(1).max(12).nullable().optional(),
    diaDiem: z.string().trim().max(250, 'Địa điểm tối đa 250 ký tự.').optional(),
    ghiChu: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự.').optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Vui lòng cung cấp ít nhất một trường cần cập nhật.',
  });

export const scanLongevitySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2200).optional(),
});
