import { z } from 'zod';
const requiredId = z.string().trim().min(1).max(50);
export const achievementSchema = z.object({ maThanhVien: requiredId, maLoaiThanhTich: requiredId, ngayPhatSinh: z.string().trim().min(1).max(50), noiDungThanhTich: z.string().trim().max(2000).default('') });