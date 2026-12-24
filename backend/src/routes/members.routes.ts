import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import {
  requireAnyPermission,
  requireAuth,
  requireLinkedMember,
  requirePermission,
  requireTreeAccess,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import { memberSearchQuerySchema, treeIdSchema } from '../schemas/memberSearch.schema.js';
import {
  createAchievement,
  deleteAchievement,
  listAchievements,
  listAchievementTypes,
  updateAchievement,
} from '../services/achievement.service.js';
import { createDeath, listDeathCatalogs, listDeaths } from '../services/death.service.js';
import {
  createDisbursement,
  createReceipt,
  deleteDisbursement,
  deleteReceipt,
  getFundSummary,
  listDisbursements,
  listReceipts,
} from '../services/fund.service.js';
import { getTreeGraph } from '../services/graph.service.js';
import {
  createMemberInTree,
  deleteMemberById,
  listMembersByTree,
  updateMemberById,
} from '../services/member.service.js';
import { searchMembers } from '../services/memberSearch.service.js';
import {
  getAchievementsReport,
  getDemographicsReport,
  parseReportRange,
} from '../services/report.service.js';
import {
  deleteCatalogItem,
  listSettings,
  saveCatalogItem,
  updateParams,
} from '../services/settings.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { formatVnd, MAX_VOUCHER_AMOUNT } from '../utils/money.js';
import { sendError, sendOk } from '../utils/response.js';
import { achievementSchema } from '../validators/achievement.validator.js';
import { createDeathSchema } from '../validators/death.validator.js';
import { createMemberSchema, updateMemberSchema } from '../validators/member.validator.js';

export const membersRouter = Router();

/** Các màn hình có danh sách chọn thành viên hoặc hiển thị hồ sơ thành viên. */
const requireMemberView = requireAnyPermission(
  'dashboard',
  'da-pha-he',
  'tra-cuu',
  'tiep-nhan',
  'thanh-tich',
  'ket-thuc',
  'su-kien',
  'xung-ho',
  'bao-cao',
  'quy-dong-ho',
  'tai-khoan'
);

const fundInputSchema = z.object({
  memberId: z.string().min(1),
  reasonId: z.string().min(1),
  date: z.string().min(1),
  amount: z
    .number()
    .int('Số tiền phải là số nguyên.')
    .positive('Số tiền phải lớn hơn 0.')
    .max(MAX_VOUCHER_AMOUNT, `Số tiền mỗi phiếu tối đa ${formatVnd(MAX_VOUCHER_AMOUNT)}.`),
  note: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự.').optional(),
  achievementTypeId: z.string().trim().min(1).nullish(),
});

// BM3 multi-criteria member search (MH05)
membersRouter.get(
  '/trees/:treeId/members',
  requireAuth,
  requirePermission('tra-cuu'),
  asyncHandler(async (req, res) => {
    const treeId = treeIdSchema.parse(req.params.treeId);
    const query = memberSearchQuerySchema.parse(req.query);

    const result = await searchMembers(treeId, query);
    if (!result) {
      sendError(res, `Không tìm thấy cây gia phả "${treeId}"`, 404);
      return;
    }

    const message =
      result.pagination.total === 0
        ? 'Không tìm thấy thành viên phù hợp'
        : `Tìm thấy ${result.pagination.total} thành viên phù hợp`;
    sendOk(res, message, result);
  })
);

// Full raw member list for dropdowns & management tables (MH03/MH04/MH06)
membersRouter.get(
  '/trees/:treeId/members/all',
  requireAuth,
  requireMemberView,
  asyncHandler(async (req, res) => {
    const treeId = String(req.params.treeId).trim();
    const members = await listMembersByTree(treeId);
    sendOk(res, `Đã tải ${members.length} thành viên của cây gia phả ${treeId}.`, members);
  })
);

// Member admission & CRUD (MH03)
membersRouter.post(
  '/trees/:treeId/members',
  requireAuth,
  requireWritePermission('tiep-nhan'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const treeId = String(req.params.treeId).trim();
    const body = createMemberSchema.parse(req.body);
    const created = await createMemberInTree(treeId, body);
    sendOk(
      res,
      `Đã tiếp nhận ${created.hoTen} (${created.maThanhVien} – Đời ${created.doi}) vào phả hệ.`,
      created,
      201
    );
  })
);

membersRouter.put(
  '/members/:id',
  requireAuth,
  requireWritePermission('tiep-nhan'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const memberId = String(req.params.id).trim();
    const body = updateMemberSchema.parse(req.body);
    const updated = await updateMemberById(memberId, body);
    sendOk(
      res,
      `Đã cập nhật hồ sơ thành viên ${updated.hoTen} (${updated.maThanhVien} – Đời ${updated.doi}).`,
      updated
    );
  })
);

