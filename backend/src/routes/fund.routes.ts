import { Router } from 'express';
import {
  requireAuth,
  requireFundView,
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
  updateDisbursement,
  updateReceipt,
} from '../services/fund.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { formatVnd } from '../utils/money.js';
import { sendOk } from '../utils/response.js';
import { fundInputSchema } from '../validators/fund.validator.js';

export const fundRouter = Router();

// Clan fund vouchers & summary (MH10)
fundRouter.get(
  '/trees/:treeId/fund/receipts',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireFundView,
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
      res.locals.actorMemberId as string,
      fundInputSchema.parse(req.body)
    );
    sendOk(
      res,
      `Đã lập phiếu thu ${created.maPhieuThu}, số tiền ${formatVnd(created.soTienThu)}.`,
      created,
      201
    );
  })
);

fundRouter.put(
  '/trees/:treeId/fund/receipts/:id',
  requireAuth,
  requireWritePermission('quy-dong-ho'),
  requireTreeAccess,
  requireLinkedMember,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const updated = await updateReceipt(
      String(req.params.treeId),
      id,
      res.locals.actorMemberId as string,
      fundInputSchema.parse(req.body)
    );
    sendOk(res, `Đã lưu phiếu thu ${id}, số tiền ${formatVnd(updated.soTienThu)}.`, updated);
  })
);

fundRouter.delete(
  '/trees/:treeId/fund/receipts/:id',
  requireAuth,
  requireWritePermission('quy-dong-ho'),
  requireTreeAccess,
  requireLinkedMember,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const deleted = await deleteReceipt(String(req.params.treeId), id);
    sendOk(res, `Đã xóa phiếu thu ${id}.`, deleted);
  })
);

fundRouter.get(
  '/trees/:treeId/fund/disbursements',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireFundView,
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
      res.locals.actorMemberId as string,
      fundInputSchema.parse(req.body)
    );
    sendOk(
      res,
      `Đã lập phiếu chi ${created.maPhieuChi}, số tiền ${formatVnd(created.soTienChi)}.`,
      created,
      201
    );
  })
);

fundRouter.put(
  '/trees/:treeId/fund/disbursements/:id',
  requireAuth,
  requireWritePermission('quy-dong-ho'),
  requireTreeAccess,
  requireLinkedMember,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const updated = await updateDisbursement(
      String(req.params.treeId),
      id,
      res.locals.actorMemberId as string,
      fundInputSchema.parse(req.body)
    );
    sendOk(res, `Đã lưu phiếu chi ${id}, số tiền ${formatVnd(updated.soTienChi)}.`, updated);
  })
);

fundRouter.delete(
  '/trees/:treeId/fund/disbursements/:id',
  requireAuth,
  requireWritePermission('quy-dong-ho'),
  requireTreeAccess,
  requireLinkedMember,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const deleted = await deleteDisbursement(String(req.params.treeId), id);
    sendOk(res, `Đã xóa phiếu chi ${id}.`, deleted);
  })
);

fundRouter.get(
  '/trees/:treeId/fund/summary',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireFundView,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tổng hợp quỹ.', await getFundSummary(String(req.params.treeId)));
  })
);
