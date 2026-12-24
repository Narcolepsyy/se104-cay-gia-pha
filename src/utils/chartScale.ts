const SHORT = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const LONG = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

/** Số ghi trên biểu đồ, tối đa khoảng 6 ký tự; số quá nhỏ ghi "<0,01" chứ không làm tròn thành 0. */
export function chartNumber(value: number): string {
  if (value !== 0 && Math.abs(value) < 0.005) return value > 0 ? '<0,01' : '>−0,01';
  return (Math.abs(value) < 999.995 ? SHORT : LONG).format(value);
}

/** Các mốc tròn (1, 2, 5, 10...) phủ hết khoảng giá trị, luôn có mốc 0. */
export function axisTicks(values: number[], wholeNumbers: boolean): number[] {
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  const rough = (top - bottom || 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const nice = [1, 2, 5, 10].map((n) => n * magnitude).find((n) => n >= rough)!;
  const step = Math.max(wholeNumbers ? 1 : 0.01, nice);
  const [first, last] = [Math.floor(bottom / step), Math.max(1, Math.ceil(top / step))];
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** Đơn vị tiền của biểu đồ, chọn theo số lớn nhất để số ghi trên cột luôn ngắn. */
export function moneyScale(amounts: number[]): { divisor: number; unit: string } {
  const top = Math.max(0, ...amounts.map(Math.abs));
  if (top >= 1e10) return { divisor: 1e9, unit: 'tỷ đồng' };
  if (top >= 1e6) return { divisor: 1e6, unit: 'triệu đồng' };
  return { divisor: 1e3, unit: 'nghìn đồng' };
}
