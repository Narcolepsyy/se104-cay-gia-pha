import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Wallet } from 'lucide-react';
import {
  createAchievementApi,
  deleteAchievementApi,
  updateAchievementApi,
} from '../services/achievementApi';
import { useGenealogy } from '../store/GenealogyContext';
import type { GhiNhanThanhTich } from '../types/models';
import { formatDateVN, formatVND, todayIso } from '../utils/format';
import { focusFirstField, revealForm } from '../utils/revealForm';
import { guardUnsaved } from '../utils/unsaved';
import { checkDate, collectErrors, requireChoice, type FieldErrors } from '../utils/validate';
import { useUnsaved } from '../hooks/useUnsaved';
import { DateInput } from '../components/ui/DateInput';
import { DeleteButton } from '../components/ui/Dialog';
import { Field, HeritageForm } from '../components/ui/Field';
import { FeedbackBanner, HeritageCard, PageHeader, StatusBadge } from '../components/ui/Primitives';
import {
  EditButton,
  FormActions,
  ResetFilterButton,
  SecondaryButton,
} from '../components/ui/actions';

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
  const unsaved = useUnsaved<HTMLFormElement>([
    maThanhVien,
    maLoaiThanhTich,
    ngayPhatSinh,
    noiDungThanhTich,
  ]);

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
    unsaved.settle();
  };

  const startEdit = (item: GhiNhanThanhTich) => {
    setEditingId(item.maGhiNhan);
    setMaThanhVien(item.maThanhVien);
    setMaLoaiThanhTich(item.maLoaiThanhTich);
    setNgayPhatSinh(item.ngayPhatSinh.slice(0, 10));
    setNoiDungThanhTich(item.noiDungThanhTich);
    setErrors({});
    setFeedback(null);
    unsaved.settle();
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
      // Bộ lọc đang che mất dòng vừa lưu thì bỏ lọc để thấy ngay
      if (filterType !== res.data.maLoaiThanhTich) setFilterType('');
      if (filterYear !== res.data.ngayPhatSinh.slice(0, 4)) setFilterYear('');
      focusFirstField(formRef.current);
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
        title="Ghi nhận thành tích thành viên"
        subtitle="Lưu trữ bảng vàng học tập và công tác của con cháu làm căn cứ tổng hợp báo cáo năm và chi thưởng khuyến học."
        actions={
          canAccess('bao-cao') ? (
            <SecondaryButton
              icon={<BarChart3 className="h-4 w-4" />}
              onClick={() => navigate('bao-cao')}
            >
              Xem báo cáo năm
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
          title={editingId ? `Sửa thành tích ${editingId}` : 'Phiếu ghi nhận thành tích'}
          subtitle="Ngày phát sinh phải nằm trong khoảng từ ngày sinh đến hôm nay, hoặc đến ngày mất nếu thành viên đã mất."
        >
          <HeritageForm
            errors={errors}
            unsaved={unsaved}
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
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

            <FormActions onCancel={resetForm} saving={saving} />
          </HeritageForm>
        </HeritageCard>
      </div>

      <HeritageCard
        className="mt-6"
        title="Thành tích đã ghi nhận"
        badge={`${filteredAchievements.length}/${treeAchievements.length} thành tích`}
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap items-end gap-4 px-5 py-4">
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
          <ResetFilterButton
            className="ml-auto"
            onClick={() => {
              setFilterType('');
              setFilterYear('');
            }}
          />
        </div>
        <div className="table-scroll">
          <table className="archival-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Thành viên</th>
                <th>Loại thành tích</th>
                <th>Ngày phát sinh</th>
                <th>Chi tiết danh hiệu</th>
                <th className="text-right">Định mức thưởng</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredAchievements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="cell-empty">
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
                      <td className="font-semibold text-muted">{item.maGhiNhan}</td>
                      <td className="cell-text">
                        <div className="font-semibold text-strong">{member?.hoTen ?? '—'}</div>
                        <div className="text-sm text-muted">Đời {member?.doi ?? '?'}</div>
                      </td>
                      <td className="cell-text font-medium text-muted">
                        {ltt?.tenLoaiThanhTich ?? item.maLoaiThanhTich}
                      </td>
                      <td className="text-normal">{formatDateVN(item.ngayPhatSinh)}</td>
                      <td className="text-normal cell-text max-w-xs">
                        {item.noiDungThanhTich || '—'}
                      </td>
                      <td className="whitespace-nowrap text-right font-semibold text-strong">
                        {formatVND(ltt?.dinhMucKhenThuong ?? 0)}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {phieuDaChi ? (
                            <StatusBadge variant="success">Đã thưởng {phieuDaChi}</StatusBadge>
                          ) : (
                            canWrite('quy-dong-ho') && (
                              <SecondaryButton
                                compact
                                title="Lập phiếu chi thưởng cho thành tích này"
                                icon={<Wallet className="h-4 w-4" />}
                                onClick={() =>
                                  navigate('quy-dong-ho', {
                                    screen: 'quy-dong-ho',
                                    memberId: item.maThanhVien,
                                    achievementId: item.maGhiNhan,
                                  })
                                }
                              >
                                Chi thưởng
                              </SecondaryButton>
                            )
                          )}
                          <EditButton
                            iconOnly
                            what={`thành tích ${item.maGhiNhan}`}
                            onClick={() => guardUnsaved(() => startEdit(item))}
                          />
                          <DeleteButton
                            iconOnly
                            what={`thành tích ${item.maGhiNhan} của ${member?.hoTen}`}
                            consequence={`“${item.noiDungThanhTich || ltt?.tenLoaiThanhTich}” ngày ${formatDateVN(item.ngayPhatSinh)} sẽ mất khỏi hồ sơ và báo cáo năm, không lấy lại được. Thành tích đã chi thưởng thì phải xóa phiếu chi trước.`}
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
