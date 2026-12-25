import { prisma } from '../db/prisma.js';
import { getVietnamTodayIso, nextCode } from '../utils/codeGen.js';
import { AppError, fieldError } from '../utils/errors.js';
import { writeLock } from '../utils/lock.js';
import {
  daysUntilSolarDate,
  firstAnniversaryAfterDeath,
  getNextAnniversaryInfo,
  parseIsoToLocalDate,
  solarDateForLunarInYear,
  solarIsoToLunar,
  solarToLunar,
} from '../utils/lunar.js';
import { getParam } from './params.service.js';

async function ensureTreeExists(treeId: string) {
  const tree = await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } });
  if (!tree) {
    throw new AppError(`Không tìm thấy cây gia phả "${treeId}".`, 404);
  }
  return tree;
}

const getReminderWindowDays = () => getParam(prisma, 'SoNgayNhacGioTruoc');

const eventInclude = {
  nhanVatChinh: {
    select: { maThanhVien: true, hoTen: true, doi: true, gioiTinh: true, trangThai: true },
  },
  nguoiChuTri: {
    select: { maThanhVien: true, hoTen: true, doi: true, gioiTinh: true, trangThai: true },
  },
  mocTuoi: {
    select: { maMocTuoi: true, tuoiMungTho: true, danhHieuMungTho: true },
  },
  ketThuc: {
    select: { maKetThuc: true, ngayGioMat: true },
  },
} as const;

type EventWithRelations = NonNullable<
  Awaited<
    ReturnType<
      typeof prisma.suKien.findFirst<{
        include: typeof eventInclude;
      }>
    >
  >
>;

function enrichEvent(
  ev: EventWithRelations,
  year: number,
  refDate: Date,
  reminderWindowDays: number
) {
  if (ev.loaiSuKien !== 'Giỗ' || !ev.ngayAmLich || !ev.thangAmLich) {
    return { ...ev, displaySolarDate: ev.ngayDienRa, nextAnniversary: null };
  }

  const deathDay = ev.ketThuc?.ngayGioMat;
  const first = deathDay
    ? firstAnniversaryAfterDeath(ev.ngayAmLich, ev.thangAmLich, deathDay)
    : null;
  const next = getNextAnniversaryInfo(ev.ngayAmLich, ev.thangAmLich, refDate).solarIso;
  const solarIso = first && first > next ? first : next;
  const daysRemaining = daysUntilSolarDate(solarIso, refDate);
  return {
    ...ev,
    displaySolarDate: solarDateForLunarInYear(ev.ngayAmLich, ev.thangAmLich, year),
    nextAnniversary: {
      solarIso,
      daysRemaining,
      isUrgent: daysRemaining <= reminderWindowDays,
    },
  };
}

/** Sự kiện có diễn ra trong năm đang xem không; lễ giỗ tính từ giỗ đầu trở đi. */
function happensInYear(ev: ReturnType<typeof enrichEvent>, year: number): boolean {
  const day = ev.displaySolarDate;
  const deathDay = ev.loaiSuKien === 'Giỗ' ? ev.ketThuc?.ngayGioMat.slice(0, 10) : undefined;
  return day.startsWith(`${year}-`) && (deathDay === undefined || day > deathDay);
}

export async function listEvents(
  treeId: string,
  query: {
    year?: number;
    loaiSuKien?: string;
    thangAmLich?: number;
    onlyUpcoming?: 'true' | 'false';
    asOf?: string;
  },
  hideLongevity = false
) {
  await ensureTreeExists(treeId);

  const asOf = query.asOf ?? getVietnamTodayIso();
  const refDate = parseIsoToLocalDate(asOf);
  const year = query.year ?? refDate.getFullYear();
  const todayLunar = solarToLunar(refDate.getDate(), refDate.getMonth() + 1, refDate.getFullYear());
  const soNgayNhacGioTruoc = await getReminderWindowDays();

  const rows = await prisma.suKien.findMany({
    where: {
      maCayGiaPha: treeId,
      ...(query.loaiSuKien ? { loaiSuKien: query.loaiSuKien } : {}),
      ...(query.thangAmLich ? { thangAmLich: query.thangAmLich } : {}),
      ...(hideLongevity ? { NOT: { loaiSuKien: 'Mừng thọ' } } : {}),
    },
    include: eventInclude,
  });

  // Nhắc giỗ tính theo ngày giỗ sắp tới, có thể đã sang đầu năm sau nên không xét năm đang xem
  const enriched = rows
    .map((ev) => enrichEvent(ev, year, refDate, soNgayNhacGioTruoc))
    .filter((ev) =>
      query.onlyUpcoming === 'true' ? ev.nextAnniversary?.isUrgent : happensInYear(ev, year)
    );

  enriched.sort((a, b) => {
    const cmp = a.displaySolarDate.localeCompare(b.displaySolarDate);
    if (cmp !== 0) return cmp;
    return a.maSuKien.localeCompare(b.maSuKien);
  });

  return {
    treeId,
    year,
    asOf,
    todayLunar,
    soNgayNhacGioTruoc,
    events: enriched,
    total: enriched.length,
  };
}

