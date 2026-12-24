import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Pencil, PlusCircle, Save, Wallet } from 'lucide-react';
import {
  createAchievementApi,
  deleteAchievementApi,
  updateAchievementApi,
} from '../services/achievementApi';
import { useGenealogy } from '../store/GenealogyContext';
import type { GhiNhanThanhTich } from '../types/models';
import { formatDateVN, formatVND, todayIso } from '../utils/format';
import { revealForm } from '../utils/revealForm';
import { checkDate, collectErrors, requireChoice, type FieldErrors } from '../utils/validate';
import { DateInput } from '../components/ui/DateInput';
import { Field, HeritageForm, RequiredNote } from '../components/ui/Field';
import {
  FeedbackBanner,
  HeritageCard,
  IconButton,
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
    treeExpenses,
    prefill,
    clearPrefill,
    activeTreeId,
    refreshDatabase,
    upsertAchievementLocal,
    removeAchievementLocal,
    navigate,
    canAccess,
    canWrite,
  } = useGenealogy();

  const [maThanhVien, setMaThanhVien] = useState('');
  const [maLoaiThanhTich, setMaLoaiThanhTich] = useState('');
  const [ngayPhatSinh, setNgayPhatSinh] = useState(todayIso());
  const [noiDungThanhTich, setNoiDungThanhTich] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void refreshDatabase();
  }, [refreshDatabase]);

  useEffect(() => {
    if (prefill?.screen !== 'thanh-tich') return;
    setMaThanhVien(prefill.memberId ?? '');
    clearPrefill();
  }, [prefill, clearPrefill]);

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );
  const typeById = useMemo(
    () => new Map(db.loaiThanhTich.map((t) => [t.maLoaiThanhTich, t])),
    [db.loaiThanhTich]
  );
  const rewardOf = useMemo(
    () => new Map(treeExpenses.filter((e) => e.maGhiNhan).map((e) => [e.maGhiNhan, e.maPhieuChi])),
    [treeExpenses]
  );
  const selectedType = typeById.get(maLoaiThanhTich);
  const filteredAchievements = treeAchievements
    .filter(
      (a) =>
        (!filterType || a.maLoaiThanhTich === filterType) &&
        (!filterYear || a.ngayPhatSinh.slice(0, 4) === filterYear)
    )
    .sort((a, b) => b.ngayPhatSinh.localeCompare(a.ngayPhatSinh));

  const resetForm = () => {
    setEditingId(null);
    setMaThanhVien('');
    setMaLoaiThanhTich('');
    setNgayPhatSinh(todayIso());
    setNoiDungThanhTich('');
    setErrors({});
  };

  const startEdit = (item: GhiNhanThanhTich) => {
    setEditingId(item.maGhiNhan);
    setMaThanhVien(item.maThanhVien);
    setMaLoaiThanhTich(item.maLoaiThanhTich);
    setNgayPhatSinh(item.ngayPhatSinh.slice(0, 10));
    setNoiDungThanhTich(item.noiDungThanhTich);
    setErrors({});
    setFeedback(null);
    revealForm(formRef.current);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const problems = collectErrors({
      maThanhVien: requireChoice(maThanhVien, 'thành viên'),
      maLoaiThanhTich: requireChoice(maLoaiThanhTich, 'loại thành tích'),
      ngayPhatSinh:
        checkDate(ngayPhatSinh, 'ngày phát sinh') ??
        (ngayPhatSinh > todayIso() ? 'Ngày phát sinh không được ở tương lai.' : undefined),
    });
    setErrors(problems);
    setFeedback(null);
    if (Object.keys(problems).length > 0) return;

    setSaving(true);
    const payload = { maThanhVien, maLoaiThanhTich, ngayPhatSinh, noiDungThanhTich };
    const res = editingId
      ? await updateAchievementApi(activeTreeId, editingId, payload)
      : await createAchievementApi(activeTreeId, payload);
    setSaving(false);
    if (res.ok && res.data) {
      upsertAchievementLocal(res.data);
      resetForm();
      setFeedback({ type: 'success', message: `Đã lưu thành tích ${res.data.maGhiNhan}.` });
    } else {
      setErrors(res.fieldErrors ?? {});
      setFeedback({ type: 'error', message: res.message });
    }
  };

  const handleDelete = async (id: string) => {
    setFeedback(null);
    const res = await deleteAchievementApi(activeTreeId, id);
    if (res.ok) {
      removeAchievementLocal(id);
      if (editingId === id) resetForm();
    }
    setFeedback({
      type: res.ok ? 'success' : 'error',
      message: res.ok ? `Đã xóa thành tích ${id}.` : res.message,
    });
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

      <div ref={formRef} className="scroll-mt-20">
        <HeritageCard
          title={editingId ? `Sửa Thành Tích ${editingId}` : 'Phiếu Ghi Nhận Thành Tích'}
          subtitle="Ngày phát sinh phải nằm trong khoảng từ ngày sinh đến hôm nay, hoặc đến ngày mất nếu thành viên đã mất."
        >
          <HeritageForm errors={errors} onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-3">
              <Field label="Họ tên thành viên" required error={errors.maThanhVien}>
                <select
                  value={maThanhVien}
                  onChange={(e) => setMaThanhVien(e.target.value)}
                  className="heritage-input"
                >
                  <option value="">— Chọn thành viên —</option>
                  {treeMembers.map((m) => (
                    <option key={m.maThanhVien} value={m.maThanhVien}>
                      {m.maThanhVien} – {m.hoTen} (Đời {m.doi}
                      {m.trangThai === 'Đã mất' ? ', đã mất' : ''})
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="Loại thành tích"
                required
                error={errors.maLoaiThanhTich}
                hint={
                  selectedType &&
                  `Định mức khen thưởng: ${formatVND(selectedType.dinhMucKhenThuong)}`
                }
              >
                <select
                  value={maLoaiThanhTich}
                  onChange={(e) => setMaLoaiThanhTich(e.target.value)}
                  className="heritage-input"
                >
                  <option value="">— Chọn loại thành tích —</option>
                  {db.loaiThanhTich.map((t) => (
                    <option key={t.maLoaiThanhTich} value={t.maLoaiThanhTich}>
                      {t.tenLoaiThanhTich}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Ngày phát sinh" required error={errors.ngayPhatSinh}>
                <DateInput value={ngayPhatSinh} onChange={setNgayPhatSinh} />
              </Field>
            </div>

            <Field label="Nội dung / Danh hiệu chi tiết" error={errors.noiDungThanhTich}>
              <input
                type="text"
                maxLength={2000}
                value={noiDungThanhTich}
                onChange={(e) => setNoiDungThanhTich(e.target.value)}
                placeholder="Ví dụ: Đạt giải Nhì Tin học cấp Thành phố năm học 2025–2026"
                className="heritage-input"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <RequiredNote />
              <div className="flex gap-2">
                {editingId && (
                  <SecondaryButton type="button" onClick={resetForm}>
                    Hủy sửa
                  </SecondaryButton>
                )}
                <PrimaryButton
                  type="submit"
                  saving={saving}
                  icon={
                    editingId ? <Save className="h-4 w-4" /> : <PlusCircle className="h-4 w-4" />
                  }
                >
                  {editingId ? 'Lưu thay đổi' : 'Ghi nhận thành tích'}
                </PrimaryButton>
              </div>
            </div>
          </HeritageForm>
        </HeritageCard>
      </div>

      <HeritageCard
        className="mt-6"
        title="Bảng Vàng Thành Tích Đã Ghi Nhận"
        badge={`${filteredAchievements.length}/${treeAchievements.length} thành tích`}
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap gap-4 p-4">
          <Field label="Loại thành tích" className="w-full sm:w-72">
            <select
              className="heritage-input"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="">Tất cả</option>
              {db.loaiThanhTich.map((t) => (
                <option key={t.maLoaiThanhTich} value={t.maLoaiThanhTich}>
                  {t.tenLoaiThanhTich}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Năm" className="w-full sm:w-32">
            <input
              type="number"
              className="heritage-input"
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              placeholder="Tất cả"
            />
          </Field>
        </div>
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
                    {treeAchievements.length === 0
                      ? 'Cây gia phả này chưa ghi nhận thành tích nào.'
                      : 'Không có thành tích phù hợp với bộ lọc.'}
                  </td>
                </tr>
              ) : (
                filteredAchievements.map((item) => {
                  const member = memberById.get(item.maThanhVien);
                  const ltt = typeById.get(item.maLoaiThanhTich);
                  const phieuDaChi = rewardOf.get(item.maGhiNhan);
                  return (
                    <tr key={item.maGhiNhan}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#E5C682]">
                        {item.maGhiNhan}
                      </td>
                      <td className="cell-text px-4 py-3">
                        <div className="font-semibold text-[#FAF4E6]">{member?.hoTen ?? '—'}</div>
                        <div className="text-xs text-[#9E907C]">Đời {member?.doi ?? '?'}</div>
                      </td>
                      <td className="cell-text px-4 py-3 font-medium text-[#E5C682]">
                        {ltt?.tenLoaiThanhTich ?? item.maLoaiThanhTich}
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8]">
                        {formatDateVN(item.ngayPhatSinh)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#B5A894] cell-text max-w-xs">
                        {item.noiDungThanhTich || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-[#7BD4C2]">
                        {formatVND(ltt?.dinhMucKhenThuong ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {phieuDaChi ? (
                            <StatusBadge variant="living">Đã thưởng {phieuDaChi}</StatusBadge>
                          ) : (
                            canWrite('quy-dong-ho') && (
                              <button
                                type="button"
                                title="Lập phiếu chi thưởng cho thành tích này"
                                onClick={() =>
                                  navigate('quy-dong-ho', {
                                    screen: 'quy-dong-ho',
                                    memberId: item.maThanhVien,
                                    achievementId: item.maGhiNhan,
                                  })
                                }
                                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[2px] border border-[#52AC9C]/55 bg-[#142A26] px-2.5 text-xs font-semibold text-[#7BD4C2] transition hover:border-[#52AC9C]"
                              >
                                <Wallet className="h-3.5 w-3.5" /> Chi thưởng
                              </button>
                            )
                          )}
                          <IconButton
                            type="button"
                            title={`Sửa thành tích ${item.maGhiNhan}`}
                            aria-label={`Sửa thành tích ${item.maGhiNhan}`}
                            onClick={() => startEdit(item)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </IconButton>
                          <InlineDeleteConfirm
                            title={`Xóa thành tích ${item.maGhiNhan}`}
                            onConfirm={() => void handleDelete(item.maGhiNhan)}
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
