import { z } from 'zod';

export const updateDeathSchema = z.object({
  ngayGioMat: z.string().trim().min(1, 'Vui lòng nhập ngày giờ mất.').max(50),
  maNguyenNhan: z.string().trim().min(1, 'Vui lòng chọn nguyên nhân mất.').max(50),
  maDiaDiem: z.string().trim().min(1, 'Vui lòng chọn nơi an táng.').max(50),
  maNguoiChuTri: z.string().trim().min(1, 'Vui lòng chọn người chủ trì lễ giỗ.').max(50),
  diaDiemCung: z.string().trim().max(250, 'Địa điểm cúng giỗ tối đa 250 ký tự.').default(''),
});

export const createDeathSchema = updateDeathSchema.extend({
  maThanhVien: z.string().trim().min(1, 'Vui lòng chọn thành viên.').max(50),
});
