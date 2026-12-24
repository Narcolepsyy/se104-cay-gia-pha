import type { PhieuChiQuy, PhieuThuQuy } from '../types/models';

/** Khớp với MAX_VOUCHER_AMOUNT ở backend/src/utils/money.ts */
export const MAX_VOUCHER_AMOUNT = 999_999_999_999;

/**
 * Số tiền còn chi được vào một ngày: mức tồn quỹ thấp nhất tính từ ngày đó trở đi,
 * khớp với getAvailable ở backend/src/services/fund.service.ts.
 */
export function availableOn(day: string, receipts: PhieuThuQuy[], expenses: PhieuChiQuy[]): number {
  const changes = new Map<string, number>([[day, 0]]);
  const add = (date: string, amount: number) =>
    changes.set(date, (changes.get(date) ?? 0) + amount);
  receipts.forEach((row) => add(row.ngayThu, row.soTienThu));
  expenses.forEach((row) => add(row.ngayChi, -row.soTienChi));

  let balance = 0;
  let lowest = Infinity;
  for (const date of [...changes.keys()].sort()) {
    balance += changes.get(date)!;
    if (date >= day) lowest = Math.min(lowest, balance);
  }
  return lowest;
}
