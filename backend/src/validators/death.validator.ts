import { z } from 'zod';

const requiredId = z.string().trim().min(1).max(50);
export const createDeathSchema = z.object({
    maThanhVien: requiredId,
    ngayGioMat: z.string().trim().min(1).max(50),
    maNguyenNhan: requiredId,
    maDiaDiem: requiredId,
    maNguoiChuTri: requiredId,
    diaDiemCung: z.string().trim().max(500).optional().default(''),
})