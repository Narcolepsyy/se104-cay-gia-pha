import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Request } from 'express';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export async function loginAccount(username: string, password: string) {
  const account = await prisma.taiKhoan.findUnique({ where: { tenDangNhap: username.trim() } });
  if (!account || account.trangThai !== 'Kích hoạt' || !await bcrypt.compare(password, account.matKhauHash)) {
    throw new AppError('Tên đăng nhập hoặc mật khẩu không hợp lệ.', 401, { code: 'INVALID_CREDENTIALS' });
  }
  const token = jwt.sign({ sub: account.tenDangNhap }, env.jwtSecret, { expiresIn: '7d' });
  const { matKhauHash: _hash, ...safeAccount } = account;
  return { token, account: safeAccount };
}

export async function requireAccount(req: Request) {
  const token = /^Bearer (.+)$/i.exec(req.get('authorization') ?? '')?.[1];
  if (!token) throw new AppError('Vui lòng đăng nhập để thực hiện thao tác này.', 401, { code: 'AUTH_REQUIRED' });
  let sub: string;
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (typeof payload === 'string' || typeof payload.sub !== 'string') throw new Error('Invalid token');
    sub = payload.sub;
  } catch {
    throw new AppError('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 401, { code: 'INVALID_TOKEN' });
  }
  const account = await prisma.taiKhoan.findUnique({ where: { tenDangNhap: sub } });
  if (!account || account.trangThai !== 'Kích hoạt') throw new AppError('Tài khoản không còn hoạt động.', 403, { code: 'ACCOUNT_DISABLED' });
  return account;
}

export async function requireTreasurer(req: Request) {
  const account = await requireAdmin(req);
  if (!account.maThanhVien) throw new AppError('Tài khoản chưa liên kết với thành viên để lập phiếu.', 403, { code: 'MEMBER_REQUIRED' });
  return account;
}

export async function requireAdmin(req: Request) {
  const account = await requireAccount(req);
  if (account.maNhomQuyen !== 'NQ_ADMIN') throw new AppError('Tài khoản không có quyền quản trị thao tác này.', 403, { code: 'FORBIDDEN' });
  return account;
}
