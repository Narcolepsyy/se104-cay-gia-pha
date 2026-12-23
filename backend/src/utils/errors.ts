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
