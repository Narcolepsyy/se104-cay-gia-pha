/** Mã kế tiếp theo kiểu mã đang dùng của tiền tố đó (PT005 → PT006, LTT10 → LTT11). */
export function nextCode(prefix: string, existingIds: string[], pad = 3): string {
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  let maxNum = 0;
  let width = pad;
  for (const id of existingIds) {
    const digits = pattern.exec(id)?.[1];
    if (digits && Number(digits) > maxNum) {
      maxNum = Number(digits);
      width = digits.length;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(width, '0')}`;
}

export function getVietnamTodayIso(now = new Date()): string {
  return new Date(now.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}
