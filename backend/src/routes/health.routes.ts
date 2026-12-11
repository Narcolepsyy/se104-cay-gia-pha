import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { sendError, sendOk } from '../utils/response.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  try {
    const [trees, members, accounts] = await Promise.all([
      prisma.cayGiaPha.count(),
      prisma.thanhVien.count(),
      prisma.taiKhoan.count(),
    ]);
    return sendOk(res, 'Hệ thống Backend Gia Phả Việt đang hoạt động bình thường', {
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: {
        connected: true,
        tables: 23,
        counts: { cayGiaPha: trees, thanhVien: members, taiKhoan: accounts },
      },
    });
  } catch (err) {
    return sendError(
      res,
      'Không thể kết nối cơ sở dữ liệu',
      503,
      err instanceof Error ? err.message : undefined
    );
  }
});
