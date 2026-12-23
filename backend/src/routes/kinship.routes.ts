import { Router } from 'express';
import { requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import { resolveKinshipSchema } from '../schemas/kinship.schema.js';
import * as kinshipService from '../services/kinship.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';

export const kinshipRouter = Router();

kinshipRouter.post(
  '/trees/:treeId/kinship/resolve',
  requireAuth,
  requirePermission('xung-ho'),
  asyncHandler(async (req, res) => {
    const body = resolveKinshipSchema.parse(req.body);
    const result = await kinshipService.resolveKinship(
      String(req.params.treeId),
      body.memberAId,
      body.memberBId
    );
    sendOk(res, 'Phân tích quan hệ xưng hô huyết thống thành công.', result);
  })
);

kinshipRouter.get(
  '/kinship/rules',
  requireAuth,
  requirePermission('xung-ho'),
  asyncHandler(async (_req, res) => {
    const rules = await kinshipService.listKinshipRules();
    sendOk(res, 'Lấy danh sách quy tắc xưng hô thành công.', rules);
  })
);
