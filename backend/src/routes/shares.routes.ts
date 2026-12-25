import { Router } from 'express';
import {
  requireAuth,
  requirePermission,
  requireTreeOwner,
  requireWritePermission,
} from '../middleware/auth.middleware.js';
import { treeScope } from '../middleware/treeScope.js';
import {
  ownerMemberSchema,
  publicSearchSchema,
  shareInputSchema,
  shareUpdateSchema,
} from '../schemas/share.schema.js';
import * as shareService from '../services/share.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOk } from '../utils/response.js';

/** YC10: mời người khác cùng xem hoặc sửa một cây. */
export const sharesRouter = Router();

const ownerOnly = [
  requireAuth,
  requireWritePermission('da-pha-he'),
  treeScope,
  requireTreeOwner,
];

sharesRouter.get(
  '/trees/public',
  requireAuth,
  requirePermission('da-pha-he'),
  asyncHandler(async (req, res) => {
    const { q } = publicSearchSchema.parse(req.query);
    sendOk(res, 'Các cây gia phả công khai', await shareService.searchPublicTrees(q));
  })
);

sharesRouter.get(
  '/trees/:treeId/shares',
  ...ownerOnly,
  asyncHandler(async (_req, res) => {
    sendOk(res, 'Danh sách chia sẻ của cây', await shareService.listShares(res.locals.tree));
  })
);

sharesRouter.post(
  '/trees/:treeId/shares',
  ...ownerOnly,
  asyncHandler(async (req, res) => {
    const invited = await shareService.inviteToTree(
      res.locals.tree,
      shareInputSchema.parse(req.body)
    );
    sendOk(res, `Đã gửi lời mời tới ${invited.hoTenHienThi} (${invited.tenDangNhap}).`, invited, 201);
  })
);

sharesRouter.put(
  '/trees/:treeId/shares/:username',
  ...ownerOnly,
  asyncHandler(async (req, res) => {
    const username = String(req.params.username);
    const updated = await shareService.updateShare(
      res.locals.tree,
      username,
      shareUpdateSchema.parse(req.body)
    );
    sendOk(res, `Đã cập nhật quyền của "${username}".`, updated);
  })
);

sharesRouter.delete(
  '/trees/:treeId/shares/:username',
  ...ownerOnly,
  asyncHandler(async (req, res) => {
    const username = String(req.params.username);
    await shareService.removeShare(res.locals.tree, username);
    sendOk(res, `"${username}" không còn xem được cây này qua lời mời nữa.`);
  })
);

sharesRouter.put(
  '/trees/:treeId/me',
  ...ownerOnly,
  asyncHandler(async (req, res) => {
    const { maThanhVien } = ownerMemberSchema.parse(req.body);
    await shareService.setOwnerMember(res.locals.tree, maThanhVien);
    sendOk(res, maThanhVien ? 'Đã lưu bạn là ai trong cây này.' : 'Đã bỏ liên kết của bạn với cây.');
  })
);

sharesRouter.post(
  '/invitations/:treeId/accept',
  requireAuth,
  requireWritePermission('da-pha-he'),
  asyncHandler(async (req, res) => {
    const tree = await shareService.acceptInvitation(
      String(req.params.treeId),
      req.auth!.tenDangNhap
    );
    sendOk(res, `Bạn đã vào cây "${tree.tenCayGiaPha}".`, tree);
  })
);

sharesRouter.delete(
  '/invitations/:treeId',
  requireAuth,
  requireWritePermission('da-pha-he'),
  asyncHandler(async (req, res) => {
    await shareService.dropInvitation(String(req.params.treeId), req.auth!.tenDangNhap);
    sendOk(res, 'Cây này không còn trong danh sách của bạn.');
  })
);
