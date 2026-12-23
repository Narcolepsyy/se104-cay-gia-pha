import type { RequestHandler } from 'express';
import { prisma } from '../db/prisma.js';
import { sendError } from '../utils/response.js';

export const treeScope: RequestHandler = async (req, res, next) => {
  try {
    const raw = req.params.treeId ?? req.query.treeId ?? req.header('x-tree-id');
    const treeId = typeof raw === 'string' ? raw.trim() : '';
    if (!treeId) {
      sendError(res, 'Thiếu mã cây gia phả (treeId).', 400);
      return;
    }
    const tree = await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } });
    if (!tree) {
      sendError(res, `Cây gia phả "${treeId}" không tồn tại.`, 404);
      return;
    }
    res.locals.treeId = tree.maCayGiaPha;
    res.locals.tree = tree;
    next();
  } catch (err) {
    next(err);
  }
};