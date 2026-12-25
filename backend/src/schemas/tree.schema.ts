import { z } from 'zod';
import { MAX_NAME_LENGTH, titleText } from '../utils/text.js';

export const LOAI_CAY = ['Họ Nội', 'Họ Ngoại', 'Vợ/Chồng', 'Chi nhánh'] as const;

export const treeBodySchema = z.object({
  tenCayGiaPha: titleText('Tên cây gia phả', MAX_NAME_LENGTH),
  loaiCay: z.enum(LOAI_CAY, {
    errorMap: () => ({ message: `Loại cây phải là một trong: ${LOAI_CAY.join(', ')}.` }),
  }),
  moTaLoiBat: z.string().trim().max(2000, 'Lời bạt tối đa 2000 ký tự.').default(''),
  /** Không gửi lên thì giữ nguyên; cây mới mặc định riêng tư. */
  congKhai: z.boolean().optional(),
});

export type TreeBody = z.infer<typeof treeBodySchema>;