export async function getUpcomingEvents(
  treeId: string,
  query: {
    year?: number;
    asOf?: string;
    withinDays?: number;
  },
  hideLongevity = false
) {
  await ensureTreeExists(treeId);

  const asOf = query.asOf ?? getVietnamTodayIso();
  const refDate = parseIsoToLocalDate(asOf);
  const year = query.year ?? refDate.getFullYear();
  const todayLunar = solarToLunar(refDate.getDate(), refDate.getMonth() + 1, refDate.getFullYear());
  const dbReminderDays = await getReminderWindowDays();
  const reminderWindow = query.withinDays ?? dbReminderDays;

  const [events, milestones, livingMembers] = await Promise.all([
    prisma.suKien.findMany({
      where: {
        maCayGiaPha: treeId,
        ...(hideLongevity ? { NOT: { loaiSuKien: 'Mừng thọ' } } : {}),
      },
      include: eventInclude,
    }),
    prisma.mocTuoiMungTho.findMany({
      orderBy: { tuoiMungTho: 'asc' },
    }),
    prisma.thanhVien.findMany({
      where: { maCayGiaPha: treeId, trangThai: 'Còn sống' },
      orderBy: [{ doi: 'asc' }, { ngayGioSinh: 'asc' }],
    }),
  ]);

  const upcomingAnniversaries = events
    .filter((ev) => ev.loaiSuKien === 'Giỗ' && ev.ngayAmLich && ev.thangAmLich)
    .map((ev) => enrichEvent(ev, year, refDate, reminderWindow))
    .filter(
      (ev) =>
        ev.nextAnniversary !== null &&
        ev.nextAnniversary.daysRemaining >= 0 &&
        ev.nextAnniversary.daysRemaining <= reminderWindow
    )
    .sort((a, b) => a.nextAnniversary!.daysRemaining - b.nextAnniversary!.daysRemaining);

  // Mừng thọ và sự kiện vui diễn ra một lần, nên nhắc theo ngày dương đã lên lịch
  const upcomingCelebrations = events
    .filter((ev) => ev.loaiSuKien !== 'Giỗ')
    .map((ev) => ({
      ...enrichEvent(ev, year, refDate, reminderWindow),
      daysRemaining: daysUntilSolarDate(ev.ngayDienRa, refDate),
    }))
    .filter((ev) => ev.daysRemaining >= 0 && ev.daysRemaining <= reminderWindow)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  const existingLongevityMap = new Map<string, string>();
  for (const ev of events) {
    if (ev.loaiSuKien === 'Mừng thọ' && ev.maMocTuoi) {
      const key = `${ev.maNhanVatChinh}_${ev.maMocTuoi}_${ev.ngayDienRa.slice(0, 4)}`;
      existingLongevityMap.set(key, ev.maSuKien);
    }
  }

  const defaultHost = livingMembers[0] ?? null;
  const mung4TetSolar = solarDateForLunarInYear(4, 1, year);

  const longevityCandidates = (hideLongevity ? [] : livingMembers)
    .map((member) => {
      const birthYear = Number(member.ngayGioSinh.slice(0, 4));
      if (!birthYear || Number.isNaN(birthYear)) return null;
      const age = year - birthYear;
      const milestone = milestones.find((mt) => mt.tuoiMungTho === age);
      if (!milestone) return null;

      const key = `${member.maThanhVien}_${milestone.maMocTuoi}_${year}`;
      const existingEventId = existingLongevityMap.get(key) ?? null;
      const childHost =
        livingMembers.find(
          (c) => c.maCha === member.maThanhVien || c.maMe === member.maThanhVien
        ) ?? defaultHost;

      return {
        member: {
          maThanhVien: member.maThanhVien,
          hoTen: member.hoTen,
          doi: member.doi,
          gioiTinh: member.gioiTinh,
          ngayGioSinh: member.ngayGioSinh,
        },
        age,
        milestone,
        hasEvent: existingEventId !== null,
        existingEventId,
        suggestedHost: childHost
          ? {
              maThanhVien: childHost.maThanhVien,
              hoTen: childHost.hoTen,
              doi: childHost.doi,
            }
          : null,
        suggestedSolarDate: mung4TetSolar,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return {
    treeId,
    year,
    asOf,
    todayLunar,
    soNgayNhacGioTruoc: reminderWindow,
    milestones,
    upcomingAnniversaries,
    upcomingCelebrations,
    longevityCandidates,
  };
}

export function scanLongevityEvents(
  treeId: string,
  yearInput?: number,
  todayIso = getVietnamTodayIso()
) {
  return writeLock(() => createMissingLongevityEvents(treeId, yearInput, todayIso));
}

async function createMissingLongevityEvents(
  treeId: string,
  yearInput: number | undefined,
  todayIso: string
) {
  await ensureTreeExists(treeId);
  const refDate = parseIsoToLocalDate(todayIso);
  const year = yearInput ?? refDate.getFullYear();
  const reminderDays = await getReminderWindowDays();

  const [milestones, livingMembers, existingEvents, allEventIds] = await Promise.all([
    prisma.mocTuoiMungTho.findMany({ orderBy: { tuoiMungTho: 'asc' } }),
    prisma.thanhVien.findMany({
      where: { maCayGiaPha: treeId, trangThai: 'Còn sống' },
      orderBy: [{ doi: 'asc' }, { ngayGioSinh: 'asc' }],
    }),
    prisma.suKien.findMany({
      where: { maCayGiaPha: treeId, loaiSuKien: 'Mừng thọ' },
      select: { maNhanVatChinh: true, maMocTuoi: true, ngayDienRa: true },
    }),
    prisma.suKien.findMany({ select: { maSuKien: true } }),
  ]);

  const existingKeys = new Set(
    existingEvents
      .filter((e) => e.maMocTuoi)
      .map((e) => `${e.maNhanVatChinh}_${e.maMocTuoi}_${e.ngayDienRa.slice(0, 4)}`)
  );
  const idsInUse = allEventIds.map((e) => e.maSuKien);
  const defaultHostId = livingMembers[0]?.maThanhVien ?? '';
  const mung4TetSolar = solarDateForLunarInYear(4, 1, year);

  const toCreate: Array<{
    maSuKien: string;
    maCayGiaPha: string;
    maNhanVatChinh: string;
    maNguoiChuTri: string;
    maKetThuc: null;
    maMocTuoi: string;
    tenSuKien: string;
    loaiSuKien: string;
    ngayDienRa: string;
    ngayAmLich: number;
    thangAmLich: number;
    diaDiem: string;
    ghiChu: string;
  }> = [];

  for (const m of livingMembers) {
    const birthYear = Number(m.ngayGioSinh.slice(0, 4));
    if (!birthYear || Number.isNaN(birthYear)) continue;
    const age = year - birthYear;
    const hit = milestones.find((mt) => mt.tuoiMungTho === age);
    if (!hit) continue;

    const key = `${m.maThanhVien}_${hit.maMocTuoi}_${year}`;
    if (existingKeys.has(key)) continue;

    const childHostId =
      livingMembers.find((c) => c.maCha === m.maThanhVien || c.maMe === m.maThanhVien)
        ?.maThanhVien ?? defaultHostId;
    if (!childHostId) continue;

    const maSuKien = nextCode('SK', idsInUse);
    idsInUse.push(maSuKien);
    existingKeys.add(key);

    toCreate.push({
      maSuKien,
      maCayGiaPha: treeId,
      maNhanVatChinh: m.maThanhVien,
      maNguoiChuTri: childHostId,
      maKetThuc: null,
      maMocTuoi: hit.maMocTuoi,
      tenSuKien: `Lễ Mừng ${hit.danhHieuMungTho} (${age} tuổi) – ${m.hoTen}`,
      loaiSuKien: 'Mừng thọ',
      ngayDienRa: mung4TetSolar,
      ngayAmLich: 4,
      thangAmLich: 1,
      diaDiem: 'Từ đường dòng họ',
      ghiChu: `Tự động rà soát đầu xuân năm ${year} theo mốc ${age} tuổi`,
    });
  }

  // Lễ tổ chức mùng 4 Tết: ngày đó đã qua thì không lập lịch cho một buổi lễ trong quá khứ
  const missedCount = mung4TetSolar < todayIso ? toCreate.length : 0;
  const createdRows =
    toCreate.length === 0 || missedCount > 0
      ? []
      : await prisma.$transaction(
          toCreate.map((data) =>
            prisma.suKien.create({
              data,
              include: eventInclude,
            })
          )
        );

  return {
    year,
    celebrationDate: mung4TetSolar,
    missedCount,
    createdCount: createdRows.length,
    createdEvents: createdRows.map((row) => enrichEvent(row, year, refDate, reminderDays)),
  };
}

type EventType = 'Giỗ' | 'Mừng thọ' | 'Sự kiện vui';
type EventMember = { maThanhVien: string; hoTen: string; ngayGioSinh: string; trangThai: string };

async function assertHost(treeId: string, hostId: string) {
  const host = await prisma.thanhVien.findUnique({ where: { maThanhVien: hostId } });
  if (!host || host.maCayGiaPha !== treeId) {
    throw fieldError('maNguoiChuTri', 'Người chủ trì phải thuộc cùng cây gia phả.');
  }
  if (host.trangThai === 'Còn sống') return;
  const living = await prisma.thanhVien.count({
    where: { maCayGiaPha: treeId, trangThai: 'Còn sống' },
  });
  if (living > 0) {
    throw fieldError('maNguoiChuTri', 'Người chủ trì phải là thành viên còn sống.', 'INVALID_HOST');
  }
}

/** QĐ7: quy định riêng của từng loại sự kiện. Trả về mốc tuổi mừng thọ cần gắn, nếu có. */
async function resolveEventRules(params: {
  treeId: string;
  eventId?: string;
  loaiSuKien: EventType;
  member: EventMember;
  ngayDienRa: string;
  maMocTuoi: string | null;
  checkDate: boolean;
}): Promise<string | null> {
  const { loaiSuKien, member, ngayDienRa, maMocTuoi } = params;

  if (loaiSuKien === 'Sự kiện vui') {
    if (params.checkDate && ngayDienRa < getVietnamTodayIso()) {
      throw fieldError(
        'ngayDienRa',
        'Ngày diễn ra sự kiện vui phải từ hôm nay trở đi.',
        'EVENT_DATE_PAST'
      );
    }
    return null;
  }

  if (loaiSuKien === 'Giỗ') {
    if (member.trangThai !== 'Đã mất') {
      throw fieldError(
        'maNhanVatChinh',
        `Không thể lập lễ giỗ cho ${member.hoTen} vì thành viên còn sống.`,
        'MEMBER_ALIVE'
      );
    }
    const existing = await prisma.suKien.findFirst({
      where: {
        loaiSuKien: 'Giỗ',
        maNhanVatChinh: member.maThanhVien,
        ...(params.eventId ? { maSuKien: { not: params.eventId } } : {}),
      },
    });
    if (existing) {
      throw fieldError(
        'maNhanVatChinh',
        `${member.hoTen} đã có lễ giỗ "${existing.tenSuKien}"; mỗi người chỉ có một lễ giỗ.`,
        'EVENT_EXISTS',
        409
      );
    }
    return null;
  }

  if (member.trangThai !== 'Còn sống') {
    throw fieldError(
      'maNhanVatChinh',
      `Không thể lập lễ mừng thọ cho ${member.hoTen} vì thành viên đã mất.`,
      'MEMBER_DECEASED'
    );
  }
  const year = ngayDienRa.slice(0, 4);
  const age = Number(year) - Number(member.ngayGioSinh.slice(0, 4));
  const milestone = await prisma.mocTuoiMungTho.findUnique({ where: { tuoiMungTho: age } });
  if (!milestone || (maMocTuoi && maMocTuoi !== milestone.maMocTuoi)) {
    throw fieldError(
      'ngayDienRa',
      `${member.hoTen} tròn ${age} tuổi trong năm ${year}, không khớp mốc tuổi mừng thọ.`,
      'MILESTONE_MISMATCH',
      400,
      { age }
    );
  }
  const duplicate = await prisma.suKien.findFirst({
    where: {
      maCayGiaPha: params.treeId,
      loaiSuKien: 'Mừng thọ',
      maNhanVatChinh: member.maThanhVien,
      maMocTuoi: milestone.maMocTuoi,
      ngayDienRa: { startsWith: year },
      ...(params.eventId ? { maSuKien: { not: params.eventId } } : {}),
    },
  });
  if (duplicate) {
    throw fieldError(
      'maNhanVatChinh',
      `Đã có lễ mừng thọ ${age} tuổi cho ${member.hoTen} trong năm ${year}.`,
      'EVENT_EXISTS',
      409
    );
  }
  return milestone.maMocTuoi;
}

type EventInput = {
  tenSuKien: string;
  loaiSuKien: 'Giỗ' | 'Mừng thọ' | 'Sự kiện vui';
  maNhanVatChinh: string;
  maNguoiChuTri: string;
  maKetThuc?: string | null;
  maMocTuoi?: string | null;
  ngayDienRa: string;
  ngayAmLich?: number | null;
  thangAmLich?: number | null;
  diaDiem: string;
  ghiChu: string;
};

export function createEvent(treeId: string, input: EventInput) {
  return writeLock(() => insertEvent(treeId, input));
}

async function insertEvent(treeId: string, input: EventInput) {
  await ensureTreeExists(treeId);

  const [mainMember, hostMember] = await Promise.all([
    prisma.thanhVien.findUnique({ where: { maThanhVien: input.maNhanVatChinh } }),
    prisma.thanhVien.findUnique({ where: { maThanhVien: input.maNguoiChuTri } }),
  ]);

  if (
    !mainMember ||
    !hostMember ||
    mainMember.maCayGiaPha !== treeId ||
    hostMember.maCayGiaPha !== treeId
  ) {
    throw new AppError(
      'Nhân vật chính và Người chủ trì phải tồn tại và thuộc cùng cây gia phả.',
      400
    );
  }

  await assertHost(treeId, input.maNguoiChuTri);
  const maMocTuoi = await resolveEventRules({
    treeId,
    loaiSuKien: input.loaiSuKien,
    member: mainMember,
    ngayDienRa: input.ngayDienRa,
    maMocTuoi: input.maMocTuoi ?? null,
    checkDate: true,
  });

  if (input.maKetThuc) {
    const death = await prisma.ketThuc.findUnique({
      where: { maKetThuc: input.maKetThuc },
    });
    if (!death || death.maThanhVien !== input.maNhanVatChinh || input.loaiSuKien !== 'Giỗ') {
      throw new AppError(`Hồ sơ kết thúc "${input.maKetThuc}" không khớp với lễ giỗ này.`, 400);
    }
  }

  const lunar = solarIsoToLunar(input.ngayDienRa);
  const existingIds = (await prisma.suKien.findMany({ select: { maSuKien: true } })).map(
    (s) => s.maSuKien
  );
  const maSuKien = nextCode('SK', existingIds);

  const created = await prisma.suKien.create({
    data: {
      maSuKien,
      maCayGiaPha: treeId,
      maNhanVatChinh: input.maNhanVatChinh,
      maNguoiChuTri: input.maNguoiChuTri,
      maKetThuc: input.maKetThuc ?? null,
      maMocTuoi,
      tenSuKien: input.tenSuKien.trim(),
      loaiSuKien: input.loaiSuKien,
      ngayDienRa: input.ngayDienRa,
      ngayAmLich: input.ngayAmLich ?? lunar?.day ?? null,
      thangAmLich: input.thangAmLich ?? lunar?.month ?? null,
      diaDiem: input.diaDiem.trim(),
      ghiChu: input.ghiChu.trim(),
    },
    include: eventInclude,
  });

  const refDate = parseIsoToLocalDate(getVietnamTodayIso());
  const reminderDays = await getReminderWindowDays();
  return enrichEvent(created, refDate.getFullYear(), refDate, reminderDays);
}

export function updateEvent(treeId: string, eventId: string, input: Partial<EventInput>) {
  return writeLock(() => applyEventUpdate(treeId, eventId, input));
}

async function applyEventUpdate(treeId: string, eventId: string, input: Partial<EventInput>) {
  await ensureTreeExists(treeId);

  const existing = await prisma.suKien.findUnique({ where: { maSuKien: eventId } });
  if (!existing || existing.maCayGiaPha !== treeId) {
    throw new AppError(`Không tìm thấy sự kiện "${eventId}" trong cây gia phả.`, 404);
  }

  const loaiSuKien = (input.loaiSuKien ?? existing.loaiSuKien) as EventType;
  const maNhanVatChinh = input.maNhanVatChinh ?? existing.maNhanVatChinh;
  const ngayDienRa = input.ngayDienRa ?? existing.ngayDienRa;

  const typeChanged = loaiSuKien !== existing.loaiSuKien;
  const mainChanged = maNhanVatChinh !== existing.maNhanVatChinh;
  const dateChanged = ngayDienRa !== existing.ngayDienRa;

  if (existing.maKetThuc && (typeChanged || mainChanged)) {
    throw new AppError(
      'Lễ giỗ gắn với hồ sơ kết thúc, không thể đổi loại sự kiện hoặc nhân vật chính.',
      409,
      { code: 'DEATH_LINKED_EVENT' }
    );
  }

  const mainMember = await prisma.thanhVien.findUnique({ where: { maThanhVien: maNhanVatChinh } });
  if (!mainMember || mainMember.maCayGiaPha !== treeId) {
    throw new AppError('Nhân vật chính phải thuộc cùng cây gia phả.', 400);
  }

  const maNguoiChuTri = input.maNguoiChuTri ?? existing.maNguoiChuTri;
  const movedToFuture = dateChanged && ngayDienRa >= getVietnamTodayIso();
  if (maNguoiChuTri !== existing.maNguoiChuTri || movedToFuture) {
    await assertHost(treeId, maNguoiChuTri);
  }

  let maMocTuoi = existing.maMocTuoi;
  const milestoneChanged = input.maMocTuoi !== undefined && input.maMocTuoi !== existing.maMocTuoi;
  if (typeChanged || mainChanged || dateChanged || milestoneChanged) {
    maMocTuoi = await resolveEventRules({
      treeId,
      eventId,
      loaiSuKien,
      member: mainMember,
      ngayDienRa,
      maMocTuoi: input.maMocTuoi ?? null,
      checkDate: typeChanged || dateChanged,
    });
  }

  const nextLunar: { ngayAmLich?: number | null; thangAmLich?: number | null } = {};
  if (input.ngayAmLich !== undefined) nextLunar.ngayAmLich = input.ngayAmLich;
  if (input.thangAmLich !== undefined) nextLunar.thangAmLich = input.thangAmLich;

  if (
    input.ngayDienRa &&
    input.ngayAmLich === undefined &&
    input.thangAmLich === undefined &&
    !existing.maKetThuc
  ) {
    const converted = solarIsoToLunar(input.ngayDienRa);
    if (converted) {
      nextLunar.ngayAmLich = converted.day;
      nextLunar.thangAmLich = converted.month;
    }
  }

  const updated = await prisma.suKien.update({
    where: { maSuKien: eventId },
    data: {
      ...(input.tenSuKien !== undefined ? { tenSuKien: input.tenSuKien.trim() } : {}),
      ...(input.loaiSuKien !== undefined ? { loaiSuKien: input.loaiSuKien } : {}),
      ...(input.maNhanVatChinh !== undefined ? { maNhanVatChinh: input.maNhanVatChinh } : {}),
      ...(input.maNguoiChuTri !== undefined ? { maNguoiChuTri: input.maNguoiChuTri } : {}),
      maMocTuoi,
      ...(input.ngayDienRa !== undefined ? { ngayDienRa: input.ngayDienRa } : {}),
      ...nextLunar,
      ...(input.diaDiem !== undefined ? { diaDiem: input.diaDiem.trim() } : {}),
      ...(input.ghiChu !== undefined ? { ghiChu: input.ghiChu.trim() } : {}),
    },
    include: eventInclude,
  });

  const refDate = parseIsoToLocalDate(getVietnamTodayIso());
  const reminderDays = await getReminderWindowDays();
  return enrichEvent(updated, refDate.getFullYear(), refDate, reminderDays);
}

export async function deleteEvent(treeId: string, eventId: string) {
  await ensureTreeExists(treeId);

  const existing = await prisma.suKien.findUnique({ where: { maSuKien: eventId } });
  if (!existing || existing.maCayGiaPha !== treeId) {
    throw new AppError(`Không tìm thấy sự kiện "${eventId}" trong cây gia phả.`, 404);
  }

  if (existing.maKetThuc !== null) {
    throw new AppError(
      'Lễ giỗ gắn với hồ sơ kết thúc nên không xóa riêng được. Muốn bỏ lễ giỗ, hãy xóa hồ sơ kết thúc của người đó.',
      409
    );
  }

  await prisma.suKien.delete({ where: { maSuKien: eventId } });
  return { maSuKien: eventId };
}
