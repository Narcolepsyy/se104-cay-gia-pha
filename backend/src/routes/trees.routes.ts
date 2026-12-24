import { Prisma } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { prisma } from '../db/prisma.js';
import {
  requireAuth,
  requirePermission,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import { treeScope } from '../middleware/treeScope.js';
import { treeBodySchema } from '../schemas/tree.schema.js';
import {
  createTree,
  deleteTreeCascade,
  exportTree,
  listTrees,
  treeSummary,
  updateTree,
} from '../services/tree.service.js';
import { isTreeOwner, listManagedTreeIds } from '../services/access.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendError, sendOk } from '../utils/response.js';

export const treesRouter = Router();

/** Đổi tên, xóa và xuất toàn bộ dữ liệu của cây: chỉ người tạo cây hoặc quản trị gốc. */
const requireTreeOwner: RequestHandler = (req, res, next) => {
  if (!isTreeOwner(req.auth!, res.locals.tree)) {
    sendError(res, 'Chỉ người tạo cây gia phả hoặc quản trị hệ thống mới được thực hiện thao tác này.', 403);
    return;
  }
  next();
};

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
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Thông tin cây gia phả', res.locals.tree);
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
  asyncHandler(async (req, res) => {
    const treeId: string = res.locals.treeId;
    const force = req.query.force === 'true';
    const [totalTrees, soThanhVien] = await Promise.all([
      prisma.cayGiaPha.count(),
      prisma.thanhVien.count({ where: { maCayGiaPha: treeId } }),
    ]);
    if (totalTrees <= 1) {
      sendError(res, 'Không thể xóa cây gia phả duy nhất của hệ thống.', 409);
      return;
    }
    if (soThanhVien > 0 && !force) {
      sendError(
        res,
        `Cây còn ${soThanhVien} thành viên. Gọi lại với ?force=true để xóa toàn bộ dữ liệu của cây.`,
        409
      );
      return;
    }
    try {
      await deleteTreeCascade(treeId);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
        sendError(
          res,
          'Không thể xóa: còn dữ liệu của cây khác đang tham chiếu tới cây này.',
          409
        );
        return;
      }
      throw err;
    }
    sendOk(res, `Đã xóa cây gia phả "${res.locals.tree.tenCayGiaPha}" (${treeId}).`);
  })
);

treesRouter.get(
  '/:treeId/summary',
  requireAuth,
  requirePermission('da-pha-he'),
  treeScope,
  asyncHandler(async (req, res) => {
    const includeFund =
      req.auth!.permissions.includes('quy-dong-ho') &&
      (await listManagedTreeIds(req.auth!)).has(res.locals.treeId);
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