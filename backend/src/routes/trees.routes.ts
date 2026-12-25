import { Router } from 'express';
import {
  requireAuth,
  requirePermission,
  requireTreeOwner,
  requireTreeView,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import { treeScope } from '../middleware/treeScope.js';
import { treeBodySchema } from '../schemas/tree.schema.js';
import {
  createTree,
  deleteTree,
  exportTree,
  listTrees,
  treeSummary,
  updateTree,
} from '../services/tree.service.js';
import { canViewFund, isPublicOnly } from '../services/access.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';

export const treesRouter = Router();

treesRouter.get(
  '/',
  requireAuth,
  requirePermission('da-pha-he'),
  asyncHandler(async (req, res) => {
    sendOk(res, 'Danh sách cây gia phả', await listTrees(req.auth!));
  })
);

treesRouter.post(
  '/',
  requireAuth,
  requireWritePermission('da-pha-he'),
  asyncHandler(async (req, res) => {
    const body = treeBodySchema.parse(req.body);
    const created = await createTree(body, req.auth!.tenDangNhap);
    sendOk(
      res,
      `Đã khởi tạo cây gia phả "${created.tenCayGiaPha}" (${created.maCayGiaPha}).`,
      created,
      201
    );
  })
);

treesRouter.get(
  '/:treeId',
  requireAuth,
  requirePermission('da-pha-he'),
  treeScope,
  requireTreeView,
  asyncHandler(async (_req, res) => {
    const { tree } = res.locals;
    sendOk(
      res,
      'Thông tin cây gia phả',
      isPublicOnly(res.locals.access) ? { ...tree, nguoiTao: '' } : tree
    );
  })
);

treesRouter.put(
  '/:treeId',
  requireAuth,
  requireWritePermission('da-pha-he'),
  treeScope,
  requireTreeOwner,
  asyncHandler(async (req, res) => {
    const body = treeBodySchema.parse(req.body);
    const updated = await updateTree(res.locals.treeId, body);
    sendOk(res, `Đã cập nhật thông tin phả hệ "${updated.tenCayGiaPha}".`, updated);
  })
);

treesRouter.delete(
  '/:treeId',
  requireAuth,
  requireWritePermission('da-pha-he'),
  treeScope,
  requireTreeOwner,
  asyncHandler(async (_req, res) => {
    await deleteTree(res.locals.treeId);
    sendOk(res, `Đã xóa cây gia phả "${res.locals.tree.tenCayGiaPha}" (${res.locals.treeId}).`);
  })
);

treesRouter.get(
  '/:treeId/summary',
  requireAuth,
  requirePermission('da-pha-he'),
  treeScope,
  requireTreeView,
  asyncHandler(async (req, res) => {
    const includeFund =
      req.auth!.permissions.includes('quy-dong-ho') &&
      canViewFund(res.locals.access);
    sendOk(
      res,
      'Số liệu tổng quan của cây gia phả',
      await treeSummary(res.locals.treeId, includeFund)
    );
  })
);

treesRouter.get(
  '/:treeId/export',
  requireAuth,
  requireWritePermission('da-pha-he'),
  treeScope,
  requireTreeOwner,
  asyncHandler(async (_req, res) => {
    sendOk(
      res,
      'Đã đóng gói dữ liệu sao lưu của cây gia phả',
      await exportTree(res.locals.treeId)
    );
  })
);
