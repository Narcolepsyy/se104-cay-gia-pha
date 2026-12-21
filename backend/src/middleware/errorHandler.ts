import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { sendError } from '../utils/response.js';

function isPrismaError(err: unknown): err is { code: string; meta?: unknown; message: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code: unknown }).code === 'string' &&
    (err as { code: string }).code.startsWith('P')
  );
}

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
    return sendError(res, err.message, err.statusCode, err.data);
  }

  if (err instanceof ZodError) {
    return sendError(res, 'Dữ liệu đầu vào không hợp lệ', 400, err.flatten());
  }

  if (
    err instanceof SyntaxError &&
    'status' in err && err.status === 400
  ) {
    return sendError(res, 'Định dạng JSON trong yêu cầu không hợp lệ', 400);
  }

  if (isPrismaError(err)) {
    if (err.code === 'P2025') {
      return sendError(res, 'Không tìm thấy bản ghi dữ liệu được yêu cầu', 404);
    }
    if (err.code === 'P2002') {
      return sendError(res, 'Dữ liệu bị trùng khóa duy nhất trong cơ sở dữ liệu', 409, {
        code: err.code,
        meta: err.meta,
      });
    }
    if (err.code === 'P2003') {
      return sendError(res, 'Vi phạm ràng buộc khóa ngoại trong cơ sở dữ liệu', 409, {
        code: err.code,
        meta: err.meta,
      });
    }
  }

  console.error('[API Error]', err);
  const message = err instanceof Error ? err.message : 'Lỗi máy chủ nội bộ';
  return sendError(res, message, 500);
}