membersRouter.delete(
  '/members/:id',
  requireAuth,
  requireWritePermission('tiep-nhan'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const memberId = String(req.params.id).trim();
    const deleted = await deleteMemberById(memberId);
    sendOk(
      res,
      `Đã xóa thành viên ${deleted.hoTen} (${deleted.maThanhVien}) khỏi cây gia phả ${deleted.maCayGiaPha}.`,
      deleted
    );
  })
);

// Tree graph (MH02)
membersRouter.get(
  '/trees/:treeId/graph',
  requireAuth,
  requirePermission('dashboard'),
  asyncHandler(async (req, res) => {
    const treeId = String(req.params.treeId).trim();
    const graph = await getTreeGraph(treeId);
    sendOk(
      res,
      `Đã tải sơ đồ gia phả ${treeId} (${graph.stats.total} thành viên, ${graph.links.length} liên kết).`,
      graph
    );
  })
);

// Deaths & lunar anniversaries (MH06)
membersRouter.get(
  '/trees/:treeId/deaths',
  requireAuth,
  requireMemberView,
  asyncHandler(async (req, res) => {
    const deaths = await listDeaths(String(req.params.treeId).trim());
    sendOk(res, 'Đã tải hồ sơ kết thúc.', deaths);
  })
);

membersRouter.post(
  '/trees/:treeId/deaths',
  requireAuth,
  requireWritePermission('ket-thuc'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    const body = createDeathSchema.parse(req.body);
    const created = await createDeath(String(req.params.treeId).trim(), body);
    sendOk(res, 'Đã ghi nhận kết thúc.', created, 201);
  })
);

// Achievements (MH04)
membersRouter.get(
  '/trees/:treeId/achievements',
  requireAuth,
  requireMemberView,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tải thành tích.', await listAchievements(String(req.params.treeId).trim()));
  })
);

membersRouter.post(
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

membersRouter.put(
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

membersRouter.delete(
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

// Annual reports (MH07)
membersRouter.get(
  '/trees/:treeId/reports/demographics',
  requireAuth,
  requirePermission('bao-cao'),
  asyncHandler(async (req, res) => {
    const { fromYear, toYear } = parseReportRange(req.query.fromYear, req.query.toYear);
    sendOk(
      res,
      'Đã tổng hợp báo cáo tăng giảm.',
      await getDemographicsReport(String(req.params.treeId).trim(), fromYear, toYear)
    );
  })
);

membersRouter.get(
  '/trees/:treeId/reports/achievements',
  requireAuth,
  requirePermission('bao-cao'),
  asyncHandler(async (req, res) => {
    const { fromYear, toYear } = parseReportRange(req.query.fromYear, req.query.toYear);
    sendOk(
      res,
      'Đã tổng hợp báo cáo thành tích.',
      await getAchievementsReport(String(req.params.treeId).trim(), fromYear, toYear)
    );
  })
);

// Settings & dynamic catalogs (MH08)
membersRouter.get(
  '/settings',
  requireAuth,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tải danh mục và tham số.', await listSettings());
  })
);

membersRouter.get(
  '/settings/death-catalogs',
  requireAuth,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tải danh mục kết thúc.', await listDeathCatalogs());
  })
);

membersRouter.get(
  '/settings/achievement-types',
  requireAuth,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tải loại thành tích.', await listAchievementTypes());
  })
);

membersRouter.get(
  '/settings/params',
  requireAuth,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Đã tải tham số.', await prisma.thamSo.findMany());
  })
);

membersRouter.post(
  '/settings/catalogs/:catalog',
  requireAuth,
  requireWritePermission('quy-dinh'),
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã thêm mục danh mục.', await saveCatalogItem(String(req.params.catalog), req.body), 201);
  })
);

membersRouter.put(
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

membersRouter.delete(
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

membersRouter.put(
  '/settings/params',
  requireAuth,
  requireWritePermission('quy-dinh'),
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã cập nhật tham số.', await updateParams(req.body));
  })
);

// Clan fund vouchers & summary (MH10)
membersRouter.get(
  '/trees/:treeId/fund/receipts',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tải phiếu thu.', await listReceipts(String(req.params.treeId)));
  })
);

membersRouter.post(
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

membersRouter.delete(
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

membersRouter.get(
  '/trees/:treeId/fund/disbursements',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tải phiếu chi.', await listDisbursements(String(req.params.treeId)));
  })
);

membersRouter.post(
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

membersRouter.delete(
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

membersRouter.get(
  '/trees/:treeId/fund/summary',
  requireAuth,
  requirePermission('quy-dong-ho'),
  requireTreeAccess,
  asyncHandler(async (req, res) => {
    sendOk(res, 'Đã tổng hợp quỹ.', await getFundSummary(String(req.params.treeId)));
  })
);
