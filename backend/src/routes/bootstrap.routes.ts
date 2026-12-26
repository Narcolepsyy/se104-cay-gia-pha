import { Router } from 'express';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import * as bootstrapService from '../services/bootstrap.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';

export const bootstrapRouter = Router();

bootstrapRouter.get(
  '/bootstrap',
  requireAuth,
  asyncHandler(async (req, res) => {
    const openTreeId = typeof req.query.tree === 'string' ? req.query.tree.trim() : undefined;
    const snapshot = await bootstrapService.getSnapshotFor(req.auth!, openTreeId);
    sendOk(res, 'Đã tải dữ liệu gia phả.', snapshot);
  })
);

bootstrapRouter.get(
  '/backup/export',
  requireAuth,
  requirePermission('tai-khoan'),
  asyncHandler(async (_req, res) => {
    const snapshot = await bootstrapService.exportBackupSnapshot();
    sendOk(res, 'Xuất bản sao lưu dữ liệu thành công.', snapshot);
  })
);
