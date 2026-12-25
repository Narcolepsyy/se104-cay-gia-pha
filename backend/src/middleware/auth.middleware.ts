import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import {
  canEditTree,
  canViewFund,
  canWriteFunction,
  getTreeAccess,
  isPublicOnly,
  type TreeAccess,
} from '../services/access.service.js';
import { sendError } from '../utils/response.js';

export interface AuthContext {
  tenDangNhap: string;
  maThanhVien: string | null;
  maNhomQuyen: string;
  tenNhomQuyen: string;
  trangThai: string;
  hoTenHienThi: string | null;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.get('authorization') ?? '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    const token = match?.[1]?.trim();

    if (!token) {
      sendError(res, 'Vui lòng đăng nhập để thực hiện thao tác này.', 401);
      return;
    }

    let sub: string;
    try {
      const payload = jwt.verify(token, env.jwtSecret);
      if (typeof payload === 'string' || typeof payload.sub !== 'string' || !payload.sub) {
        sendError(res, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 401);
        return;
      }
      sub = payload.sub;
    } catch {
      sendError(res, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 401);
      return;
    }

    const account = await prisma.taiKhoan.findUnique({
      where: { tenDangNhap: sub },
      include: {
        nhomNguoiDung: {
          include: {
            phanQuyen: true,
          },
        },
      },
    });

    if (!account || account.trangThai !== 'Kích hoạt') {
      sendError(res, 'Tài khoản đang bị khóa hoặc không còn hoạt động.', 403);
      return;
    }

    req.auth = {
      tenDangNhap: account.tenDangNhap,
      maThanhVien: account.maThanhVien,
      maNhomQuyen: account.maNhomQuyen,
      tenNhomQuyen: account.nhomNguoiDung.tenNhomQuyen,
      trangThai: account.trangThai,
      hoTenHienThi: account.hoTenHienThi,
      permissions: account.nhomNguoiDung.phanQuyen.map((p) => p.maChucNang),
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(maChucNang: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      sendError(res, 'Vui lòng đăng nhập để thực hiện thao tác này.', 401);
      return;
    }
    if (!req.auth.permissions.includes(maChucNang)) {
      sendError(res, 'Tài khoản không có quyền truy cập chức năng này.', 403);
      return;
    }
    next();
  };
}

/** Cho qua khi tài khoản có ít nhất một trong các chức năng cần dữ liệu này. */
export function requireAnyPermission(...maChucNang: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      sendError(res, 'Vui lòng đăng nhập để thực hiện thao tác này.', 401);
      return;
    }
    if (!maChucNang.some((code) => req.auth!.permissions.includes(code))) {
      sendError(res, 'Tài khoản không có quyền truy cập chức năng này.', 403);
      return;
    }
    next();
  };
}

export function requireWritePermission(maChucNang: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      sendError(res, 'Vui lòng đăng nhập để thực hiện thao tác này.', 401);
      return;
    }
    if (!canWriteFunction(req.auth, maChucNang)) {
      sendError(res, 'Tài khoản không có quyền thực hiện thao tác cập nhật dữ liệu này.', 403);
      return;
    }
    next();
  };
}

async function resolveTree(req: Request) {
  const select = { maCayGiaPha: true, congKhai: true, tenCayGiaPha: true } as const;
  if (req.params.treeId) {
    const maCayGiaPha = String(req.params.treeId).trim();
    return prisma.cayGiaPha.findUnique({ where: { maCayGiaPha }, select });
  }
  const member = await prisma.thanhVien.findUnique({
    where: { maThanhVien: String(req.params.id ?? '').trim() },
    select: { cayGiaPha: { select } },
  });
  return member?.cayGiaPha ?? null;
}

/**
 * Kiểm tra quyền trên cây của yêu cầu và ghi lại ở res.locals.access. Cây hoặc thành viên không tồn tại
 * được chuyển tiếp để tầng nghiệp vụ trả 404.
 */
function requireTree(allowed: (access: TreeAccess) => boolean, denied: (name: string) => string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tree = await resolveTree(req);
      if (tree) {
        const access = await getTreeAccess(req.auth!, tree);
        if (!access) {
          sendError(res, 'Người dùng không có quyền truy cập cây gia phả này.', 403);
          return;
        }
        if (!allowed(access)) {
          sendError(res, denied(tree.tenCayGiaPha), 403);
          return;
        }
        res.locals.access = access;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Xem phả đồ và hồ sơ: người trong danh sách của cây, hoặc bất kỳ ai khi cây công khai. */
export const requireTreeView = requireTree(
  () => true,
  () => ''
);

/** Xem lịch sự kiện, báo cáo: không dành cho người lạ xem cây công khai. */
export const requireTreeMember = requireTree(
  (access) => !isPublicOnly(access),
  (name) => `Lịch sự kiện và báo cáo của cây "${name}" chỉ dành cho người được chủ cây mời.`
);

/** Xem sổ quỹ: người trong họ và người được sửa cây. */
export const requireFundView = requireTree(
  canViewFund,
  (name) => `Sổ quỹ của cây "${name}" chỉ dành cho người trong họ và người được sửa cây.`
);

/** Thêm, sửa, xóa dữ liệu trong cây: chủ cây hoặc người được mời với quyền Sửa. */
export const requireTreeAccess = requireTree(
  canEditTree,
  (name) => `Bạn chỉ được xem cây gia phả "${name}", không được sửa.`
);

/** Đổi tên, xóa, xuất dữ liệu, mời người khác: chỉ người tạo cây. */
export const requireTreeOwner = requireTree(
  (access) => access.quyen === 'Chủ sở hữu',
  (name) => `Chỉ chủ cây "${name}" mới được thực hiện thao tác này.`
);

/** Lập phiếu quỹ cần biết người lập là ai: người được gắn trong cây này, hoặc trong hồ sơ tài khoản. */
export function requireLinkedMember(req: Request, res: Response, next: NextFunction): void {
  const memberId = (res.locals.access as TreeAccess | undefined)?.maThanhVien ?? req.auth?.maThanhVien;
  if (!memberId) {
    sendError(
      res,
      'Chưa biết bạn là ai trong cây để ghi tên thủ quỹ. Chủ cây chọn mục "Tôi là" hoặc gắn thành viên cho bạn ở phần Chia sẻ của màn Quản lý đa phả hệ.',
      403
    );
    return;
  }
  res.locals.actorMemberId = memberId;
  next();
}

/** Các màn hình có danh sách chọn thành viên hoặc hiển thị hồ sơ thành viên. */
export const requireMemberView = requireAnyPermission(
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
