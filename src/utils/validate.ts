import { formatVND, isValidDateInput } from './format';
import { moneyProblem } from './typedMoney';

/** Lỗi theo từng ô của một form; ô không có lỗi thì không có khóa. */
export type FieldErrors = Record<string, string>;

export function collectErrors(checks: Record<string, string | undefined>): FieldErrors {
  return Object.fromEntries(
    Object.entries(checks).filter((entry): entry is [string, string] => Boolean(entry[1]))
  );
}

export const requireText = (value: string, label: string) =>
  value.trim() ? undefined : `Vui lòng nhập ${label}.`;

export const requireChoice = (value: string, label: string) =>
  value ? undefined : `Vui lòng chọn ${label}.`;

export function checkDate(value: string, label: string, withTime = false): string | undefined {
  if (!value.trim()) return `Vui lòng nhập ${label}.`;
  if (isValidDateInput(value, withTime)) return undefined;
  return withTime
    ? 'Ngày giờ không đúng. Hãy nhập ngày/tháng/năm và giờ, ví dụ 24/12/2026 08:30.'
    : 'Ngày không đúng. Hãy nhập ngày/tháng/năm, ví dụ 24/12/2026.';
}

export function checkInteger(
  value: string,
  label: string,
  { min, max, format = String }: { min: number; max: number; format?: (n: number) => string }
): string | undefined {
  if (!value.trim()) return `Vui lòng nhập ${label}.`;
  const number = Number(value);
  if (Number.isInteger(number) && number >= min && number <= max) return undefined;
  const name = label.charAt(0).toLocaleUpperCase('vi') + label.slice(1);
  return `${name} phải là số nguyên từ ${format(min)} đến ${format(max)}.`;
}

/** Ô số tiền: chữ chưa phải số tiền đúng thì báo lỗi, không bao giờ lưu thành số khác. */
export const checkMoney = (value: string, label: string, range: { min: number; max: number }) =>
  moneyProblem(value) ?? checkInteger(value, label, { ...range, format: formatVND });

/** Khớp với newPassword ở backend/src/schemas/auth.schema.ts */
export function checkNewPassword(value: string): string | undefined {
  if (!value) return 'Vui lòng nhập mật khẩu.';
  if (!value.trim()) return 'Mật khẩu không được chỉ gồm khoảng trắng.';
  if (value.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự.';
  return undefined;
}
