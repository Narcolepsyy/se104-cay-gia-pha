import { z } from 'zod';

/** Chuỗi rỗng từ query string (?doi=) được coi như "không lọc". */
const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

const optionalString = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

const optionalInt = (min: number, max: number) =>
  z.preprocess(emptyToUndefined, z.coerce.number().int().min(min).max(max).optional());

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
    q: optionalString(100),
    doi: optionalInt(1, 100),
    gioiTinh: z.preprocess(emptyToUndefined, z.enum(['Nam', 'Nữ']).optional()),
    maQueQuan: optionalString(20),
    maNgheNghiep: optionalString(20),
    trangThai: z.preprocess(emptyToUndefined, z.enum(['Còn sống', 'Đã mất']).optional()),
    namSinhTu: optionalInt(1000, 9999),
    namSinhDen: optionalInt(1000, 9999),
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
    // Tối đa 5000 để in/xuất toàn bộ kết quả của phả hệ quy mô 2.000 thành viên.
    pageSize: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(5000).default(20)),
    sortBy: z.preprocess(emptyToUndefined, z.enum(MEMBER_SORT_FIELDS).default('doi')),
    sortDir: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('asc')),
  })
  .refine(
    (v) => v.namSinhTu === undefined || v.namSinhDen === undefined || v.namSinhTu <= v.namSinhDen,
    { message: 'namSinhTu phải nhỏ hơn hoặc bằng namSinhDen', path: ['namSinhTu'] }
  );

export type MemberSearchQuery = z.infer<typeof memberSearchQuerySchema>;
