import { Router } from 'express';
import { createMemberInTree, deleteMemberById, listMembersByTree, updateMemberById } from '../services/member.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';
import { createMemberSchema, updateMemberSchema } from '../validators/member.validator.js';
import { getTreeGraph } from '../services/graph.service.js';
import { listDeathCatalogs, createDeath, listDeaths } from '../services/death.service.js';
import { createDeathSchema } from '../validators/death.validator.js';
import { listAchievementTypes, listAchievements, createAchievement, updateAchievement, deleteAchievement } from '../services/achievement.service.js';
import { achievementSchema } from '../validators/achievement.validator.js';
import { getAchievementsReport, getDemographicsReport, parseReportRange } from '../services/report.service.js';
import { deleteCatalogItem, listSettings, saveCatalogItem, updateParams } from '../services/settings.service.js';
import { prisma } from '../db/prisma.js';
import { loginAccount, requireAdmin, requireAccount, requireTreasurer } from '../services/auth.service.js';
import { z } from 'zod';
import { createDisbursement, createReceipt, deleteDisbursement, deleteReceipt, getFundSummary, listDisbursements, listReceipts } from '../services/fund.service.js';

export const membersRouter = Router();

const fundInput = z.object({ memberId: z.string().min(1), reasonId: z.string().min(1), date: z.string().min(1), amount: z.number().int().positive(), note: z.string().optional() });
membersRouter.post('/auth/login', asyncHandler(async (req, res) => {
  const body = z.object({ username: z.string().min(1), password: z.string().min(1) }).parse(req.body);
  return sendOk(res, 'Đăng nhập thành công.', await loginAccount(body.username, body.password));
}));
membersRouter.get('/trees/:treeId/fund/receipts', asyncHandler(async (req, res) => { await requireAccount(req); return sendOk(res, 'Đã tải phiếu thu.', await listReceipts(String(req.params.treeId))); }));
membersRouter.post('/trees/:treeId/fund/receipts', asyncHandler(async (req, res) => { const actor = await requireTreasurer(req); return sendOk(res, 'Đã lập phiếu thu.', await createReceipt(String(req.params.treeId), actor.maThanhVien!, fundInput.parse(req.body)), 201); }));
membersRouter.delete('/trees/:treeId/fund/receipts/:id', asyncHandler(async (req, res) => { await requireTreasurer(req); return sendOk(res, 'Đã xóa phiếu thu.', await deleteReceipt(String(req.params.treeId), String(req.params.id))); }));
membersRouter.get('/trees/:treeId/fund/disbursements', asyncHandler(async (req, res) => { await requireAccount(req); return sendOk(res, 'Đã tải phiếu chi.', await listDisbursements(String(req.params.treeId))); }));
membersRouter.post('/trees/:treeId/fund/disbursements', asyncHandler(async (req, res) => { const actor = await requireTreasurer(req); return sendOk(res, 'Đã lập phiếu chi.', await createDisbursement(String(req.params.treeId), actor.maThanhVien!, fundInput.parse(req.body)), 201); }));
membersRouter.delete('/trees/:treeId/fund/disbursements/:id', asyncHandler(async (req, res) => { await requireTreasurer(req); return sendOk(res, 'Đã xóa phiếu chi.', await deleteDisbursement(String(req.params.treeId), String(req.params.id))); }));
membersRouter.get('/trees/:treeId/fund/summary', asyncHandler(async (req, res) => { await requireAccount(req); return sendOk(res, 'Đã tổng hợp quỹ.', await getFundSummary(String(req.params.treeId))); }));

membersRouter.get('/settings', asyncHandler(async (_req, res) => sendOk(res, 'Đã tải danh mục và tham số.', await listSettings())));
membersRouter.post('/settings/catalogs/:catalog', asyncHandler(async (req, res) => { await requireAdmin(req); return sendOk(res, 'Đã thêm mục danh mục.', await saveCatalogItem(String(req.params.catalog), req.body), 201); }));
membersRouter.put('/settings/catalogs/:catalog/:id', asyncHandler(async (req, res) => { await requireAdmin(req); return sendOk(res, 'Đã cập nhật mục danh mục.', await saveCatalogItem(String(req.params.catalog), req.body, String(req.params.id))); }));
membersRouter.delete('/settings/catalogs/:catalog/:id', asyncHandler(async (req, res) => { await requireAdmin(req); return sendOk(res, 'Đã xóa mục danh mục.', await deleteCatalogItem(String(req.params.catalog), String(req.params.id))); }));
membersRouter.get('/settings/params', asyncHandler(async (_req, res) => sendOk(res, 'Đã tải tham số.', await prisma.thamSo.findMany())));
membersRouter.put('/settings/params', asyncHandler(async (req, res) => { await requireAdmin(req); return sendOk(res, 'Đã cập nhật tham số.', await updateParams(req.body)); }));

