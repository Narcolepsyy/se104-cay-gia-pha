/** Khoảng trắng không ngắt để ký hiệu tiền luôn đi cùng con số. */
export function formatVND(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))}\u00A0đ`;
}

/** Tách hàng nghìn trong chuỗi chữ số đang gõ: "5000000" thành "5.000.000". */
export const groupDigits = (digits: string, separator = '.') =>
  digits.replace(/\B(?=(\d{3})+$)/g, separator);

/** Số tiền rút gọn cho ô hẹp: 10500000 thành "10,5 triệu". */
export function formatVNDShort(amount: number): string {
  const [divisor, unit] = amount >= 1e9 ? [1e9, 'tỷ'] : [1e6, 'triệu'];
  if (amount < 1e6) return formatVND(amount);
  const value = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(amount / divisor);
  return `${value}\u00A0${unit}`;
}

/** Chữ thường, bỏ dấu, để tìm "minh khoi" cũng ra "Minh Khôi"; khớp với cách tìm của máy chủ. */
export const foldText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();

export function formatDateVN(iso: string | null | undefined): string {
  if (!iso) return '—';
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function formatDateTimeVN(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [datePart, timePart] = iso.split('T');
  const dStr = formatDateVN(datePart);
  if (!timePart) return dStr;
  return `${dStr} ${timePart.slice(0, 5)}`;
}

const TYPED_DATE =
  /^(?:(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*|(\d{2})[/.-]?(\d{2})[/.-]?)(\d{4})(?:[\s,]*(\d{1,2})\s*[:h]?\s*(\d{2}))?$/;

/** Đổi chữ người dùng gõ "24/12/2026 08:30" hoặc "24122026" sang dạng lưu trữ; chưa đúng thì trả về null. */
export function parseDateVN(text: string, withTime = false): string | null {
  const match = TYPED_DATE.exec(text.trim());
  if (!match || withTime !== (match[7] !== undefined)) return null;
  const day = match[1] ?? match[3];
  const month = match[2] ?? match[4];
  const [year, hour, minute] = match.slice(5);
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const value = withTime ? `${iso}T${hour.padStart(2, '0')}:${minute}` : iso;
  return isValidDateInput(value, withTime) ? value : null;
}

export function isValidDateInput(iso: string, withTime = false): boolean {
  const pattern = withTime ? /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/ : /^\d{4}-\d{2}-\d{2}$/;
  if (!pattern.test(iso)) return false;
  const day = iso.slice(0, 10);
  const parsed = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) return false;
  return !withTime || (Number(iso.slice(11, 13)) < 24 && Number(iso.slice(14, 16)) < 60);
}

export function getYearFromIso(iso: string | null | undefined): number {
  if (!iso) return 0;
  return Number(iso.slice(0, 4)) || 0;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function nowDateTimeLocal(): string {
  const d = new Date();
  return `${todayIso()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** `caption` là các dòng tiêu đề biểu mẫu (tên cây, giai đoạn) đứng trước hàng tên cột. */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
  caption: string[] = []
): void {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const captionRows = caption.length > 0 ? [...caption.map((line) => [line]), []] : [];
  const csvContent =
    '\uFEFF' + [...captionRows, headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');
  downloadBlob(filename, new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }));
}

export function downloadJson(filename: string, data: unknown): void {
  const content = JSON.stringify(data, null, 2);
  downloadBlob(filename, new Blob([content], { type: 'application/json;charset=utf-8' }));
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
