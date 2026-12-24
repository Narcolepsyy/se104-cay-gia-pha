import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { canWriteFunction, listManagedTreeIds } from '../services/access.service.js';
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

export function requireLinkedMember(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    sendError(res, 'Vui lòng đăng nhập để thực hiện thao tác này.', 401);
    return;
  }
  if (!req.auth.maThanhVien) {
    sendError(res, 'Tài khoản chưa liên kết với thành viên để lập phiếu.', 403);
    return;
  }
  next();
}

async function resolveTreeId(req: Request): Promise<string | null> {
  if (req.params.treeId) return String(req.params.treeId).trim();
  const member = await prisma.thanhVien.findUnique({
    where: { maThanhVien: String(req.params.id ?? '').trim() },
    select: { maCayGiaPha: true },
  });
  return member?.maCayGiaPha ?? null;
}

/**
 * Chỉ cho thao tác trên cây mình tạo hoặc cây mình là thành viên. Cây hoặc thành viên không tồn tại
 * được chuyển tiếp để tầng nghiệp vụ trả 404.
 */
export async function requireTreeAccess(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const treeId = await resolveTreeId(req);
    if (treeId && !(await listManagedTreeIds(req.auth!)).has(treeId)) {
      const exists = await prisma.cayGiaPha.count({ where: { maCayGiaPha: treeId } });
      if (exists > 0) {
        sendError(res, `Tài khoản không quản lý cây gia phả "${treeId}".`, 403);
        return;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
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