membersRouter.get('/trees/:treeId/reports/demographics', asyncHandler(async (req, res) => {
  const { fromYear, toYear } = parseReportRange(req.query.fromYear, req.query.toYear);
  return sendOk(res, 'Đã tổng hợp báo cáo tăng giảm.', await getDemographicsReport(String(req.params.treeId).trim(), fromYear, toYear));
}));
membersRouter.get('/trees/:treeId/reports/achievements', asyncHandler(async (req, res) => {
  const { fromYear, toYear } = parseReportRange(req.query.fromYear, req.query.toYear);
  return sendOk(res, 'Đã tổng hợp báo cáo thành tích.', await getAchievementsReport(String(req.params.treeId).trim(), fromYear, toYear));
}));

membersRouter.get(
  '/trees/:treeId/members',
  asyncHandler(async (req, res) => {
    const treeId = String(req.params.treeId).trim();
    const members = await listMembersByTree(treeId);
    return sendOk(res, `Đã tải ${members.length} thành viên của cây gia phả ${treeId}.`, members);
  })
);

membersRouter.post(
  '/trees/:treeId/members',
  asyncHandler(async (req, res) => {
    const treeId = String(req.params.treeId).trim();
    const body = createMemberSchema.parse(req.body);
    const created = await createMemberInTree(treeId, body);
    return sendOk(
      res,
      `Đã tiếp nhận ${created.hoTen} (${created.maThanhVien} – Đời ${created.doi}) vào phả hệ.`,
      created,
      201
    );
  })
);

membersRouter.put(
  '/members/:id',
  asyncHandler(async (req, res) => {
    const memberId = String(req.params.id).trim();
    const body = updateMemberSchema.parse(req.body);
    const updated = await updateMemberById(memberId, body);
    return sendOk(
      res,
      `Đã cập nhật hồ sơ thành viên ${updated.hoTen} (${updated.maThanhVien} – Đời ${updated.doi}).`,
      updated
    );
  })
);

membersRouter.delete(
  '/members/:id',
  asyncHandler(async (req, res) => {
    const memberId = String(req.params.id).trim();
    const deleted = await deleteMemberById(memberId);
    return sendOk(
      res,
      `Đã xóa thành viên ${deleted.hoTen} (${deleted.maThanhVien}) khỏi cây gia phả ${deleted.maCayGiaPha}.`,
      deleted
    );
  })
);
membersRouter.get(
  '/trees/:treeId/graph',
  asyncHandler(async (req, res) => {
    const treeId = String(req.params.treeId).trim();
    const graph = await getTreeGraph(treeId);
    return sendOk(
      res,
      `Đã tải sơ đồ gia phả ${treeId} (${graph.stats.total} thành viên, ${graph.links.length} liên kết).`,
      graph
    );
  })
);


membersRouter.get('/trees/:treeId/deaths', asyncHandler(async (req, res) => {
  const deaths = await listDeaths(String(req.params.treeId).trim());
  return sendOk(res, 'Đã tải hồ sơ kết thúc.', deaths);
}));
membersRouter.post('/trees/:treeId/deaths', asyncHandler(async (req, res) => {
  const body = createDeathSchema.parse(req.body);
  const created = await createDeath(String(req.params.treeId).trim(), body);
  return sendOk(res, 'Đã ghi nhận kết thúc.', created, 201);
}));
membersRouter.get('/settings/death-catalogs', asyncHandler(async (_req, res) => sendOk(res, 'Đã tải danh mục kết thúc.', await listDeathCatalogs())));
membersRouter.get('/settings/achievement-types', asyncHandler(async (_req, res) => sendOk(res, 'Đã tải loại thành tích.', await listAchievementTypes())));
membersRouter.get('/trees/:treeId/achievements', asyncHandler(async (req, res) => sendOk(res, 'Đã tải thành tích.', await listAchievements(String(req.params.treeId).trim()))));
membersRouter.post('/trees/:treeId/achievements', asyncHandler(async (req, res) => sendOk(res, 'Đã ghi nhận thành tích.', await createAchievement(String(req.params.treeId).trim(), achievementSchema.parse(req.body)), 201)));
membersRouter.put('/trees/:treeId/achievements/:id', asyncHandler(async (req, res) => sendOk(res, 'Đã cập nhật thành tích.', await updateAchievement(String(req.params.treeId).trim(), String(req.params.id).trim(), achievementSchema.parse(req.body)))));
membersRouter.delete('/trees/:treeId/achievements/:id', asyncHandler(async (req, res) => sendOk(res, 'Đã xóa thành tích.', await deleteAchievement(String(req.params.treeId).trim(), String(req.params.id).trim()))));
