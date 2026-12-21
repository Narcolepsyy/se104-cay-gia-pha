import { Router } from 'express';
import { createMemberInTree, deleteMemberById, listMembersByTree, updateMemberById } from '../services/member.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';
import { createMemberSchema, updateMemberSchema } from '../validators/member.validator.js';
import { getTreeGraph } from '../services/graph.service.js';

export const membersRouter = Router();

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


