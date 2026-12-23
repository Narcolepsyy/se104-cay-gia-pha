import { Router } from 'express';
import { memberSearchQuerySchema, treeIdSchema } from '../schemas/memberSearch.schema.js';
import { searchMembers } from '../services/memberSearch.service.js';
import { sendError, sendOk } from '../utils/response.js';

export const membersRouter = Router();

// TODO (issue #2): gắn middleware xác thực JWT + phân quyền RBAC (QĐ11) cho route này.
membersRouter.get('/trees/:treeId/members', async (req, res, next) => {
  try {
    const treeId = treeIdSchema.parse(req.params.treeId);
    const query = memberSearchQuerySchema.parse(req.query);

    const result = await searchMembers(treeId, query);
    if (!result) {
      return sendError(res, `Không tìm thấy cây gia phả "${treeId}"`, 404);
    }

    const message =
      result.pagination.total === 0
        ? 'Không tìm thấy thành viên phù hợp'
        : `Tìm thấy ${result.pagination.total} thành viên phù hợp`;
    return sendOk(res, message, result);
  } catch (err) {
    return next(err);
  }
});
