import { z } from 'zod';

export const achievementSchema = z.object({
  maThanhVien: z.string().trim().min(1, 'Vui lòng chọn thành viên.').max(50),
  maLoaiThanhTich: z.string().trim().min(1, 'Vui lòng chọn loại thành tích.').max(50),
  ngayPhatSinh: z.string().trim().min(1, 'Vui lòng nhập ngày phát sinh.').max(50),
  noiDungThanhTich: z.string().trim().max(2000, 'Nội dung tối đa 2000 ký tự.').default(''),
});
