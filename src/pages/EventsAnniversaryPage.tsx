import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CalendarHeart,
  Pencil,
  PlusCircle,
  Printer,
  Sparkles,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { LoaiSuKienType, SuKien } from '../types/models';
import { formatDateVN, todayIso } from '../utils/format';
import { formatLunarShort, getNextAnniversaryInfo, solarDateForLunarInYear } from '../utils/lunar';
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

export const EventsAnniversaryPage: React.FC = () => {
  const {
    db,
    activeTreeId,
    treeMembers,
    treeEvents,
    soNgayNhacGio,
    isAdmin,
    addEvent,
    updateEventHost,
    deleteEvent,
    scanLongevityEvents,
  } = useGenealogy();

  const currentYear = new Date().getFullYear();
  const [filterYear, setFilterYear] = useState(currentYear);
  const [filterType, setFilterType] = useState<'all' | LoaiSuKienType>('all');
  const [filterMonthAL, setFilterMonthAL] = useState('all');
  const [onlyUpcoming, setOnlyUpcoming] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [tenSuKien, setTenSuKien] = useState('');
  const [loaiSuKien, setLoaiSuKien] = useState<LoaiSuKienType>('Sự kiện vui');
  const [maNhanVatChinh, setMaNhanVatChinh] = useState(treeMembers[0]?.maThanhVien ?? '');
  const [maNguoiChuTri, setMaNguoiChuTri] = useState(treeMembers[0]?.maThanhVien ?? '');
  const [ngayDienRa, setNgayDienRa] = useState(todayIso());
  const [diaDiem, setDiaDiem] = useState('Từ đường dòng họ');
  const [ghiChu, setGhiChu] = useState('');

  const [editingEvent, setEditingEvent] = useState<SuKien | null>(null);
  const [editHostId, setEditHostId] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editNote, setEditNote] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );
  const livingMembers = useMemo(
    () => treeMembers.filter((m) => m.trangThai === 'Còn sống'),
    [treeMembers]
  );

  const enrichedEvents = useMemo(() => {
    return treeEvents
      .map((ev) => {
        const displaySolar =
          ev.loaiSuKien === 'Giỗ' && ev.ngayAmLich && ev.thangAmLich
            ? solarDateForLunarInYear(ev.ngayAmLich, ev.thangAmLich, filterYear)
            : ev.ngayDienRa;
        const nextInfo =
          ev.loaiSuKien === 'Giỗ' && ev.ngayAmLich && ev.thangAmLich
            ? getNextAnniversaryInfo(ev.ngayAmLich, ev.thangAmLich)
            : null;
        return { ev, displaySolar, nextInfo };
      })
      .filter(({ ev, nextInfo }) => {
        if (filterType !== 'all' && ev.loaiSuKien !== filterType) return false;
        if (filterMonthAL !== 'all' && ev.thangAmLich !== Number(filterMonthAL)) return false;
        if (onlyUpcoming) {
          if (!nextInfo || nextInfo.daysRemaining > soNgayNhacGio) return false;
        }
        return true;
      })
      .sort((a, b) => a.displaySolar.localeCompare(b.displaySolar));
  }, [treeEvents, filterYear, filterType, filterMonthAL, onlyUpcoming, soNgayNhacGio]);

  const handleScanLongevity = () => {
    const res = scanLongevityEvents(filterYear);
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addEvent({
      maCayGiaPha: activeTreeId,
      maNhanVatChinh: maNhanVatChinh || treeMembers[0]?.maThanhVien || '',
      maNguoiChuTri: maNguoiChuTri || livingMembers[0]?.maThanhVien || '',
      maKetThuc: null,
      maMocTuoi: null,
      tenSuKien,
      loaiSuKien,
      ngayDienRa,
      ngayAmLich: null,
      thangAmLich: null,
      diaDiem,
      ghiChu,
    });
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) {
      setTenSuKien('');
      setGhiChu('');
      setShowAddModal(false);
    }
  };

  const handleSaveHostEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    const res = updateEventHost(editingEvent.maSuKien, editHostId, editLocation, editNote);
    setFeedback({ type: 'success', message: res.message });
    setEditingEvent(null);
  };

  return (
    <div>
      <PageHeader
        badge="Văn hóa & Truyền thống"
        title="Lịch Giỗ Âm Lịch & Sự Kiện Mừng Thọ"
        subtitle="Quản lý tập trung các lễ Giỗ, Mừng thọ và Sự kiện dòng họ; tách bạch Nhân vật chính và Người chủ trì, nhắc lịch tự động trước ngày cúng."
        actions={
          <>
            {isAdmin && (
              <>
                <SecondaryButton
                  icon={<Sparkles className="h-4 w-4 text-[#E5C682]" />}
                  onClick={handleScanLongevity}
                >
                  Rà soát Mừng thọ {filterYear}
                </SecondaryButton>
                <PrimaryButton
                  icon={<PlusCircle className="h-4 w-4" />}
                  onClick={() => setShowAddModal(true)}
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

      {/* Filter Bar */}
      <HeritageCard className="no-print mb-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-32">
            <label className="heritage-label">Năm xem lịch</label>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(Number(e.target.value))}
              className="heritage-input"
            >
              {[currentYear - 1, currentYear, currentYear + 1, currentYear + 2].map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          </div>

          <div className="w-48">
            <label className="heritage-label">Loại sự kiện</label>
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
          </div>

          <div className="w-44">
            <label className="heritage-label">Tháng Âm lịch</label>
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
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-[2px] border border-[#D69838]/45 bg-[#2B1F0F] px-3.5 py-2.5 text-xs font-semibold text-[#F3C56B]">
            <input
              type="checkbox"
              checked={onlyUpcoming}
              onChange={(e) => setOnlyUpcoming(e.target.checked)}
              className="h-4 w-4 accent-[#B3232A]"
            />
            <BellRing className="h-3.5 w-3.5" />
            <span>Chỉ hiện giỗ nhắc trước {soNgayNhacGio} ngày</span>
          </label>
        </div>
      </HeritageCard>

      {/* Events Table */}
      <HeritageCard
        className="print-container"
        title={`Lịch Giỗ Âm Lịch & Sự Kiện Dòng Họ (Năm ${filterYear})`}
        badge={`${enrichedEvents.length} sự kiện`}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3 text-center w-12">STT</th>
                <th className="px-4 py-3">Loại &amp; Tên Sự Kiện</th>
                <th className="px-4 py-3">Nhân Vật Chính</th>
                <th className="px-4 py-3">Người Chủ Trì / Đăng Ký</th>
                <th className="px-4 py-3">Ngày Diễn Ra (DL / ÂL)</th>
                <th className="px-4 py-3">Địa điểm &amp; Nhắc lịch</th>
                {isAdmin && <th className="no-print px-4 py-3 text-right w-36">Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {enrichedEvents.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-4 py-10 text-center text-sm text-[#918473]">
                    Không có sự kiện nào khớp điều kiện lọc.
                  </td>
                </tr>
              ) : (
                enrichedEvents.map(({ ev, displaySolar, nextInfo }, idx) => {
                  const mainPerson = memberById.get(ev.maNhanVatChinh);
                  const hostPerson = memberById.get(ev.maNguoiChuTri);
                  const milestone = ev.maMocTuoi
                    ? db.mocTuoiMungTho.find((m) => m.maMocTuoi === ev.maMocTuoi)
                    : null;
                  const isUrgent = nextInfo && nextInfo.daysRemaining <= soNgayNhacGio;

                  return (
                    <tr key={ev.maSuKien} className={isUrgent ? 'bg-[#2B2010]/65' : ''}>
                      <td className="px-4 py-3 text-center text-[#9E907C]">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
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
                            <span className="text-[11px] font-bold text-[#EBD197]">
                              {milestone.tuoiMungTho} tuổi
                            </span>
                          )}
                        </div>
                        <div className="mt-1 font-semibold text-[#FAF4E6]">{ev.tenSuKien}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#FAF4E6]">{mainPerson?.hoTen ?? '—'}</div>
                        <div className="text-xs text-[#9E907C]">Đời {mainPerson?.doi ?? '?'}</div>
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8] font-medium">
                        {hostPerson?.hoTen ?? 'Chưa phân công'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#F2969B]">
                          {formatLunarShort(ev.ngayAmLich, ev.thangAmLich)}
                        </div>
                        <div className="text-xs text-[#A89B87]">DL: {formatDateVN(displaySolar)}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#C8BCA8]">
                        <div>{ev.diaDiem || '—'}</div>
                        {nextInfo && (
                          <div className="mt-1">
                            <StatusBadge variant={isUrgent ? 'amber' : 'neutral'}>
                              {nextInfo.daysRemaining === 0
                                ? 'Diễn ra hôm nay!'
                                : isUrgent
                                  ? `Còn ${nextInfo.daysRemaining} ngày (Nhắc giỗ!)`
                                  : `Còn ${nextInfo.daysRemaining} ngày`}
                            </StatusBadge>
                          </div>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="no-print px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <IconButton
                              type="button"
                              variant="neutral"
                              title="Phân công người chủ trì & địa điểm"
                              aria-label={`Chỉnh sửa sự kiện ${ev.tenSuKien}`}
                              onClick={() => {
                                setEditingEvent(ev);
                                setEditHostId(ev.maNguoiChuTri);
                                setEditLocation(ev.diaDiem);
                                setEditNote(ev.ghiChu);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </IconButton>
                            {!ev.maKetThuc && (
                              <InlineDeleteConfirm
                                title={`Xóa sự kiện ${ev.tenSuKien}`}
                                onConfirm={() => {
                                  const r = deleteEvent(ev.maSuKien);
                                  setFeedback({ type: r.ok ? 'success' : 'error', message: r.message });
                                }}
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

      {/* Add Event Modal */}
      <ModalDialog
        open={isAdmin && showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Đăng Ký Sự Kiện Dòng Họ Mới"
        subtitle="Tách bạch Nhân vật chính và Người chủ trì tổ chức sự kiện."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleAddEvent} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="heritage-label">Tên sự kiện *</label>
              <input
                type="text"
                required
                autoFocus
                value={tenSuKien}
                onChange={(e) => setTenSuKien(e.target.value)}
                placeholder="Ví dụ: Lễ họp mặt đầu xuân & Trao thưởng khuyến học"
                className="heritage-input"
              />
            </div>
            <div>
              <label className="heritage-label">Loại sự kiện *</label>
              <select
                value={loaiSuKien}
                onChange={(e) => setLoaiSuKien(e.target.value as LoaiSuKienType)}
                className="heritage-input"
              >
                <option value="Sự kiện vui">Sự kiện vui (Họp họ / Kỷ niệm)</option>
                <option value="Mừng thọ">Mừng thọ</option>
                <option value="Giỗ">Giỗ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="heritage-label">Nhân vật chính *</label>
              <select
                value={maNhanVatChinh}
                onChange={(e) => setMaNhanVatChinh(e.target.value)}
                className="heritage-input"
              >
                {treeMembers.map((m) => (
                  <option key={m.maThanhVien} value={m.maThanhVien}>
                    {m.hoTen} (Đời {m.doi})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="heritage-label">Người chủ trì / Đăng ký *</label>
              <select
                value={maNguoiChuTri}
                onChange={(e) => setMaNguoiChuTri(e.target.value)}
                className="heritage-input"
              >
                {livingMembers.map((m) => (
                  <option key={m.maThanhVien} value={m.maThanhVien}>
                    {m.hoTen} (Đời {m.doi})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="heritage-label">Ngày diễn ra (Dương lịch) *</label>
              <input
                type="date"
                required
                value={ngayDienRa}
                onChange={(e) => setNgayDienRa(e.target.value)}
                className="heritage-input"
              />
            </div>
            <div>
              <label className="heritage-label">Địa điểm tổ chức</label>
              <input
                type="text"
                value={diaDiem}
                onChange={(e) => setDiaDiem(e.target.value)}
                className="heritage-input"
              />
            </div>
          </div>

          <div>
            <label className="heritage-label">Ghi chú công tác tổ chức</label>
            <input
              type="text"
              value={ghiChu}
              onChange={(e) => setGhiChu(e.target.value)}
              placeholder="Phân công chuẩn bị, thành phần tham dự..."
              className="heritage-input"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#C9A45C]/20 pt-4">
            <SecondaryButton type="button" onClick={() => setShowAddModal(false)}>
              Hủy
            </SecondaryButton>
            <PrimaryButton type="submit" icon={<CalendarHeart className="h-4 w-4" />}>
              Lưu sự kiện
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>

      {/* Edit Host Modal */}
      <ModalDialog
        open={Boolean(editingEvent)}
        onClose={() => setEditingEvent(null)}
        title="Phân Công Tổ Chức Sự Kiện"
        subtitle={editingEvent?.tenSuKien}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveHostEdit} className="space-y-4">
          <div>
            <label className="heritage-label">Người chủ trì / Đăng ký tổ chức</label>
            <select
              value={editHostId}
              onChange={(e) => setEditHostId(e.target.value)}
              className="heritage-input"
            >
              {livingMembers.map((m) => (
                <option key={m.maThanhVien} value={m.maThanhVien}>
                  {m.hoTen} (Đời {m.doi})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="heritage-label">Địa điểm cúng / tổ chức</label>
            <input
              type="text"
              value={editLocation}
              onChange={(e) => setEditLocation(e.target.value)}
              className="heritage-input"
            />
          </div>
          <div>
            <label className="heritage-label">Ghi chú</label>
            <input
              type="text"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              className="heritage-input"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#C9A45C]/20 pt-4">
            <SecondaryButton type="button" onClick={() => setEditingEvent(null)}>
              Hủy
            </SecondaryButton>
            <PrimaryButton type="submit">Lưu phân công</PrimaryButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
