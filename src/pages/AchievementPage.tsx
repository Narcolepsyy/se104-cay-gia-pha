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
    addAchievement,
    deleteAchievement,
    navigate,
    canAccess,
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

  useEffect(() => {
    if (prefill?.screen === 'thanh-tich' && prefill.memberId) {
      setMaThanhVien(prefill.memberId);
      clearPrefill();
    }
  }, [prefill, clearPrefill]);

  useEffect(() => {
    if (treeMembers.length > 0 && !treeMembers.some((m) => m.maThanhVien === maThanhVien)) {
      setMaThanhVien(treeMembers[0].maThanhVien);
    }
  }, [treeMembers, maThanhVien]);

  const selectedType = useMemo(
    () => db.loaiThanhTich.find((t) => t.maLoaiThanhTich === maLoaiThanhTich),
    [db.loaiThanhTich, maLoaiThanhTich]
  );

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addAchievement({
      maThanhVien,
      maLoaiThanhTich,
      ngayPhatSinh,
      noiDungThanhTich,
    });
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) {
      setNoiDungThanhTich('');
    }
  };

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
              <PrimaryButton type="submit" icon={<PlusCircle className="h-4 w-4" />}>
                Ghi nhận thành tích
              </PrimaryButton>
            </div>
          </div>
        </form>
      </HeritageCard>

      <HeritageCard
        className="mt-6"
        title="Bảng Vàng Thành Tích Đã Ghi Nhận"
        badge={`${treeAchievements.length} bản ghi`}
        bodyClassName="p-0"
      >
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
              {treeAchievements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#918473]">
                    Chưa có thành tích nào được ghi nhận cho cây gia phả này.
                  </td>
                </tr>
              ) : (
                treeAchievements.map((item) => {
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
                          {canAccess('quy-dong-ho') && (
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
                                  fundNote: `Khen thưởng: ${ltt?.tenLoaiThanhTich ?? ''} (${item.noiDungThanhTich || item.maGhiNhan})`,
                                })
                              }
                              className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[2px] border border-[#52AC9C]/55 bg-[#142A26] px-2.5 text-xs font-semibold text-[#7BD4C2] hover:bg-[#245C52] hover:text-white transition"
                            >
                              <Wallet className="h-3.5 w-3.5" /> Chi thưởng
                            </button>
                          )}
                          <InlineDeleteConfirm
                            title="Xóa bản ghi thành tích"
                            onConfirm={() => {
                              const r = deleteAchievement(item.maGhiNhan);
                              setFeedback({ type: 'success', message: r.message });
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
