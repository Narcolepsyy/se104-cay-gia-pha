/** Ngày trong thông báo cho người dùng: dd/mm/yyyy, kèm giờ khi có và được yêu cầu. */
export function formatDateVn(iso: string, withTime = false): string {
  const [day, time] = iso.split('T');
  const [year, month, date] = day.split('-');
  const text = `${date}/${month}/${year}`;
  return withTime && time ? `${text} ${time.slice(0, 5)}` : text;
}

/** Cộng tháng vào một ngày YYYY-MM-DD; ngày vượt cuối tháng thì lấy ngày cuối tháng. */
export function addMonths(isoDay: string, months: number): string {
  const [year, month, day] = isoDay.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

/** Số tuổi tròn vào một ngày. */
export function ageOn(birthIso: string, isoDay: string): number {
  const years = Number(isoDay.slice(0, 4)) - Number(birthIso.slice(0, 4));
  return isoDay.slice(5, 10) < birthIso.slice(5, 10) ? years - 1 : years;
}
