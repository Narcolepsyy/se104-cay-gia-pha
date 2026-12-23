import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { sendError } from '../utils/response.js';

export function notFoundHandler(_req: Request, res: Response): Response {
  return sendError(res, 'Đường dẫn API không tồn tại', 404);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (err instanceof AppError) {
    return sendError(res, err.message, err.status, err.data);
  }

  if (err instanceof ZodError) {
    return sendError(res, 'Dữ liệu đầu vào không hợp lệ', 400, err.flatten());
  }

  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: string }).code;
    if (code === 'P2002') {
      return sendError(res, 'Dữ liệu bị trùng khóa duy nhất trong CSDL.', 409);
    }
    if (code === 'P2025') {
      return sendError(res, 'Không tìm thấy bản ghi cần thao tác trong CSDL.', 404);
    }
  }

  console.error('[API Error]', err);
  const message = err instanceof Error ? err.message : 'Lỗi máy chủ nội bộ';
  return sendError(res, message, 500);
}
