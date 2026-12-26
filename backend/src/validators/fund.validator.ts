import { z } from 'zod';
import { formatVnd, MAX_VOUCHER_AMOUNT } from '../utils/money.js';

export const fundInputSchema = z.object({
  memberId: z.string().min(1, 'Vui lòng chọn thành viên.'),
  reasonId: z.string().min(1, 'Vui lòng chọn loại thu chi.'),
  date: z.string().min(1, 'Vui lòng nhập ngày lập phiếu.'),
  amount: z
    .number({ invalid_type_error: 'Vui lòng nhập số tiền.' })
    .int('Số tiền phải là số nguyên.')
    .positive('Số tiền phải lớn hơn 0.')
    .max(MAX_VOUCHER_AMOUNT, `Số tiền mỗi phiếu tối đa ${formatVnd(MAX_VOUCHER_AMOUNT)}.`),
  note: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự.').optional(),
  achievementId: z.string().trim().min(1).nullish(),
});
