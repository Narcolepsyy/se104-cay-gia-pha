import { AppError } from './errors.js';

const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 10_000;

const failures = new Map<string, { count: number; resetAt: number }>();

export function assertLoginAllowed(key: string, now = Date.now()): void {
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now || entry.count < MAX_FAILURES) return;
  const minutes = Math.ceil((entry.resetAt - now) / 60_000);
  throw new AppError(`Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${minutes} phút.`, 429, {
    code: 'TOO_MANY_ATTEMPTS',
  });
}

export function recordLoginFailure(key: string, now = Date.now()): void {
  const entry = failures.get(key);
  if (entry && entry.resetAt > now) {
    entry.count++;
    return;
  }
  if (failures.size >= MAX_KEYS) {
    for (const [k, v] of failures) if (v.resetAt <= now) failures.delete(k);
    if (failures.size >= MAX_KEYS) failures.delete(failures.keys().next().value!);
  }
  failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
}

export function clearLoginFailures(key: string): void {
  failures.delete(key);
}
