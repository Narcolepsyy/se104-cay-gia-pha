import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BellRing, CalendarHeart, Pencil, PlusCircle, Printer, Sparkles } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { LoaiSuKienType } from '../types/models';
import { formatDateVN, todayIso } from '../utils/format';
import {
  checkDate,
  collectErrors,
  requireChoice,
  requireText,
  type FieldErrors,
} from '../utils/validate';
import { DateInput } from '../components/ui/DateInput';
import { Field, HeritageForm, RequiredNote } from '../components/ui/Field';
import { PrintSheet } from '../components/ui/PrintSheet';
import { useEntryState } from '../hooks/useEntryState';
import { daysUntilSolarDate, formatLunarShort } from '../utils/lunar';
import {
  createEventApi,
  deleteEventApi,
  getUpcomingEventsApi,
  listEventsApi,
  scanLongevityEventsApi,
  updateEventApi,
  type ApiEventItem,
  type UpcomingEventsPayload,
} from '../services/eventsApi';
import {
  FeedbackBanner,
  HeritageCard,
  IconButton,
  InlineDeleteConfirm,
  ModalDialog,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';
import { LongevityMedallionIcon, MemorialLotusIcon } from '../components/ui/ArchivalIcons';

const DEFAULT_PLACE = 'Từ đường dòng họ';

/** Ngày của sự kiện trong năm đang xem đã qua hay còn bao lâu; giỗ đã qua thì nêu lần tới. */
function timingOf(ev: ApiEventItem, shownDate: string): string {
  const days = daysUntilSolarDate(shownDate);
  if (days === 0) return 'Diễn ra hôm nay';
  if (days > 0) return `Còn ${days} ngày`;
  if (ev.nextAnniversary) {
    const { solarIso, daysRemaining } = ev.nextAnniversary;
    return `Đã qua. Lần tới ${formatDateVN(solarIso)}, ${daysRemaining === 0 ? 'hôm nay' : `còn ${daysRemaining} ngày`}`;
  }
  return ev.loaiSuKien === 'Mừng thọ' ? 'Đã tổ chức' : 'Đã qua';
}

export const EventsAnniversaryPage: React.FC = () => {
  const {
    activeTree,
    activeTreeId,
    treeEvents,
    treeMembers,
    soNgayNhacGio: fallbackReminderDays,
    canWrite,
    refreshDatabase,
  } = useGenealogy();

  const editable = canWrite('su-kien');
  const currentYear = new Date().getFullYear();
  const [filterYear, setFilterYear] = useEntryState('su-kien-nam', currentYear);
  const [filterType, setFilterType] = useEntryState<'all' | LoaiSuKienType>('su-kien-loai', 'all');
  const [filterMonthAL, setFilterMonthAL] = useEntryState('su-kien-thang', 'all');
  const [onlyUpcoming, setOnlyUpcoming] = useEntryState('su-kien-sap-toi', false);

  const [events, setEvents] = useState<ApiEventItem[]>([]);
  const [upcomingData, setUpcomingData] = useState<UpcomingEventsPayload | null>(null);
  const [reminderDays, setReminderDays] = useState<number>(fallbackReminderDays);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<ApiEventItem | null>(null);
  const [tenSuKien, setTenSuKien] = useState('');
  const [loaiSuKien, setLoaiSuKien] = useState<LoaiSuKienType>('Sự kiện vui');
  const [maNhanVatChinh, setMaNhanVatChinh] = useState('');
  const [maNguoiChuTri, setMaNguoiChuTri] = useState('');
  const [ngayDienRa, setNgayDienRa] = useState(todayIso());
  const [diaDiem, setDiaDiem] = useState(DEFAULT_PLACE);
  const [ghiChu, setGhiChu] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );

  // Danh sách năm gồm cả những năm đã có sự kiện, để không sự kiện nào bị khuất
  const yearOptions = useMemo(() => {
    const years = new Set([
      currentYear - 1,
      currentYear,
      currentYear + 1,
      currentYear + 2,
      filterYear,
    ]);
    for (const ev of treeEvents) {
      if (ev.loaiSuKien !== 'Giỗ') years.add(Number(ev.ngayDienRa.slice(0, 4)));
    }
    return [...years].sort((a, b) => a - b);
  }, [treeEvents, currentYear, filterYear]);

  /** Ngày hiện trên bảng: chỉ xem giỗ sắp tới thì là lần giỗ tới, còn lại là ngày trong năm đang xem. */
  const shownDateOf = (ev: ApiEventItem) =>
    (onlyUpcoming && ev.nextAnniversary?.solarIso) || ev.displaySolarDate;

  const fetchEventsData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      const [listRes, upRes] = await Promise.all([
        listEventsApi(
          activeTreeId,
          {
            year: filterYear,
            loaiSuKien: filterType,
            thangAmLich: filterMonthAL,
            onlyUpcoming,
          },
          signal
        ),
        getUpcomingEventsApi(activeTreeId, { year: filterYear }, signal),
      ]);

      if (listRes.aborted || upRes.aborted) return;

      if (!listRes.ok) {
        setLoadError(listRes.message);
        setLoading(false);
        return;
      }
      setEvents(listRes.data?.events ?? []);
      setReminderDays(listRes.data?.soNgayNhacGioTruoc ?? fallbackReminderDays);
      if (upRes.ok && upRes.data) {
        setUpcomingData(upRes.data);
        setReminderDays(upRes.data.soNgayNhacGioTruoc);
      }
      setLoading(false);
    },
    [activeTreeId, filterYear, filterType, filterMonthAL, onlyUpcoming, fallbackReminderDays]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchEventsData(controller.signal);
    return () => controller.abort();
  }, [fetchEventsData]);

  const handleScanLongevity = async () => {
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await scanLongevityEventsApi(activeTreeId, filterYear);
      setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
      if (res.ok) {
        await fetchEventsData();
        void refreshDatabase();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openForm = (event: ApiEventItem | null) => {
    setEditingEvent(event);
    setTenSuKien(event?.tenSuKien ?? '');
    setLoaiSuKien(event?.loaiSuKien ?? 'Sự kiện vui');
    setMaNhanVatChinh(event?.maNhanVatChinh ?? '');
    setMaNguoiChuTri(event?.maNguoiChuTri ?? '');
    setNgayDienRa(event?.ngayDienRa ?? todayIso());
    setDiaDiem(event?.diaDiem ?? DEFAULT_PLACE);
    setGhiChu(event?.ghiChu ?? '');
    setErrors({});
    setFormError(null);
    setFeedback(null);
    setFormOpen(true);
  };

  const closeForm = useCallback(() => setFormOpen(false), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const dateChanged = ngayDienRa !== editingEvent?.ngayDienRa;
    const problems = collectErrors({
      tenSuKien: requireText(tenSuKien, 'tên sự kiện'),
      maNhanVatChinh: requireChoice(maNhanVatChinh, 'nhân vật chính'),
      maNguoiChuTri: requireChoice(maNguoiChuTri, 'người chủ trì'),
      ngayDienRa:
        checkDate(ngayDienRa, 'ngày diễn ra') ??
        (loaiSuKien === 'Sự kiện vui' && dateChanged && ngayDienRa < todayIso()
          ? 'Ngày diễn ra sự kiện vui phải từ hôm nay trở đi.'
          : undefined),
    });
    setErrors(problems);
    setFormError(null);
    if (Object.keys(problems).length > 0) return;

    setSubmitting(true);
    try {
      const details = { maNguoiChuTri, diaDiem, ghiChu };
      const identity = { tenSuKien, loaiSuKien, maNhanVatChinh, ngayDienRa };
      const res = editingEvent
        ? await updateEventApi(
            activeTreeId,
            editingEvent.maSuKien,
            fromDeathRecord ? details : { ...identity, ...details }
          )
        : await createEventApi(activeTreeId, { ...identity, ...details });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.message);
        return;
      }
      setFormOpen(false);
      setFeedback({ type: 'success', message: res.message });
      // Sự kiện của năm khác thì chuyển sang năm đó để thấy ngay dòng vừa lưu
      const savedYear = Number(ngayDienRa.slice(0, 4));
      if (loaiSuKien === 'Giỗ' || savedYear === filterYear) await fetchEventsData();
      else setFilterYear(savedYear);
      void refreshDatabase();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEvent = async (ev: ApiEventItem) => {
    setFeedback(null);
    const res = await deleteEventApi(activeTreeId, ev.maSuKien);
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) {
      await fetchEventsData();
      void refreshDatabase();
    }
  };

  const upcoming = [
    ...(upcomingData?.upcomingAnniversaries ?? []).map((ev) => ({
      ev,
      solarIso: ev.nextAnniversary?.solarIso ?? ev.displaySolarDate,
      days: ev.nextAnniversary?.daysRemaining ?? 0,
    })),
    ...(upcomingData?.upcomingCelebrations ?? []).map((ev) => ({
      ev,
      solarIso: ev.ngayDienRa,
      days: ev.daysRemaining,
    })),
  ].sort((a, b) => a.days - b.days);
  const upcomingCount = upcoming.length;
  // QĐ7: giỗ cho người đã mất; mừng thọ và sự kiện vui cho người còn sống
  const mainOptions =
    loaiSuKien === 'Giỗ'
      ? treeMembers.filter((m) => m.trangThai === 'Đã mất')
      : loaiSuKien === 'Mừng thọ'
        ? treeMembers.filter(
            (m) => m.trangThai === 'Còn sống' || m.maThanhVien === editingEvent?.maNhanVatChinh
          )
        : treeMembers;
  // Sự kiện cũ có thể do người nay đã mất chủ trì: vẫn hiện tên đó khi mở ra sửa
  const hostOptions = treeMembers.filter(
    (m) => m.trangThai === 'Còn sống' || m.maThanhVien === editingEvent?.maNguoiChuTri
  );
  /** Lễ giỗ tạo từ hồ sơ kết thúc: ngày và người được giỗ theo hồ sơ đó, chỉ đổi phần tổ chức. */
  const fromDeathRecord = Boolean(editingEvent?.maKetThuc);
  const longevityCandidates = upcomingData?.longevityCandidates ?? [];

  return (
    <div>
      <PrintSheet>
        <h1 className="print-title">LỊCH GIỖ &amp; SỰ KIỆN DÒNG HỌ</h1>
        <p className="print-subtitle">{activeTree?.tenCayGiaPha}</p>
        <p className="print-criteria">
          Năm: {filterYear}
          {filterType !== 'all' && `. Loại sự kiện: ${filterType}`}
          {filterMonthAL !== 'all' && `. Tháng ${filterMonthAL} Âm lịch`}
          {onlyUpcoming && `. Chỉ gồm lễ giỗ trong ${reminderDays} ngày tới`}
        </p>
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '8%' }}>STT</th>
              <th>Loại Sự Kiện</th>
              <th style={{ width: '21%' }}>Nhân Vật Chính</th>
              <th style={{ width: '21%' }}>Người Chủ Trì</th>
              <th style={{ width: '19%' }}>Ngày Diễn Ra (DL/ÂL)</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev, index) => (
              <tr key={ev.maSuKien}>
                <td style={{ textAlign: 'center' }}>{index + 1}</td>
                <td>
                  {ev.loaiSuKien}: {ev.tenSuKien}
                </td>
                <td>{ev.nhanVatChinh?.hoTen}</td>
                <td>{ev.nguoiChuTri?.hoTen}</td>
                <td>
                  {formatDateVN(shownDateOf(ev))} ({formatLunarShort(ev.ngayAmLich, ev.thangAmLich)}
                  )
                </td>
              </tr>
            ))}
            {events.length === 0 && (
              <tr>
                <td colSpan={5}>Không có sự kiện nào khớp điều kiện lọc.</td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="print-footer">
          Tổng số: {events.length} sự kiện. Ngày in: {formatDateVN(todayIso())}.
        </p>
      </PrintSheet>
      <PageHeader
        badge="Văn hóa & Truyền thống"
        title="Lịch Giỗ Âm Lịch & Sự Kiện Mừng Thọ"
        subtitle="Quản lý lễ giỗ, mừng thọ và sự kiện vui của dòng họ; tự nhắc trước ngày cúng."
        actions={
          <>
            {editable && (
              <>
                <SecondaryButton
                  disabled={submitting}
                  icon={<Sparkles className="h-4 w-4 text-[#E5C682]" />}
                  onClick={() => void handleScanLongevity()}
                >
                  Rà soát Mừng thọ {filterYear}
                </SecondaryButton>
                <PrimaryButton
                  icon={<PlusCircle className="h-4 w-4" />}
                  onClick={() => openForm(null)}
                >
                  Thêm sự kiện dòng họ
                </PrimaryButton>
              </>
            )}
            <SecondaryButton icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              In Lịch Sự Kiện
            </SecondaryButton>
          </>
        }
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {loadError && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-[2px] border border-[#E05259]/50 bg-[#361215] px-4 py-3 text-xs text-[#FFD8DA]">
          <span>{loadError}</span>
          <SecondaryButton
            type="button"
            onClick={() => void fetchEventsData()}
            className="py-1 px-3 text-xs"
          >
            Thử lại
          </SecondaryButton>
        </div>
      )}

      {/* Live Upcoming Reminder & Longevity Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <HeritageCard
          title="Sự Kiện Sắp Tới"
          subtitle={`Nhắc trước ${reminderDays} ngày`}
          badge={`${upcomingCount} sự kiện`}
        >
          {upcomingCount === 0 ? (
            <p className="text-xs text-[#A89B87]">
              Không có lễ giỗ, mừng thọ hay sự kiện vui nào trong {reminderDays} ngày tới.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {upcoming.map(({ ev, solarIso, days }) => (
                <li
                  key={ev.maSuKien}
                  className="flex items-center justify-between gap-2 rounded-[2px] border border-[#D69838]/35 bg-[#2B1F0F]/50 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold [overflow-wrap:anywhere] text-[#FAF4E6]">
                      {ev.tenSuKien}
                    </div>
                    <div className="text-[#C8BCA8]">
                      {formatLunarShort(ev.ngayAmLich, ev.thangAmLich)} · DL:{' '}
                      {formatDateVN(solarIso)}
                    </div>
                  </div>
                  <StatusBadge variant="amber">
                    {days === 0 ? 'Hôm nay' : `Còn ${days} ngày`}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </HeritageCard>

        <HeritageCard
          title={`Đạt Mốc Mừng Thọ Năm ${filterYear}`}
          subtitle="So tuổi các cụ còn sống với danh mục mốc mừng thọ"
          badge={`${longevityCandidates.length} cụ`}
        >
          {longevityCandidates.length === 0 ? (
            <p className="text-xs text-[#A89B87]">
              Chưa có thành viên còn sống chạm mốc mừng thọ trong năm {filterYear}.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {longevityCandidates.map((c) => (
                <li
                  key={`${c.member.maThanhVien}-${c.milestone.maMocTuoi}`}
                  className="flex items-center justify-between gap-2 rounded-[2px] border border-[#C9A45C]/25 bg-[#1B1713]/70 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold [overflow-wrap:anywhere] text-[#FAF4E6]">
                      {c.member.hoTen} ({c.age} tuổi)
                    </div>
                    <div className="text-[#C8BCA8]">{c.milestone.danhHieuMungTho}</div>
                  </div>
                  <StatusBadge
                    variant={
                      c.hasEvent ? 'living' : c.suggestedSolarDate < todayIso() ? 'neutral' : 'gold'
                    }
                  >
                    {c.hasEvent
                      ? 'Đã lập lịch'
                      : c.suggestedSolarDate < todayIso()
                        ? 'Đã qua mùng 4 Tết'
                        : 'Chưa tạo lễ'}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </HeritageCard>
      </div>

      {/* Filter Bar */}
      <HeritageCard className="mb-6">
        <div className="flex flex-wrap items-end gap-4">
          <Field className="w-32" label="Năm xem lịch">
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(Number(e.target.value))}
              className="heritage-input"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          </Field>

          <Field className="w-48" label="Loại sự kiện">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'all' | LoaiSuKienType)}
              className="heritage-input"
            >
              <option value="all">Tất cả 3 nhóm</option>
              <option value="Giỗ">Giỗ (Âm lịch)</option>
              <option value="Mừng thọ">Mừng thọ</option>
              <option value="Sự kiện vui">Sự kiện vui</option>
            </select>
          </Field>

          <Field className="w-44" label="Tháng Âm lịch">
            <select
              value={filterMonthAL}
              onChange={(e) => setFilterMonthAL(e.target.value)}
              className="heritage-input"
            >
              <option value="all">Tất cả 12 tháng</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  Tháng {m} ÂL
                </option>
              ))}
            </select>
          </Field>

          <label className="flex cursor-pointer items-center gap-2 rounded-[2px] border border-[#D69838]/45 bg-[#2B1F0F] px-3.5 py-2.5 text-xs font-semibold text-[#F3C56B]">
            <input
              type="checkbox"
              checked={onlyUpcoming}
              onChange={(e) => setOnlyUpcoming(e.target.checked)}
              className="h-4 w-4 accent-[#B3232A]"
            />
            <BellRing className="h-3.5 w-3.5" />
            <span>Chỉ hiện giỗ nhắc trước {reminderDays} ngày</span>
          </label>
        </div>
      </HeritageCard>

      {/* Events Table */}
      <HeritageCard
        title={`Lịch Giỗ Âm Lịch & Sự Kiện Dòng Họ (Năm ${filterYear})`}
        badge={`${events.length} sự kiện`}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3 text-center w-12">STT</th>
                <th className="px-4 py-3">Sự kiện</th>
                <th className="px-4 py-3">Nhân vật chính</th>
                <th className="px-4 py-3">Người chủ trì</th>
                <th className="px-4 py-3">Ngày diễn ra</th>
                <th className="px-4 py-3">Địa điểm và nhắc lịch</th>
                {editable && <th className="px-4 py-3 text-right w-36">Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={editable ? 7 : 6}
                    className="px-4 py-10 text-center text-sm text-[#A89B87]"
                  >
                    Đang tải lịch giỗ và sự kiện dòng họ...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td
                    colSpan={editable ? 7 : 6}
                    className="px-4 py-10 text-center text-sm text-[#918473]"
                  >
                    Không có sự kiện nào khớp điều kiện lọc.
                  </td>
                </tr>
              ) : (
                events.map((ev, idx) => {
                  const mainPerson = ev.nhanVatChinh ?? memberById.get(ev.maNhanVatChinh);
                  const hostPerson = ev.nguoiChuTri ?? memberById.get(ev.maNguoiChuTri);
                  const milestone = ev.mocTuoi;
                  const shownDate = shownDateOf(ev);
                  const days = daysUntilSolarDate(shownDate);
                  const isUrgent = days >= 0 && days <= reminderDays;

                  return (
                    <tr key={ev.maSuKien} className={isUrgent ? 'bg-[#2B2010]/65' : ''}>
                      <td className="px-4 py-3 text-center text-[#9E907C]">{idx + 1}</td>
                      <td className="cell-text px-4 py-3">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 whitespace-nowrap">
                          <StatusBadge
                            variant={
                              ev.loaiSuKien === 'Giỗ'
                                ? 'crimson'
                                : ev.loaiSuKien === 'Mừng thọ'
                                  ? 'gold'
                                  : 'living'
                            }
                          >
                            {ev.loaiSuKien === 'Giỗ' && <MemorialLotusIcon size={12} />}
                            {ev.loaiSuKien === 'Mừng thọ' && <LongevityMedallionIcon size={12} />}
                            <span>{ev.loaiSuKien}</span>
                          </StatusBadge>
                          {milestone && (
                            <span className="text-2xs font-bold text-[#EBD197]">
                              {milestone.tuoiMungTho} tuổi
                            </span>
                          )}
                        </div>
                        <div className="mt-1 font-semibold text-[#FAF4E6]">{ev.tenSuKien}</div>
                      </td>
                      <td className="cell-text px-4 py-3">
                        <div className="font-semibold text-[#FAF4E6]">
                          {mainPerson?.hoTen ?? '—'}
                        </div>
                        <div className="text-xs text-[#9E907C]">Đời {mainPerson?.doi ?? '?'}</div>
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8] font-medium">
                        {hostPerson?.hoTen ?? 'Chưa phân công'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#F2969B]">
                          {formatLunarShort(ev.ngayAmLich, ev.thangAmLich)}
                        </div>
                        <div className="whitespace-nowrap text-xs text-[#A89B87]">DL: {formatDateVN(shownDate)}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#C8BCA8]">
                        <div>{ev.diaDiem || '—'}</div>
                        <div className="mt-1">
                          <StatusBadge variant={isUrgent ? 'amber' : 'neutral'}>
                            {timingOf(ev, shownDate)}
                          </StatusBadge>
                        </div>
                      </td>
                      {editable && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <IconButton
                              type="button"
                              variant="neutral"
                              title={`Sửa sự kiện ${ev.tenSuKien}`}
                              aria-label={`Sửa sự kiện ${ev.tenSuKien}`}
                              onClick={() => openForm(ev)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </IconButton>
                            {!ev.maKetThuc && (
                              <InlineDeleteConfirm
                                title={`Xóa sự kiện ${ev.tenSuKien}`}
                                onConfirm={() => void handleDeleteEvent(ev)}
                              />
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </HeritageCard>

      <ModalDialog
        open={editable && formOpen}
        onClose={closeForm}
        title={editingEvent ? 'Sửa Sự Kiện' : 'Thêm Sự Kiện Dòng Họ'}
        subtitle={
          fromDeathRecord
            ? 'Lễ giỗ này theo hồ sơ kết thúc; muốn đổi ngày hãy sửa hồ sơ kết thúc.'
            : 'Nhân vật chính là người được giỗ hoặc mừng thọ; người chủ trì là người đứng ra tổ chức.'
        }
        maxWidthClass="max-w-2xl"
      >
        {formError && (
          <FeedbackBanner type="error" message={formError} onClose={() => setFormError(null)} />
        )}
        <HeritageForm errors={errors} onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
            <Field className="sm:col-span-2" label="Tên sự kiện" required error={errors.tenSuKien}>
              <input
                type="text"
                autoFocus
                disabled={fromDeathRecord}
                maxLength={200}
                value={tenSuKien}
                onChange={(e) => setTenSuKien(e.target.value)}
                placeholder="Ví dụ: Lễ họp mặt đầu xuân"
                className="heritage-input"
              />
            </Field>
            <Field label="Loại sự kiện" required error={errors.loaiSuKien}>
              <select
                disabled={fromDeathRecord}
                value={loaiSuKien}
                onChange={(e) => {
                  setLoaiSuKien(e.target.value as LoaiSuKienType);
                  setMaNhanVatChinh('');
                }}
                className="heritage-input"
              >
                <option value="Sự kiện vui">Sự kiện vui</option>
                <option value="Mừng thọ">Mừng thọ</option>
                <option value="Giỗ">Giỗ</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            <Field label="Nhân vật chính" required error={errors.maNhanVatChinh}>
              <select
                disabled={fromDeathRecord}
                value={maNhanVatChinh}
                onChange={(e) => setMaNhanVatChinh(e.target.value)}
                className="heritage-input"
              >
                <option value="">— Chọn thành viên —</option>
                {mainOptions.map((m) => (
                  <option key={m.maThanhVien} value={m.maThanhVien}>
                    {m.hoTen} (Đời {m.doi})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Người chủ trì" required error={errors.maNguoiChuTri}>
              <select
                value={maNguoiChuTri}
                onChange={(e) => setMaNguoiChuTri(e.target.value)}
                className="heritage-input"
              >
                <option value="">— Chọn thành viên —</option>
                {hostOptions.map((m) => (
                  <option key={m.maThanhVien} value={m.maThanhVien}>
                    {m.hoTen} (Đời {m.doi})
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            <Field label="Ngày diễn ra (Dương lịch)" required error={errors.ngayDienRa}>
              <DateInput disabled={fromDeathRecord} value={ngayDienRa} onChange={setNgayDienRa} />
            </Field>
            <Field label="Địa điểm tổ chức" error={errors.diaDiem}>
              <input
                type="text"
                maxLength={250}
                value={diaDiem}
                onChange={(e) => setDiaDiem(e.target.value)}
                className="heritage-input"
              />
            </Field>
          </div>

          <Field label="Ghi chú" error={errors.ghiChu}>
            <input
              type="text"
              maxLength={500}
              value={ghiChu}
              onChange={(e) => setGhiChu(e.target.value)}
              placeholder="Phân công chuẩn bị, thành phần tham dự"
              className="heritage-input"
            />
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#C9A45C]/20 pt-4">
            <RequiredNote />
            <div className="flex gap-2">
              <SecondaryButton type="button" onClick={closeForm}>
                Hủy
              </SecondaryButton>
              <PrimaryButton
                type="submit"
                saving={submitting}
                icon={<CalendarHeart className="h-4 w-4" />}
              >
                {editingEvent ? 'Lưu thay đổi' : 'Lưu sự kiện'}
              </PrimaryButton>
            </div>
          </div>
        </HeritageForm>
      </ModalDialog>
    </div>
  );
};
