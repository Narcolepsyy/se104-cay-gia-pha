import type { KetThuc, LoaiThuChi, PhieuChiQuy, PhieuThuQuy } from '../types/models';
import { isCondolenceReason } from './fundReasons';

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

/**
 * Tiền phúng viếng đã chi cho một người từ ngày mất và các phiếu đã lập; định mức QĐ8 tính trên tổng này.
 * Người còn sống thì chưa có khoản phúng viếng nào.
 */
export function condolencePaid(
  death: KetThuc | undefined,
  expenses: PhieuChiQuy[],
  reasons: LoaiThuChi[]
) {
  const deathDay = death?.ngayGioMat.slice(0, 10);
  const condolenceIds = new Set(reasons.filter(isCondolenceReason).map((l) => l.maLoaiThuChi));
  const vouchers = expenses.filter(
    (row) =>
      deathDay !== undefined &&
      row.maThanhVienNhan === death?.maThanhVien &&
      row.ngayChi >= deathDay &&
      condolenceIds.has(row.maLoaiThuChi)
  );
  return {
    total: vouchers.reduce((sum, row) => sum + row.soTienChi, 0),
    codes: vouchers
      .map((row) => row.maPhieuChi)
      .sort()
      .join(', '),
  };
}
