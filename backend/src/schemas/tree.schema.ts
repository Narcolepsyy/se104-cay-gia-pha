import { z } from 'zod';

export const LOAI_CAY = ['Họ Nội', 'Họ Ngoại', 'Vợ/Chồng', 'Chi nhánh'] as const;

export const treeBodySchema = z.object({
  tenCayGiaPha: z
    .string({ required_error: 'Tên cây gia phả không được để trống.' })
    .trim()
    .min(1, 'Tên cây gia phả không được để trống.')
    .max(120, 'Tên cây gia phả tối đa 120 ký tự.'),
  loaiCay: z.enum(LOAI_CAY, {
    errorMap: () => ({ message: `Loại cây phải là một trong: ${LOAI_CAY.join(', ')}.` }),
  }),
  moTaLoiBat: z.string().trim().max(2000, 'Lời bạt tối đa 2000 ký tự.').default(''),
});

export type TreeBody = z.infer<typeof treeBodySchema>;