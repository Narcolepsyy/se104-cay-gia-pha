import express, { Router } from 'express';
import { requireAuth, requireWritePermission } from '../middleware/auth.middleware.js';
import * as backupService from '../services/backup.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';

/** Gắn trước bộ đọc JSON chung: chỉ file khôi phục được phép lớn, và chỉ sau khi đã kiểm tra quyền. */
export const backupRouter = Router();

const guard = [requireAuth, requireWritePermission('tai-khoan')];

backupRouter.post(
  '/backup/restore',
  ...guard,
  express.json({ limit: '50mb' }),
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã khôi phục dữ liệu từ file sao lưu.', await backupService.restoreBackup(req.body));
  })
);

backupRouter.get(
  '/backups',
  ...guard,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Danh sách bản sao lưu trên máy chủ.', await backupService.listBackups());
  })
);

backupRouter.post(
  '/backups',
  ...guard,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tạo bản sao lưu.', await backupService.createBackup('manual'), 201);
  })
);

backupRouter.get(
  '/backups/:fileName',
  ...guard,
  asyncHandler(async (req, res) => {
    const file = await backupService.getBackupForDownload(String(req.params.fileName));
    sendOk(res, 'Tải bản sao lưu thành công.', file);
  })
);

backupRouter.post(
  '/backups/:fileName/restore',
  ...guard,
  asyncHandler(async (req, res) => {
    const result = await backupService.restoreFromServer(String(req.params.fileName));
    sendOk(res, 'Đã khôi phục dữ liệu từ bản sao lưu.', result);
  })
);
