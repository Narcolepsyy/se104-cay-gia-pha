import { Router } from 'express';
import {
  requireAuth,
  requireMemberView,
  requireTreeAccess,
  requireTreeView,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import {
  createAchievement,
  deleteAchievement,
  listAchievements,
  updateAchievement,
} from '../services/achievement.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';
import { achievementSchema } from '../validators/achievement.validator.js';

export const achievementsRouter = Router();

// Achievements (MH04)
achievementsRouter.get(
  '/trees/:treeId/achievements',
  requireAuth,
  requireMemberView,
  requireTreeView,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tải thành tích.', await listAchievements(String(req.params.treeId).trim()));
  })
);

achievementsRouter.post(
  '/trees/:treeId/achievements',
  requireAuth,
  requireWritePermission('thanh-tich'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const created = await createAchievement(
      String(req.params.treeId).trim(),
      achievementSchema.parse(req.body)
    );
    sendOk(res, 'Đã ghi nhận thành tích.', created, 201);
  })
);

achievementsRouter.put(
  '/trees/:treeId/achievements/:id',
  requireAuth,
  requireWritePermission('thanh-tich'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const updated = await updateAchievement(
      String(req.params.treeId).trim(),
      String(req.params.id).trim(),
      achievementSchema.parse(req.body)
    );
    sendOk(res, 'Đã cập nhật thành tích.', updated);
  })
);

achievementsRouter.delete(
  '/trees/:treeId/achievements/:id',
  requireAuth,
  requireWritePermission('thanh-tich'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const deleted = await deleteAchievement(
      String(req.params.treeId).trim(),
      String(req.params.id).trim()
    );
    sendOk(res, 'Đã xóa thành tích.', deleted);
  })
);
