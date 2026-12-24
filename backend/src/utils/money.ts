/** Cột tiền trong CSDL là BIGINT (Prisma trả về bigint); API luôn trả số nguyên JSON. */
export const MAX_VOUCHER_AMOUNT = 999_999_999_999;
/** Định mức và tham số vẫn là cột INTEGER 32-bit. */
export const MAX_QUOTA_AMOUNT = 2_000_000_000;

export function toMoney(value: bigint | number | null | undefined): number {
  return Number(value ?? 0);
}

export function receiptToJson<T extends { soTienThu: bigint }>(row: T) {
  return { ...row, soTienThu: toMoney(row.soTienThu) };
}

export function disbursementToJson<T extends { soTienChi: bigint }>(row: T) {
  return { ...row, soTienChi: toMoney(row.soTienChi) };
}

export function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}
