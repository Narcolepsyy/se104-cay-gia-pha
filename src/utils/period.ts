import { formatDateVN, isValidDateInput, todayIso } from './format';

/** Kỳ xem sổ quỹ: một khoảng ngày, chọn nhanh theo tháng, quý, năm hoặc tự nhập. Ngày trống là không giới hạn. */
export type PeriodKind = 'all' | 'month' | 'quarter' | 'year' | 'range';

export interface Period {
  kind: PeriodKind;
  from: string;
  to: string;
}

/** Một cột của biểu đồ theo thời gian. */
export interface TimeGroup {
  label: string;
  from: string;
  to: string;
}

export const ALL_TIME: Period = { kind: 'all', from: '', to: '' };

const pad = (n: number) => String(n).padStart(2, '0');

function monthsRange(year: number, firstMonth: number, count: number) {
  const lastDay = new Date(Date.UTC(year, firstMonth + count - 1, 0)).toISOString().slice(0, 10);
  return { from: `${year}-${pad(firstMonth)}-01`, to: lastDay };
}

/** Kỳ thuộc loại `kind` có chứa ngày `day`. */
export function periodAround(kind: PeriodKind, day = todayIso()): Period {
  const [year, month] = [Number(day.slice(0, 4)), Number(day.slice(5, 7))];
  if (kind === 'month') return { kind, ...monthsRange(year, month, 1) };
  if (kind === 'quarter')
    return { kind, ...monthsRange(year, Math.floor((month - 1) / 3) * 3 + 1, 3) };
  if (kind === 'year') return { kind, ...monthsRange(year, 1, 12) };
  return { ...ALL_TIME, kind };
}

export const quarterOf = (day: string) => Math.ceil(Number(day.slice(5, 7)) / 3);

export function checkPeriod({ from, to }: Period): { from?: string; to?: string } {
  const problem = 'Ngày không đúng. Hãy nhập ngày/tháng/năm, ví dụ 24/12/2026.';
  if (from && !isValidDateInput(from)) return { from: problem };
  if (to && !isValidDateInput(to)) return { to: problem };
  if (from && to && from > to) return { to: 'Đến ngày phải bằng hoặc sau Từ ngày.' };
  return {};
}

export function periodLabel({ kind, from, to }: Period): string {
  if (kind === 'month') return `Tháng ${Number(from.slice(5, 7))} năm ${from.slice(0, 4)}`;
  if (kind === 'quarter') return `Quý ${quarterOf(from)} năm ${from.slice(0, 4)}`;
  if (kind === 'year') return `Năm ${from.slice(0, 4)}`;
  if (from && to) return `Từ ${formatDateVN(from)} đến ${formatDateVN(to)}`;
  if (from) return `Từ ${formatDateVN(from)}`;
  if (to) return `Đến ${formatDateVN(to)}`;
  return 'Tất cả thời gian';
}

const MAX_GROUPS = 12;

/** Chia khoảng năm thành tối đa 12 cột, gộp 2, 5, 10 hoặc 20 năm khi khoảng dài. */
export function yearGroups(fromYear: number, toYear: number) {
  const size =
    [1, 2, 5, 10].find(
      (n) => Math.floor(toYear / n) - Math.floor(fromYear / n) + 1 <= MAX_GROUPS
    ) ?? 20;
  const groups: TimeGroup[] = [];
  for (let start = Math.floor(fromYear / size) * size; start <= toYear; start += size) {
    const [first, last] = [Math.max(start, fromYear), Math.min(start + size - 1, toYear)];
    groups.push({
      label: first === last ? String(first) : `${first}–${last}`,
      from: `${first}-01-01`,
      to: `${last}-12-31`,
    });
  }
  return { size, groups };
}

const monthIndex = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;

/** Nhãn của cột chỉ gồm một phần tháng, quý hoặc năm: ghi rõ ngày đầu và ngày cuối. */
function daysLabel(from: string, to: string): string {
  const [first, last] = [formatDateVN(from), formatDateVN(to)];
  const [dayOnly, year] = [(date: string) => date.slice(0, 5), (date: string) => date.slice(6)];
  if (from === to) return dayOnly(first);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${first.slice(0, 2)}–${dayOnly(last)}`;
  if (year(first) === year(last)) return `${dayOnly(first)}–${dayOnly(last)} ${year(last)}`;
  return `${dayOnly(first)} ${year(first)}–${dayOnly(last)} ${year(last)}`;
}

/**
 * Chia kỳ xem thành tối đa 12 cột: theo tuần trong tháng, theo tháng, theo quý hoặc theo năm.
 * Bỏ phần sau `lastDay`; kỳ tự chọn hoặc không giới hạn thì bỏ cả phần trước phiếu đầu tiên (`firstDay`).
 * Cột ở hai đầu bị cắt theo đúng ngày đã chọn.
 */
export function timeGroups(
  { kind, from, to }: Period,
  firstDay: string,
  lastDay: string
): TimeGroup[] {
  const byCalendar = kind === 'month' || kind === 'quarter' || kind === 'year';
  const start = byCalendar || from > firstDay ? from : firstDay;
  const end = to && to < lastDay ? to : lastDay;
  if (start > end) return [];

  const clipped = (groups: TimeGroup[]) =>
    groups
      .filter((group) => group.to >= start && group.from <= end)
      .map((group) => {
        const first = group.from < from ? from : group.from;
        const last = to && group.to > to ? to : group.to;
        const whole = first === group.from && last === group.to;
        return { label: whole ? group.label : daysLabel(first, last), from: first, to: last };
      });

  const months = monthIndex(end) - monthIndex(start) + 1;
  if (months === 1) {
    const month = monthsRange(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 1);
    const day = (n: number) => start.slice(0, 8) + pad(n);
    return clipped(
      [
        [day(1), day(7)],
        [day(8), day(14)],
        [day(15), day(21)],
        [day(22), month.to],
      ].map(([a, b]) => ({ label: daysLabel(a, b), from: a, to: b }))
    );
  }
  const size = months <= MAX_GROUPS ? 1 : 3;
  const firstIndex = Math.floor(monthIndex(start) / size) * size;
  const count = Math.floor(monthIndex(end) / size) - firstIndex / size + 1;
  if (count > MAX_GROUPS)
    return clipped(yearGroups(Number(start.slice(0, 4)), Number(end.slice(0, 4))).groups);
  return clipped(
    Array.from({ length: count }, (_, i) => {
      const index = firstIndex + i * size;
      const [year, month] = [Math.floor(index / 12), (index % 12) + 1];
      const name = size === 1 ? `T${month}` : `Quý ${Math.ceil(month / 3)}`;
      // Chỉ ghi năm ở cột đầu và ở đầu mỗi năm để các nhãn không dính vào nhau
      return {
        label: i === 0 || month === 1 ? `${name} ${year}` : name,
        ...monthsRange(year, month, size),
      };
    })
  );
}
