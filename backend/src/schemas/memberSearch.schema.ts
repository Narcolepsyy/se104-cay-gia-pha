import { z } from 'zod';

/** Chuỗi rỗng từ query string (?doi=) được coi như "không lọc". */
const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

const optionalString = (max: number, message?: string) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max, message).optional());

const optionalInt = (min: number, max: number, message?: string) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: message })
      .int(message)
      .min(min, message)
      .max(max, message)
      .optional()
  );

const YEAR_MESSAGE = 'Năm sinh phải gồm 4 chữ số, từ 1000 trở đi.';

export const treeIdSchema = z.string().trim().min(1).max(30);

export const MEMBER_SORT_FIELDS = ['doi', 'ngaySinh', 'hoTen', 'maThanhVien'] as const;

/**
 * Tham số tra cứu thành viên (BM3, QĐ3).
 * - q: từ khóa họ tên / mã thành viên (tìm gần đúng, không phân biệt dấu)
 * - doi, gioiTinh, maQueQuan, maNgheNghiep, trangThai: lọc chính xác
 * - namSinhTu / namSinhDen: khoảng năm sinh (bao gồm hai đầu)
 */
export const memberSearchQuerySchema = z
  .object({
    q: optionalString(100, 'Từ khóa tối đa 100 ký tự.'),
    doi: optionalInt(1, 100),
    gioiTinh: z.preprocess(emptyToUndefined, z.enum(['Nam', 'Nữ']).optional()),
    maQueQuan: optionalString(20),
    maNgheNghiep: optionalString(20),
    trangThai: z.preprocess(emptyToUndefined, z.enum(['Còn sống', 'Đã mất']).optional()),
    namSinhTu: optionalInt(1000, 9999, YEAR_MESSAGE),
    namSinhDen: optionalInt(1000, 9999, YEAR_MESSAGE),
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
    // Tối đa 5000 để in/xuất toàn bộ kết quả của phả hệ quy mô 2.000 thành viên.
    pageSize: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(5000).default(20)),
    sortBy: z.preprocess(emptyToUndefined, z.enum(MEMBER_SORT_FIELDS).default('doi')),
    sortDir: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('asc')),
  })
  .refine(
    (v) => v.namSinhTu === undefined || v.namSinhDen === undefined || v.namSinhTu <= v.namSinhDen,
    { message: 'Năm sinh từ không được sau năm sinh đến.', path: ['namSinhTu'] }
  );

export type MemberSearchQuery = z.infer<typeof memberSearchQuerySchema>;
