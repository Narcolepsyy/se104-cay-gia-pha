/**
 * Vietnamese Solar <-> Lunar Calendar Converter (GMT+7)
 * Adapted from Hồ Ngọc Đức's astronomical algorithm for Vietnamese Lunar Calendar.
 */

const PI = Math.PI;
const VN_TIMEZONE = 7;

function intPart(d: number): number {
  return Math.floor(d);
}

export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = intPart((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    intPart((153 * m + 2) / 5) +
    365 * y +
    intPart(y / 4) -
    intPart(y / 100) +
    intPart(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + intPart((153 * m + 2) / 5) + 365 * y + intPart(y / 4) - 32083;
  }
  return jd;
}

export function jdToDate(jd: number): { day: number; month: number; year: number } {
  let a: number;
  let b: number;
  let c: number;
  if (jd > 2299160) {
    a = jd + 32044;
    b = intPart((4 * a + 3) / 146097);
    c = a - intPart((b * 146097) / 4);
  } else {
    b = 0;
    c = jd + 32082;
  }
  const d = intPart((4 * c + 3) / 1461);
  const e = c - intPart((1461 * d) / 4);
  const m = intPart((5 * e + 2) / 153);
  const day = e - intPart((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * intPart(m / 10);
  const year = b * 100 + d - 4800 + intPart(m / 10);
  return { day, month, year };
}

function getNewMoonDay(k: number, timeZone: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 = Jd1 + 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  const JdNew = Jd1 + C1 - deltat;
  return intPart(JdNew + 0.5 + timeZone / 24);
}

function getSunLongitude(jdn: number, timeZone: number): number {
  const T = (jdn - 2451545.5 - timeZone / 24) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - PI * 2 * intPart(L / (PI * 2));
  return intPart((L / PI) * 6);
}

function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = intPart(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitude(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = intPart((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

export interface LunarDate {
  day: number;
  month: number;
  year: number;
  leap: boolean;
}

export function solarToLunar(dd: number, mm: number, yy: number): LunarDate {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = intPart((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, VN_TIMEZONE);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, VN_TIMEZONE);
  }
  let a11 = getLunarMonth11(yy, VN_TIMEZONE);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, VN_TIMEZONE);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, VN_TIMEZONE);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = intPart((monthStart - a11) / 29);
  let lunarLeap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, VN_TIMEZONE);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        lunarLeap = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth -= 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }
  return { day: lunarDay, month: lunarMonth, year: lunarYear, leap: lunarLeap };
}

export function lunarToSolar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  lunarLeap = false
): { day: number; month: number; year: number } {
  let a11: number;
  let b11: number;
  if (lunarMonth < 11) {
    a11 = getLunarMonth11(lunarYear - 1, VN_TIMEZONE);
    b11 = getLunarMonth11(lunarYear, VN_TIMEZONE);
  } else {
    a11 = getLunarMonth11(lunarYear, VN_TIMEZONE);
    b11 = getLunarMonth11(lunarYear + 1, VN_TIMEZONE);
  }
  let off = lunarMonth - 11;
  if (off < 0) off += 12;
  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, VN_TIMEZONE);
    let leapMonth = leapOff - 2;
    if (leapMonth < 0) leapMonth += 12;
    if (lunarLeap && lunarMonth !== leapMonth) {
      return { day: 1, month: 1, year: lunarYear };
    } else if (lunarLeap || off >= leapOff) {
      off += 1;
    }
  }
  const k = intPart(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  const monthStart = getNewMoonDay(k + off, VN_TIMEZONE);
  return jdToDate(monthStart + lunarDay - 1);
}

export function solarIsoToLunar(isoDate: string): LunarDate | null {
  if (!isoDate) return null;
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return solarToLunar(parts[2], parts[1], parts[0]);
}

export function formatLunarShort(day: number | null, month: number | null): string {
  if (!day || !month) return '—';
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')} ÂL`;
}

export function solarDateForLunarInYear(
  lunarDay: number,
  lunarMonth: number,
  solarYear: number
): string {
  // Check lunarYear = solarYear and solarYear - 1 (since month 11/12 ÂL can fall in early solarYear)
  for (const ly of [solarYear, solarYear - 1, solarYear + 1]) {
    const s = lunarToSolar(lunarDay, lunarMonth, ly, false);
    if (s.year === solarYear) {
      return `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
    }
  }
  const fallback = lunarToSolar(lunarDay, lunarMonth, solarYear, false);
  return `${fallback.year}-${String(fallback.month).padStart(2, '0')}-${String(fallback.day).padStart(2, '0')}`;
}

export function daysUntilSolarDate(targetIso: string, fromDate = new Date()): number {
  const fromMidnight = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const [y, m, d] = targetIso.slice(0, 10).split('-').map(Number);
  const targetMidnight = new Date(y, m - 1, d);
  return Math.round((targetMidnight.getTime() - fromMidnight.getTime()) / (1000 * 60 * 60 * 24));
}

export function parseIsoToLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toSolarIso(s: { day: number; month: number; year: number }): string {
  return `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
}

/** Lễ giỗ đầu rơi vào năm âm lịch kế tiếp, không phải chính ngày mất. */
export function firstAnniversaryAfterDeath(
  lunarDay: number,
  lunarMonth: number,
  deathIso: string
): string {
  const dayAfter = parseIsoToLocalDate(deathIso);
  dayAfter.setDate(dayAfter.getDate() + 1);
  return getNextAnniversaryInfo(lunarDay, lunarMonth, dayAfter).solarIso;
}

export function getNextAnniversaryInfo(
  lunarDay: number,
  lunarMonth: number,
  fromDate = new Date()
): { solarIso: string; daysRemaining: number } {
  const curLunar = solarToLunar(
    fromDate.getDate(),
    fromDate.getMonth() + 1,
    fromDate.getFullYear()
  );
  const candidates = [curLunar.year - 1, curLunar.year, curLunar.year + 1]
    .map((ly) => {
      const solarIso = toSolarIso(lunarToSolar(lunarDay, lunarMonth, ly, false));
      return {
        solarIso,
        daysRemaining: daysUntilSolarDate(solarIso, fromDate),
      };
    })
    .filter((c) => c.daysRemaining >= 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  if (candidates.length > 0) {
    return candidates[0];
  }

  const fallbackIso = toSolarIso(lunarToSolar(lunarDay, lunarMonth, curLunar.year + 1, false));
  return { solarIso: fallbackIso, daysRemaining: daysUntilSolarDate(fallbackIso, fromDate) };
}
