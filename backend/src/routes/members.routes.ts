import { Router } from 'express';
import {
  requireAuth,
  requireMemberView,
  requirePermission,
  requireTreeAccess,
  requireTreeView,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import { memberSearchQuerySchema, treeIdSchema } from '../schemas/memberSearch.schema.js';
import { hidePrivateDetails, hidesLivingDetails } from '../services/access.service.js';
import { getTreeGraph } from '../services/graph.service.js';
import {
  createMemberInTree,
  deleteMemberById,
  listMembersByTree,
  updateMemberById,
} from '../services/member.service.js';
import { searchMembers } from '../services/memberSearch.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendError, sendOk } from '../utils/response.js';
import { createMemberSchema, updateMemberSchema } from '../validators/member.validator.js';

export const membersRouter = Router();

// BM3 multi-criteria member search (MH05)
membersRouter.get(
  '/trees/:treeId/members',
  requireAuth,
  requirePermission('tra-cuu'),
  requireTreeView,
  asyncHandler(async (req, res) => {
    const treeId = treeIdSchema.parse(req.params.treeId);
    const query = memberSearchQuerySchema.parse(req.query);

    const result = await searchMembers(treeId, query, hidesLivingDetails(res.locals.access));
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
  requireTreeView,
  asyncHandler(async (req, res) => {
    const treeId = String(req.params.treeId).trim();
    const rows = await listMembersByTree(treeId);
    const members = hidesLivingDetails(res.locals.access) ? rows.map(hidePrivateDetails) : rows;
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
  requireTreeView,
  asyncHandler(async (req, res) => {
    const treeId = String(req.params.treeId).trim();
    const graph = await getTreeGraph(treeId);
    if (hidesLivingDetails(res.locals.access)) graph.members = graph.members.map(hidePrivateDetails);
    sendOk(
      res,
      `Đã tải sơ đồ gia phả ${treeId} (${graph.stats.total} thành viên, ${graph.links.length} liên kết).`,
      graph
    );
  })
);
