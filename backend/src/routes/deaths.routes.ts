import { Router } from 'express';
import {
  requireAuth,
  requireMemberView,
  requireTreeAccess,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import { createDeath, deleteDeath, listDeaths, updateDeath } from '../services/death.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';
import { createDeathSchema, updateDeathSchema } from '../validators/death.validator.js';

export const deathsRouter = Router();

// Deaths & lunar anniversaries (MH06)
deathsRouter.get(
  '/trees/:treeId/deaths',
  requireAuth,
  requireMemberView,
  asyncHandler(async (req, res) => {
    const deaths = await listDeaths(String(req.params.treeId).trim());
    sendOk(res, 'Đã tải hồ sơ kết thúc.', deaths);
  })
);

deathsRouter.post(
  '/trees/:treeId/deaths',
  requireAuth,
  requireWritePermission('ket-thuc'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const body = createDeathSchema.parse(req.body);
    const created = await createDeath(String(req.params.treeId).trim(), body);
    sendOk(
      res,
      [`Đã ghi nhận kết thúc của ${created.member.hoTen}.`, ...created.notes].join(' '),
      created,
      201
    );
  })
);

deathsRouter.put(
  '/trees/:treeId/deaths/:id',
  requireAuth,
  requireWritePermission('ket-thuc'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const updated = await updateDeath(
      String(req.params.treeId).trim(),
      String(req.params.id).trim(),
      updateDeathSchema.parse(req.body)
    );
    sendOk(
      res,
      [`Đã cập nhật hồ sơ kết thúc của ${updated.member.hoTen}.`, ...updated.notes].join(' '),
      updated
    );
  })
);

deathsRouter.delete(
  '/trees/:treeId/deaths/:id',
  requireAuth,
  requireWritePermission('ket-thuc'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const deleted = await deleteDeath(
      String(req.params.treeId).trim(),
      String(req.params.id).trim()
    );
    sendOk(
      res,
      `Đã xóa hồ sơ kết thúc; ${deleted.member.hoTen} trở lại trạng thái còn sống.`,
      deleted
    );
  })
);
