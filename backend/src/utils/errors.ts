export class AppError extends Error {
  readonly status: number;
  readonly statusCode: number;
  readonly data?: unknown;

  constructor(message: string, status = 400, data?: unknown) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.statusCode = status;
    this.data = data;
  }
}

/** Lỗi gắn với một ô nhập, để giao diện hiện ngay dưới ô đó. */
export function fieldError(
  field: string,
  message: string,
  code = 'INVALID_FIELD',
  status = 400,
  extra: Record<string, unknown> = {}
): AppError {
  return new AppError(message, status, { code, fieldErrors: { [field]: [message] }, ...extra });
}
