import type { Response } from 'express';

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

export function sendOk<T>(res: Response, message: string, data?: T, status = 200): Response {
  const payload: ActionResult<T> = data !== undefined ? { ok: true, message, data } : { ok: true, message };
  return res.status(status).json(payload);
}

export function sendError(res: Response, message: string, status = 400, data?: unknown): Response {
  const payload: ActionResult<unknown> = data !== undefined ? { ok: false, message, data } : { ok: false, message };
  return res.status(status).json(payload);
}
