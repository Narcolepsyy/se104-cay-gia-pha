import { fetchTreeMembersApi } from '../services/memberApi';
import { fetchAchievementsApi, fetchAchievementTypesApi, createAchievementApi, updateAchievementApi, deleteAchievementApi } from '../services/achievementApi';
import React, { useEffect, useMemo, useState } from 'react';
import { Award, BarChart3, PlusCircle, Wallet } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { formatDateVN, formatVND, todayIso } from '../utils/format';
import {
  FeedbackBanner,
  HeritageCard,
  InlineDeleteConfirm,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';

export const AchievementPage: React.FC = () => {
  const {
    db,
    treeMembers,
    treeAchievements,
    prefill,
    clearPrefill,
    activeTreeId, replaceTreeAchievementsLocal,
    navigate,
    canAccess,
    canWrite,
  } = useGenealogy();

  const [maThanhVien, setMaThanhVien] = useState(treeMembers[0]?.maThanhVien ?? '');
  const [maLoaiThanhTich, setMaLoaiThanhTich] = useState(
    db.loaiThanhTich[0]?.maLoaiThanhTich ?? ''
  );
  const [ngayPhatSinh, setNgayPhatSinh] = useState(todayIso());
  const [noiDungThanhTich, setNoiDungThanhTich] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const [loadedTreeId, setLoadedTreeId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const activeTreeRef = React.useRef(activeTreeId); activeTreeRef.current = activeTreeId;
  const ready = !!activeTreeId && loadedTreeId === activeTreeId;
  useEffect(() => { const controller = new AbortController(); setLoadedTreeId(null); setBusy(false); setEditingId(null); setFeedback(null); if (!activeTreeId) return () => controller.abort(); Promise.all([fetchTreeMembersApi(activeTreeId, { signal: controller.signal }).then((r) => { if (!r.ok || !r.data) throw new Error(r.message); return r.data; }), fetchAchievementsApi(activeTreeId, controller.signal), fetchAchievementTypesApi(controller.signal)]).then(([members, records, types]) => { if (controller.signal.aborted) return; replaceTreeAchievementsLocal(activeTreeId, members, records, types); setMaLoaiThanhTich(types[0]?.maLoaiThanhTich ?? ''); setLoadedTreeId(activeTreeId); }).catch((err: unknown) => { if (!controller.signal.aborted) setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Không tải được dữ liệu.' }); }); return () => controller.abort(); }, [activeTreeId]);
  useEffect(() => { if (!ready) return; if (prefill?.screen === 'thanh-tich' && prefill.memberId) { setMaThanhVien(treeMembers.some((m) => m.maThanhVien === prefill.memberId) ? prefill.memberId : ''); clearPrefill(); } else if (!treeMembers.some((m) => m.maThanhVien === maThanhVien)) setMaThanhVien(treeMembers[0]?.maThanhVien ?? ''); }, [ready, prefill, treeMembers, maThanhVien, clearPrefill]);
  const filteredAchievements = ready ? treeAchievements.filter((a) => (!filterType || a.maLoaiThanhTich === filterType) && (!filterYear || a.ngayPhatSinh.slice(0, 4) === filterYear)) : [];

  const selectedType = useMemo(
    () => db.loaiThanhTich.find((t) => t.maLoaiThanhTich === maLoaiThanhTich),
    [db.loaiThanhTich, maLoaiThanhTich]
  );

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );

  const handleSubmit = async (e: React.FormEvent) => { e.preventDefault(); if (!ready || busy || !activeTreeId) return; const treeId = activeTreeId; setBusy(true); try { const payload = { maThanhVien, maLoaiThanhTich, ngayPhatSinh, noiDungThanhTich }; const item = editingId ? await updateAchievementApi(treeId, editingId, payload) : await createAchievementApi(treeId, payload); if (activeTreeRef.current !== treeId) return; const records = editingId ? treeAchievements.map((a) => a.maGhiNhan === editingId ? item : a) : [item, ...treeAchievements]; replaceTreeAchievementsLocal(treeId, treeMembers, records, db.loaiThanhTich); setEditingId(null); setNoiDungThanhTich(''); setFeedback({ type: 'success', message: 'Đã lưu thành tích.' }); } catch (err: unknown) { if (activeTreeRef.current === treeId) setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Không lưu được thành tích.' }); } finally { if (activeTreeRef.current === treeId) setBusy(false); } };
  const handleDelete = async (id: string) => { if (!ready || busy || !activeTreeId) return; const treeId = activeTreeId; setBusy(true); try { await deleteAchievementApi(treeId, id); if (activeTreeRef.current !== treeId) return; replaceTreeAchievementsLocal(treeId, treeMembers, treeAchievements.filter((a) => a.maGhiNhan !== id), db.loaiThanhTich); if (editingId === id) { setEditingId(null); setNoiDungThanhTich(''); } setFeedback({ type: 'success', message: 'Đã xóa thành tích.' }); } catch (err: unknown) { if (activeTreeRef.current === treeId) setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Không xóa được thành tích.' }); } finally { if (activeTreeRef.current === treeId) setBusy(false); } };

  return (
    <div>
      <PageHeader
        badge="Khuyến học & Vinh danh"
        title="Ghi Nhận Thành Tích Thành Viên"
        subtitle="Lưu trữ bảng vàng học tập và công tác của con cháu làm căn cứ tổng hợp báo cáo năm và chi thưởng khuyến học."
        actions={
          canAccess('bao-cao') ? (
            <SecondaryButton
              icon={<BarChart3 className="h-4 w-4" />}
              onClick={() => navigate('bao-cao')}
            >
              Xem Báo Cáo Năm
            </SecondaryButton>
          ) : undefined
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
        title="Phiếu Ghi Nhận Thành Tích"
        subtitle={`Danh mục hiện có ${db.loaiThanhTich.length} loại thành tích. Ngày phát sinh cần nằm từ ngày sinh thành viên đến ngày hiện tại.`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="heritage-label">
                Họ tên thành viên <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={maThanhVien}
                onChange={(e) => setMaThanhVien(e.target.value)}
                className="heritage-input"
              >
                {treeMembers.map((m) => (
                  <option key={m.maThanhVien} value={m.maThanhVien}>
                    {m.maThanhVien} – {m.hoTen} (Đời {m.doi})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">
                Loại thành tích <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={maLoaiThanhTich}
                onChange={(e) => setMaLoaiThanhTich(e.target.value)}
                className="heritage-input"
              >
                {db.loaiThanhTich.map((t) => (
                  <option key={t.maLoaiThanhTich} value={t.maLoaiThanhTich}>
                    {t.tenLoaiThanhTich} ({formatVND(t.dinhMucKhenThuong)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">
                Ngày phát sinh <span className="text-[#E05259]">*</span>
              </label>
              <input
                type="date"
                max={todayIso()}
                required
                value={ngayPhatSinh}
                onChange={(e) => setNgayPhatSinh(e.target.value)}
                className="heritage-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <label className="heritage-label">Nội dung / Danh hiệu chi tiết</label>
              <input
                type="text"
                value={noiDungThanhTich}
                onChange={(e) => setNoiDungThanhTich(e.target.value)}
                placeholder="Ví dụ: Đạt giải Nhì Tin học cấp Thành phố năm học 2025–2026..."
                className="heritage-input"
              />
            </div>
            <div className="flex items-center justify-between gap-3 lg:col-span-4 lg:justify-end">
              {selectedType && (
                <div className="text-right text-xs">
                  <div className="text-[#9E907C]">Định mức khen thưởng</div>
                  <div className="font-bold text-[#7BD4C2]">
                    {formatVND(selectedType.dinhMucKhenThuong)}
                  </div>
                </div>
              )}
              <PrimaryButton type="submit" disabled={!ready || busy || !maThanhVien || !maLoaiThanhTich} icon={<PlusCircle className="h-4 w-4" />}>
                {editingId ? 'Cập nhật thành tích' : 'Ghi nhận thành tích'}
              </PrimaryButton>
              {editingId && <button type="button" disabled={busy} onClick={() => { setEditingId(null); setNoiDungThanhTich(''); setNgayPhatSinh(todayIso()); }}>Hủy sửa</button>}
            </div>
          </div>
        </form>
      </HeritageCard>

      <HeritageCard
        className="mt-6"
        title="Bảng Vàng Thành Tích Đã Ghi Nhận"
        badge={`${ready ? treeAchievements.length : 0} bản ghi`}
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap gap-3 p-4"><label>Loại thành tích <select className="heritage-input" value={filterType} onChange={(e) => setFilterType(e.target.value)}><option value="">Tất cả</option>{db.loaiThanhTich.map((t) => <option key={t.maLoaiThanhTich} value={t.maLoaiThanhTich}>{t.tenLoaiThanhTich}</option>)}</select></label><label>Năm <input className="heritage-input" type="number" value={filterYear} onChange={(e) => setFilterYear(e.target.value)} placeholder="Tất cả" /></label></div>
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3">Mã</th>
                <th className="px-4 py-3">Thành viên</th>
                <th className="px-4 py-3">Loại thành tích</th>
                <th className="px-4 py-3">Ngày phát sinh</th>
                <th className="px-4 py-3">Chi tiết danh hiệu</th>
                <th className="px-4 py-3 text-right">Định mức thưởng</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredAchievements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#918473]">
                    {!activeTreeId ? 'Chọn cây gia phả.' : !ready ? (feedback?.type === 'error' ? 'Không tải được dữ liệu thành tích.' : 'Dữ liệu thành tích chưa sẵn sàng.') : 'Không có thành tích phù hợp.'}
                  </td>
                </tr>
              ) : (
                filteredAchievements.map((item) => {
                  const member = memberById.get(item.maThanhVien);
                  const ltt = db.loaiThanhTich.find(
                    (t) => t.maLoaiThanhTich === item.maLoaiThanhTich
                  );
                  return (
                    <tr key={item.maGhiNhan}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#E5C682]">
                        {item.maGhiNhan}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#FAF4E6]">{member?.hoTen ?? '—'}</div>
                        <div className="text-xs text-[#9E907C]">Đời {member?.doi ?? '?'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant="gold">
                          <Award className="h-3 w-3" />
                          {ltt?.tenLoaiThanhTich ?? item.maLoaiThanhTich}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8]">
                        {formatDateVN(item.ngayPhatSinh)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#B5A894] max-w-xs">
                        {item.noiDungThanhTich || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#7BD4C2]">
                        {formatVND(ltt?.dinhMucKhenThuong ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canWrite('quy-dong-ho') && (
                            <button
                              type="button"
                              title="Chuyển sang lập phiếu chi thưởng khuyến học"
                              onClick={() =>
                                navigate('quy-dong-ho', {
                                  screen: 'quy-dong-ho',
                                  memberId: item.maThanhVien,
                                  fundTab: 'chi',
                                  fundReasonCode: 'LTC04',
                                  fundAmount: ltt?.dinhMucKhenThuong ?? 0,
                                  fundNote: item.noiDungThanhTich,
                                  fundAwardType: item.maLoaiThanhTich,
                                })
                              }
                              className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[2px] border border-[#52AC9C]/55 bg-[#142A26] px-2.5 text-xs font-semibold text-[#7BD4C2] hover:bg-[#245C52] hover:text-white transition"
                            >
                              <Wallet className="h-3.5 w-3.5" /> Chi thưởng
                            </button>
                          )}
                          <button type="button" disabled={!ready || busy} onClick={() => { setEditingId(item.maGhiNhan); setMaThanhVien(item.maThanhVien); setMaLoaiThanhTich(item.maLoaiThanhTich); setNgayPhatSinh(item.ngayPhatSinh.slice(0, 10)); setNoiDungThanhTich(item.noiDungThanhTich ?? ''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Sửa</button>
                          <InlineDeleteConfirm
                            title="Xóa bản ghi thành tích"
                            onConfirm={() => {
                              void handleDelete(item.maGhiNhan);
                            }}
                          />
                        </div>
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
