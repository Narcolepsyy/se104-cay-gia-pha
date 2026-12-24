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

  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: unknown }).status === 400
  ) {
    return sendError(res, 'Định dạng JSON trong yêu cầu không hợp lệ', 400);
  }

  if (typeof err === 'object' && err !== null && (err as { type?: unknown }).type === 'entity.too.large') {
    return sendError(res, 'Dữ liệu gửi lên vượt quá dung lượng cho phép.', 413);
  }

  if (typeof err === 'object' && err !== null && 'code' in err) {
    const prismaErr = err as { code?: unknown; meta?: unknown };
    if (prismaErr.code === 'P2002') {
      return sendError(res, 'Dữ liệu bị trùng khóa duy nhất trong CSDL.', 409, {
        code: prismaErr.code,
        meta: prismaErr.meta,
      });
    }
    if (prismaErr.code === 'P2003') {
      return sendError(res, 'Vi phạm ràng buộc khóa ngoại trong CSDL.', 409, {
        code: prismaErr.code,
        meta: prismaErr.meta,
      });
    }
    if (prismaErr.code === 'P2025') {
      return sendError(res, 'Không tìm thấy bản ghi cần thao tác trong CSDL.', 404);
    }
  }

  console.error('[API Error]', err);
  return sendError(res, 'Hệ thống gặp lỗi khi xử lý yêu cầu. Vui lòng thử lại.', 500);
}
