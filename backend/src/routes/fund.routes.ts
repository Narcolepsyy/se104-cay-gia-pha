import { Router } from 'express';
import {
  requireAuth,
  requireLinkedMember,
  requirePermission,
  requireTreeAccess,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import {
  createDisbursement,
  createReceipt,
  deleteDisbursement,
  deleteReceipt,
  getFundSummary,
  listDisbursements,
  listReceipts,
} from '../services/fund.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';
import { fundInputSchema } from '../validators/fund.validator.js';

export const fundRouter = Router();

// Clan fund vouchers & summary (MH10)
fundRouter.get(
  '/trees/:treeId/fund/receipts',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tải phiếu thu.', await listReceipts(String(req.params.treeId)));
  })
);

fundRouter.post(
  '/trees/:treeId/fund/receipts',
  requireAuth,
  requireWritePermission('quy-dong-ho'),
  requireTreeAccess,
  requireLinkedMember,
  asyncHandler(async (req, res) => {
    const created = await createReceipt(
      String(req.params.treeId),
      req.auth!.maThanhVien!,
      fundInputSchema.parse(req.body)
    );
    sendOk(res, 'Đã lập phiếu thu.', created, 201);
  })
);

fundRouter.delete(
  '/trees/:treeId/fund/receipts/:id',
  requireAuth,
  requireWritePermission('quy-dong-ho'),
  requireTreeAccess,
  requireLinkedMember,
  asyncHandler(async (req, res) => {
    sendOk(
      res,
      'Đã xóa phiếu thu.',
      await deleteReceipt(String(req.params.treeId), String(req.params.id))
    );
  })
);

fundRouter.get(
  '/trees/:treeId/fund/disbursements',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tải phiếu chi.', await listDisbursements(String(req.params.treeId)));
  })
);

fundRouter.post(
  '/trees/:treeId/fund/disbursements',
  requireAuth,
  requireWritePermission('quy-dong-ho'),
  requireTreeAccess,
  requireLinkedMember,
  asyncHandler(async (req, res) => {
    const created = await createDisbursement(
      String(req.params.treeId),
      req.auth!.maThanhVien!,
      fundInputSchema.parse(req.body)
    );
    sendOk(res, 'Đã lập phiếu chi.', created, 201);
  })
);

fundRouter.delete(
  '/trees/:treeId/fund/disbursements/:id',
  requireAuth,
  requireWritePermission('quy-dong-ho'),
  requireTreeAccess,
  requireLinkedMember,
  asyncHandler(async (req, res) => {
    sendOk(
      res,
      'Đã xóa phiếu chi.',
      await deleteDisbursement(String(req.params.treeId), String(req.params.id))
    );
  })
);

fundRouter.get(
  '/trees/:treeId/fund/summary',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tổng hợp quỹ.', await getFundSummary(String(req.params.treeId)));
  })
);
