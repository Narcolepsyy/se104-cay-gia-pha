import { Router } from 'express';
import {
  requireAuth,
  requirePermission,
  requireTreeMember,
} from '../middleware/auth.middleware.js';
import {
  getAchievementsReport,
  getDemographicsReport,
  parseReportRange,
} from '../services/report.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';

export const reportsRouter = Router();

// Annual reports (MH07)
reportsRouter.get(
  '/trees/:treeId/reports/demographics',
  requireAuth,
  requirePermission('bao-cao'),
  requireTreeMember,
  asyncHandler(async (req, res) => {
    const { fromYear, toYear } = parseReportRange(req.query.fromYear, req.query.toYear);
    sendOk(
      res,
      'Đã tổng hợp báo cáo tăng giảm.',
      await getDemographicsReport(String(req.params.treeId).trim(), fromYear, toYear)
    );
  })
);

reportsRouter.get(
  '/trees/:treeId/reports/achievements',
  requireAuth,
  requirePermission('bao-cao'),
  requireTreeMember,
  asyncHandler(async (req, res) => {
    const { fromYear, toYear } = parseReportRange(req.query.fromYear, req.query.toYear);
    sendOk(
      res,
      'Đã tổng hợp báo cáo thành tích.',
      await getAchievementsReport(String(req.params.treeId).trim(), fromYear, toYear)
    );
  })
);
