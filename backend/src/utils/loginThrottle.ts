import { AppError } from './errors.js';

const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 10_000;

const attempts = new Map<string, { count: number; resetAt: number }>();

export function assertAllowed(key: string, reason: string, max: number, now = Date.now()): void {
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now || entry.count < max) return;
  const minutes = Math.ceil((entry.resetAt - now) / 60_000);
  throw new AppError(`${reason} Vui lòng thử lại sau ${minutes} phút.`, 429, {
    code: 'TOO_MANY_ATTEMPTS',
  });
}

export const assertLoginAllowed = (key: string) =>
  assertAllowed(key, 'Đăng nhập sai quá nhiều lần.', MAX_FAILURES);

export function recordAttempt(key: string, now = Date.now()): void {
  const entry = attempts.get(key);
  if (entry && entry.resetAt > now) {
    entry.count++;
    return;
  }
  if (attempts.size >= MAX_KEYS) {
    for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k);
    if (attempts.size >= MAX_KEYS) attempts.delete(attempts.keys().next().value!);
  }
  attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
}

export function clearLoginFailures(key: string): void {
  attempts.delete(key);
}
