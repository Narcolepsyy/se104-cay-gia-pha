export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(amount)) + ' ₫';
}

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

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvContent =
    '\uFEFF' + [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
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
