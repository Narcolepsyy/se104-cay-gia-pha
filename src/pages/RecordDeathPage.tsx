import { fetchDeathCatalogsApi, type DeathCatalogs } from '../services/deathApi';
import { createDeathApi, fetchTreeDeathsApi, type DeathWithEvents } from '../services/deathApi';
import { fetchTreeMembersApi } from '../services/memberApi';
import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CalendarHeart, Flower2, Save, Wallet } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { formatDateTimeVN, nowDateTimeLocal } from '../utils/format';
import { formatLunarShort, solarIsoToLunar } from '../utils/lunar';
import {
  FeedbackBanner,
  HeritageCard,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';

export const RecordDeathPage: React.FC = () => {
  const {
    treeMembers,
    activeTreeId,
    replaceTreeMembersLocal,
    dinhMucPhungVieng,
    prefill,
    clearPrefill,
    upsertMemberLocal,
    navigate,
    canAccess,
    canWrite,
  } = useGenealogy();

  const livingMembers = useMemo(
    () => treeMembers.filter((m) => m.trangThai === 'Còn sống'),
    [treeMembers]
  );

  const [catalogs, setCatalogs] = useState<DeathCatalogs>({ nguyenNhanMat: [], diaDiemMaiTang: [] });
  const [maThanhVien, setMaThanhVien] = useState('');
  const [ngayGioMat, setNgayGioMat] = useState(nowDateTimeLocal());
  const [maNguyenNhan, setMaNguyenNhan] = useState(catalogs.nguyenNhanMat[0]?.maNguyenNhan ?? '');
  const [maDiaDiem, setMaDiaDiem] = useState(catalogs.diaDiemMaiTang[0]?.maDiaDiem ?? '');
  const [maNguoiChuTri, setMaNguoiChuTri] = useState('');
  const [diaDiemCung, setDiaDiemCung] = useState('Từ đường dòng họ');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const [treeDeaths, setTreeDeaths] = useState<DeathWithEvents[]>([]);
  const [syncState, setSyncState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [syncedTreeId, setSyncedTreeId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingMember, setPendingMember] = useState<{ treeId: string; memberId: string } | null>(null);
  const activeTreeRef = React.useRef(activeTreeId);
  activeTreeRef.current = activeTreeId;

  useEffect(() => {
    if (prefill?.screen === 'ket-thuc' && prefill.memberId) {
      setPendingMember({ treeId: activeTreeId, memberId: prefill.memberId });
      clearPrefill();
    }
  }, [prefill, activeTreeId, clearPrefill]);
  useEffect(() => { const controller = new AbortController(); setSyncState('loading'); setSyncedTreeId(null); setTreeDeaths([]); setMaThanhVien(''); setCatalogs({ nguyenNhanMat: [], diaDiemMaiTang: [] }); setMaNguyenNhan(''); setMaDiaDiem(''); setFeedback(null); Promise.all([fetchTreeMembersApi(activeTreeId, { signal: controller.signal }), fetchTreeDeathsApi(activeTreeId, controller.signal), fetchDeathCatalogsApi(controller.signal)]).then(([members, deaths, catalogResult]) => { if (controller.signal.aborted) return; if (!members.ok || !deaths.ok || !catalogResult.ok || !Array.isArray(members.data) || !Array.isArray(deaths.data) || !catalogResult.data || !Array.isArray(catalogResult.data.nguyenNhanMat) || !Array.isArray(catalogResult.data.diaDiemMaiTang)) { setSyncState('error'); setFeedback({ type: 'error', message: !members.ok ? members.message : !deaths.ok ? deaths.message : !catalogResult.ok ? catalogResult.message : 'Dữ liệu từ API không hợp lệ.' }); return; } replaceTreeMembersLocal(activeTreeId, members.data); setTreeDeaths(deaths.data); setCatalogs(catalogResult.data); if (!catalogResult.data.nguyenNhanMat.length || !catalogResult.data.diaDiemMaiTang.length) setFeedback({ type: 'error', message: 'Chưa có danh mục nguyên nhân hoặc địa điểm mai táng.' }); setMaNguyenNhan(catalogResult.data.nguyenNhanMat[0]?.maNguyenNhan ?? ''); setMaDiaDiem(catalogResult.data.diaDiemMaiTang[0]?.maDiaDiem ?? ''); setSyncedTreeId(activeTreeId); setSyncState('ready'); }).catch(() => { if (!controller.signal.aborted) { setSyncState('error'); setFeedback({ type: 'error', message: 'Không thể tải dữ liệu từ API.' }); } }); return () => controller.abort(); }, [activeTreeId]);
  useEffect(() => { if (syncState !== 'ready' || syncedTreeId !== activeTreeId || !pendingMember) return; if (pendingMember.treeId === activeTreeId && livingMembers.some((m) => m.maThanhVien === pendingMember.memberId)) { setMaThanhVien(pendingMember.memberId); } else { setMaThanhVien(''); setFeedback({ type: 'error', message: 'Thành viên được chọn không còn trong danh sách còn sống của cây này.' }); } setPendingMember(null); }, [syncState, syncedTreeId, activeTreeId, pendingMember, livingMembers]);

  const previewLunar = useMemo(() => solarIsoToLunar(ngayGioMat), [ngayGioMat]);

  const hostOptions = useMemo(
    () => {
      const others = livingMembers.filter((m) => m.maThanhVien !== maThanhVien);
      // Cây không còn ai khác còn sống: vẫn ghi nhận được, người chủ trì tạm ghi là chính người mất
      return others.length > 0 ? others : livingMembers;
    },
    [livingMembers, maThanhVien]
  );

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );

  const handleSubmit = async (e: React.FormEvent) => { e.preventDefault(); if (syncState !== 'ready' || syncedTreeId !== activeTreeId || submitting || pendingMember || !maNguyenNhan || !maDiaDiem || !livingMembers.some((m) => m.maThanhVien === maThanhVien)) return; const treeId = activeTreeId; const host = hostOptions.some((m) => m.maThanhVien === maNguoiChuTri) ? maNguoiChuTri : hostOptions[0]?.maThanhVien ?? ''; if (!host) { setFeedback({ type: 'error', message: 'Vui lòng chọn người chủ trì.' }); return; } setSubmitting(true); try { const res = await createDeathApi(treeId, { maThanhVien, ngayGioMat, maNguyenNhan, maDiaDiem, maNguoiChuTri: host, diaDiemCung }); if (res.ok && res.data) { const data = res.data; upsertMemberLocal(data.member); if (activeTreeRef.current === treeId) { setTreeDeaths((prev) => [{ ...data.death, suKien: [data.event] }, ...prev]); setMaThanhVien(''); setFeedback({ type: 'success', message: res.message }); } } else if (activeTreeRef.current === treeId) { setFeedback({ type: 'error', message: res.ok ? 'Dữ liệu phản hồi không hợp lệ.' : res.message }); } } catch { if (activeTreeRef.current === treeId) setFeedback({ type: 'error', message: 'Không thể ghi kết thúc qua API.' }); } finally { setSubmitting(false); } };

  return (
    <div>
      <PageHeader
        badge="Hồ sơ hậu sự"
        title="Ghi Nhận Kết Thúc (Qua Đời)"
        subtitle="Nhập ngày giờ mất Dương lịch một lần duy nhất; hệ thống tự động cập nhật trạng thái và khởi tạo lịch giỗ Âm lịch hằng năm."
        actions={
          <>
            {canAccess('su-kien') && (
              <SecondaryButton
                icon={<CalendarHeart className="h-4 w-4" />}
                onClick={() => navigate('su-kien')}
              >
                Xem Lịch Giỗ
              </SecondaryButton>
            )}
            {canWrite('quy-dong-ho') && (
              <SecondaryButton
                icon={<Wallet className="h-4 w-4" />}
                onClick={() =>
                  navigate('quy-dong-ho', {
                    screen: 'quy-dong-ho',
                    fundTab: 'chi',
                    fundReasonCode: 'LTC05',
                    fundAmount: dinhMucPhungVieng,
                    fundNote: 'Chi phúng viếng theo định mức dòng họ',
                  })
                }
              >
                Lập Phiếu Chi Phúng Viếng
              </SecondaryButton>
            )}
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

      <HeritageCard
        title="Phiếu Ghi Nhận Qua Đời & Khởi Tạo Lịch Giỗ"
        subtitle="Tự động lưu hồ sơ, chuyển trạng thái thành viên sang Đã mất và tạo sự kiện Giỗ Âm lịch tương ứng."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="heritage-label">
                Thành viên còn sống <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={maThanhVien}
                onChange={(e) => setMaThanhVien(e.target.value)}
                disabled={syncState !== 'ready' || syncedTreeId !== activeTreeId || submitting || livingMembers.length === 0}
                className="heritage-input"
              >
                <option value="">Chọn thành viên</option>
                {livingMembers.length === 0 ? (
                  <option value="">Không có thành viên còn sống</option>
                ) : (
                  livingMembers.map((m) => (
                    <option key={m.maThanhVien} value={m.maThanhVien}>
                      {m.maThanhVien} – {m.hoTen} (Đời {m.doi})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="heritage-label">
                Ngày giờ mất (Dương lịch) <span className="text-[#E05259]">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={ngayGioMat}
                onChange={(e) => setNgayGioMat(e.target.value)}
                className="heritage-input"
              />
            </div>

            <div>
              <label className="heritage-label">Ngày giỗ Âm lịch quy đổi tự động</label>
              <div className="flex h-[42px] items-center gap-2 rounded-[2px] border border-[#D4B16A]/50 bg-[#271F11] px-3 text-sm font-bold text-[#F5DC9F]">
                <Calendar className="h-4 w-4 text-[#E5C682] shrink-0" />
                <span className="truncate">
                  {previewLunar
                    ? `${String(previewLunar.day).padStart(2, '0')} tháng ${String(
                      previewLunar.month
                    ).padStart(2, '0')} Âm lịch (năm ${previewLunar.year}${previewLunar.leap ? ' nhuận' : ''})`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="heritage-label">
                Nguyên nhân mất <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={maNguyenNhan}
                onChange={(e) => setMaNguyenNhan(e.target.value)}
                className="heritage-input"
              >
                {catalogs.nguyenNhanMat.map((n) => (
                  <option key={n.maNguyenNhan} value={n.maNguyenNhan}>
                    {n.tenNguyenNhan}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">
                Địa điểm mai táng <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={maDiaDiem}
                onChange={(e) => setMaDiaDiem(e.target.value)}
                className="heritage-input"
              >
                {catalogs.diaDiemMaiTang.map((d) => (
                  <option key={d.maDiaDiem} value={d.maDiaDiem}>
                    {d.tenDiaDiem}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">Người chủ trì cúng giỗ</label>
              <select
                value={maNguoiChuTri}
                onChange={(e) => setMaNguoiChuTri(e.target.value)}
                className="heritage-input"
              >
                <option value="">(Tự động chọn đại diện)</option>
                {hostOptions.map((h) => (
                  <option key={h.maThanhVien} value={h.maThanhVien}>
                    {h.hoTen} (Đời {h.doi})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">Địa điểm cúng giỗ hằng năm</label>
              <input
                type="text"
                value={diaDiemCung}
                onChange={(e) => setDiaDiemCung(e.target.value)}
                className="heritage-input"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C9A45C]/18 pt-4">
            <p className="text-xs text-[#9E907C]">
              Ngày giờ mất phải từ ngày sinh thành viên đến thời điểm hiện tại. Mỗi thành viên chỉ ghi nhận một hồ sơ kết thúc.
            </p>
            <PrimaryButton
              type="submit"
              disabled={syncState !== 'ready' || syncedTreeId !== activeTreeId || submitting || !!pendingMember || !maThanhVien || !maNguyenNhan || !maDiaDiem}
              icon={<Save className="h-4 w-4" />}
            >
              Lưu hồ sơ kết thúc
            </PrimaryButton>
          </div>
        </form>
      </HeritageCard>

      <HeritageCard
        className="mt-6"
        title="Danh Sách Hồ Sơ Kết Thúc & Lịch Giỗ Đã Khởi Tạo"
        badge={`${treeDeaths.length} hồ sơ`}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3">Mã KT</th>
                <th className="px-4 py-3">Họ tên thành viên</th>
                <th className="px-4 py-3 text-center">Đời</th>
                <th className="px-4 py-3">Ngày giờ mất (DL)</th>
                <th className="px-4 py-3">Ngày giỗ (ÂL)</th>
                <th className="px-4 py-3">Nguyên nhân</th>
                <th className="px-4 py-3">Địa điểm mai táng</th>
              </tr>
            </thead>
            <tbody>
              {treeDeaths.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#918473]">
                    Chưa có hồ sơ kết thúc nào trong cây gia phả hiện hành.
                  </td>
                </tr>
              ) : (
                treeDeaths.map((k) => {
                  const m = memberById.get(k.maThanhVien);
                  const nn = catalogs.nguyenNhanMat.find((n) => n.maNguyenNhan === k.maNguyenNhan);
                  const dd = catalogs.diaDiemMaiTang.find((d) => d.maDiaDiem === k.maDiaDiem);
                  const gioEv = k.suKien.find((e) => e.loaiSuKien === 'Giỗ');
                  const fallbackLunar = solarIsoToLunar(k.ngayGioMat);
                  return (
                    <tr key={k.maKetThuc}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#E5C682]">
                        {k.maKetThuc}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#FAF4E6]">
                        <span className="inline-flex items-center gap-1.5">
                          <Flower2 className="h-3.5 w-3.5 text-[#E05259]" />
                          {m?.hoTen ?? k.maThanhVien}
                        </span>
                        {canWrite('quy-dong-ho') && (<button type="button" className="mt-1 block text-xs underline" onClick={() => navigate('quy-dong-ho', { screen: 'quy-dong-ho', memberId: k.maThanhVien, fundTab: 'chi', fundReasonCode: 'LTC05', fundAmount: dinhMucPhungVieng, fundNote: 'Chi phúng viếng theo định mức dòng họ' })}>Lập phiếu phúng viếng</button>)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge variant="deceased">Đời {m?.doi ?? '?'}</StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8]">
                        {formatDateTimeVN(k.ngayGioMat)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant="crimson">
                          {formatLunarShort(
                            gioEv?.ngayAmLich ?? fallbackLunar?.day ?? null,
                            gioEv?.thangAmLich ?? fallbackLunar?.month ?? null
                          )}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#C8BCA8]">
                        {nn?.tenNguyenNhan ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#C8BCA8]">
                        {dd?.tenDiaDiem ?? '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </HeritageCard>
    </div>
  );
};
