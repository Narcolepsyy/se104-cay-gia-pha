import { Router } from 'express';
import { requireAuth, requireWritePermission } from '../middleware/auth.middleware.js';
import { listAchievementTypes } from '../services/achievement.service.js';
import { listDeathCatalogs } from '../services/death.service.js';
import { listParams, updateParams } from '../services/params.service.js';
import { deleteCatalogItem, listSettings, saveCatalogItem } from '../services/settings.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';

export const settingsRouter = Router();

// Settings & dynamic catalogs (MH08)
settingsRouter.get(
  '/settings',
  requireAuth,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tải danh mục và tham số.', await listSettings());
  })
);

settingsRouter.get(
  '/settings/death-catalogs',
  requireAuth,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tải danh mục kết thúc.', await listDeathCatalogs());
  })
);

settingsRouter.get(
  '/settings/achievement-types',
  requireAuth,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tải loại thành tích.', await listAchievementTypes());
  })
);

settingsRouter.get(
  '/settings/params',
  requireAuth,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tải tham số.', await listParams());
  })
);

settingsRouter.post(
  '/settings/catalogs/:catalog',
  requireAuth,
  requireWritePermission('quy-dinh'),
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã thêm mục danh mục.', await saveCatalogItem(String(req.params.catalog), req.body), 201);
  })
);

settingsRouter.put(
  '/settings/catalogs/:catalog/:id',
  requireAuth,
  requireWritePermission('quy-dinh'),
  asyncHandler(async (req, res) => {
    sendOk(
      res,
      'Đã cập nhật mục danh mục.',
      await saveCatalogItem(String(req.params.catalog), req.body, String(req.params.id))
    );
  })
);

settingsRouter.delete(
  '/settings/catalogs/:catalog/:id',
  requireAuth,
  requireWritePermission('quy-dinh'),
  asyncHandler(async (req, res) => {
    sendOk(
      res,
      'Đã xóa mục danh mục.',
      await deleteCatalogItem(String(req.params.catalog), String(req.params.id))
    );
  })
);

settingsRouter.put(
  '/settings/params',
  requireAuth,
  requireWritePermission('quy-dinh'),
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã cập nhật tham số.', await updateParams(req.body, req.auth!.tenDangNhap));
  })
);
