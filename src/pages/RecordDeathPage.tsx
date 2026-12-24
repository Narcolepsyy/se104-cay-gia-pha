import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, CalendarHeart, Flower2, Wallet } from 'lucide-react';
import { createDeathApi, deleteDeathApi, updateDeathApi } from '../services/deathApi';
import { useGenealogy } from '../store/GenealogyContext';
import type { KetThuc } from '../types/models';
import { condolencePaid } from '../utils/fund';
import { formatDateTimeVN, isValidDateInput, nowDateTimeLocal } from '../utils/format';
import { formatLunarShort, solarIsoToLunar } from '../utils/lunar';
import { focusFirstField, revealForm } from '../utils/revealForm';
import { guardUnsaved } from '../utils/unsaved';
import { checkDate, collectErrors, requireChoice, type FieldErrors } from '../utils/validate';
import { useUnsaved } from '../hooks/useUnsaved';
import { DateInput } from '../components/ui/DateInput';
import { DeleteButton } from '../components/ui/Dialog';
import { Field, HeritageForm } from '../components/ui/Field';
import { FeedbackBanner, HeritageCard, PageHeader, StatusBadge } from '../components/ui/Primitives';
import { EditButton, FormActions, SecondaryButton } from '../components/ui/actions';

const DEFAULT_WORSHIP_PLACE = 'Từ đường dòng họ';

export const RecordDeathPage: React.FC = () => {
  const {
    db,
    treeMembers,
    treeDeaths,
    treeEvents,
    treeExpenses,
    dinhMucPhungVieng,
    activeTreeId,
    prefill,
    clearPrefill,
    refreshDatabase,
    replaceDeathLocal,
    navigate,
    canAccess,
    canWrite,
  } = useGenealogy();

  const [editing, setEditing] = useState<KetThuc | null>(null);
  const [maThanhVien, setMaThanhVien] = useState('');
  const [ngayGioMat, setNgayGioMat] = useState(nowDateTimeLocal());
  const [maNguyenNhan, setMaNguyenNhan] = useState('');
  const [maDiaDiem, setMaDiaDiem] = useState('');
  const [maNguoiChuTri, setMaNguoiChuTri] = useState('');
  const [diaDiemCung, setDiaDiemCung] = useState(DEFAULT_WORSHIP_PLACE);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const formRef = useRef<HTMLDivElement>(null);
  const unsaved = useUnsaved<HTMLFormElement>([
    maThanhVien,
    ngayGioMat,
    maNguyenNhan,
    maDiaDiem,
    maNguoiChuTri,
    diaDiemCung,
  ]);

  useEffect(() => {
    void refreshDatabase();
  }, [refreshDatabase]);

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );
  const livingMembers = useMemo(
    () => treeMembers.filter((m) => m.trangThai === 'Còn sống'),
    [treeMembers]
  );
  const hostOptions = useMemo(() => {
    const others = livingMembers.filter((m) => m.maThanhVien !== maThanhVien);
    // Cây không còn ai khác còn sống: vẫn ghi nhận được, người chủ trì tạm ghi là chính người mất
    return others.length > 0 ? others : treeMembers.filter((m) => m.maThanhVien === maThanhVien);
  }, [livingMembers, treeMembers, maThanhVien]);

  const previewLunar = useMemo(
    () => (isValidDateInput(ngayGioMat, true) ? solarIsoToLunar(ngayGioMat) : null),
    [ngayGioMat]
  );
  const anniversaryOf = (record: KetThuc) =>
    treeEvents.find((e) => e.loaiSuKien === 'Giỗ' && e.maNhanVatChinh === record.maThanhVien);

  const resetForm = () => {
    setEditing(null);
    setMaThanhVien('');
    setNgayGioMat(nowDateTimeLocal());
    setMaNguyenNhan('');
    setMaDiaDiem('');
    setMaNguoiChuTri('');
    setDiaDiemCung(DEFAULT_WORSHIP_PLACE);
    setErrors({});
    unsaved.settle();
  };

  const startEdit = (record: KetThuc) => {
    const anniversary = anniversaryOf(record);
    setEditing(record);
    setMaThanhVien(record.maThanhVien);
    setNgayGioMat(record.ngayGioMat.slice(0, 16));
    setMaNguyenNhan(record.maNguyenNhan);
    setMaDiaDiem(record.maDiaDiem);
    setMaNguoiChuTri(anniversary?.maNguoiChuTri ?? '');
    setDiaDiemCung(anniversary?.diaDiem ?? DEFAULT_WORSHIP_PLACE);
    setErrors({});
    setFeedback(null);
    unsaved.settle();
    revealForm(formRef.current);
  };

  // Mở từ hồ sơ thành viên: người đã mất thì vào thẳng chế độ sửa
  useEffect(() => {
    if (prefill?.screen !== 'ket-thuc') return;
    const record = treeDeaths.find((k) => k.maThanhVien === prefill.memberId);
    if (record) startEdit(record);
    else setMaThanhVien(prefill.memberId ?? '');
    clearPrefill();
  }, [prefill, clearPrefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const problems = collectErrors({
      maThanhVien: requireChoice(maThanhVien, 'thành viên'),
      ngayGioMat:
        checkDate(ngayGioMat, 'ngày giờ mất', true) ??
        (ngayGioMat > nowDateTimeLocal() ? 'Ngày giờ mất không được ở tương lai.' : undefined),
      maNguyenNhan: requireChoice(maNguyenNhan, 'nguyên nhân mất'),
      maDiaDiem: requireChoice(maDiaDiem, 'địa điểm mai táng'),
    });
    setErrors(problems);
    setFeedback(null);
    if (Object.keys(problems).length > 0) return;

    setSaving(true);
    const details = {
      ngayGioMat,
      maNguyenNhan,
      maDiaDiem,
      maNguoiChuTri: maNguoiChuTri || hostOptions[0]?.maThanhVien,
      diaDiemCung,
    };
    const res = editing
      ? await updateDeathApi(activeTreeId, editing.maKetThuc, details)
      : await createDeathApi(activeTreeId, { maThanhVien, ...details });
    setSaving(false);
    if (res.ok && res.data) {
      replaceDeathLocal(res.data.member, res.data);
      // Sự kiện khác có thể đã đổi người chủ trì hoặc được gỡ
      void refreshDatabase();
      resetForm();
      focusFirstField(formRef.current);
      setFeedback({ type: 'success', message: res.message });
    } else {
      setErrors(res.fieldErrors ?? {});
      setFeedback({ type: 'error', message: res.message });
    }
  };

  const handleDelete = async (record: KetThuc) => {
    setFeedback(null);
    const res = await deleteDeathApi(activeTreeId, record.maKetThuc);
    if (res.ok && res.data) {
      replaceDeathLocal(res.data.member, null);
      if (editing?.maKetThuc === record.maKetThuc) resetForm();
    }
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
  };

  return (
    <div>
      <PageHeader
        badge="Hồ sơ hậu sự"
        title="Ghi nhận kết thúc (qua đời)"
        subtitle="Nhập ngày giờ mất theo Dương lịch; trạng thái thành viên và ngày giỗ Âm lịch hằng năm được cập nhật theo."
        actions={
          <>
            {canAccess('su-kien') && (
              <SecondaryButton
                icon={<CalendarHeart className="h-4 w-4" />}
                onClick={() => navigate('su-kien')}
              >
                Xem lịch giỗ
              </SecondaryButton>
            )}
            {canWrite('quy-dong-ho') && (
              <SecondaryButton
                icon={<Wallet className="h-4 w-4" />}
                onClick={() =>
                  navigate('quy-dong-ho', {
                    screen: 'quy-dong-ho',
                    condolence: true,
                  })
                }
              >
                Lập phiếu phúng viếng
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

      <div ref={formRef} className="scroll-mt-20">
        <HeritageCard
          title={
            editing
              ? `Sửa hồ sơ kết thúc ${editing.maKetThuc}`
              : 'Phiếu ghi nhận qua đời và tạo lịch giỗ'
          }
          subtitle="Khi lưu, thành viên chuyển sang Đã mất và lễ giỗ Âm lịch được tạo hoặc đổi theo ngày mất."
        >
          <HeritageForm
            errors={errors}
            unsaved={unsaved}
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-3">
              <Field label="Thành viên" required error={errors.maThanhVien}>
                <select
                  value={maThanhVien}
                  onChange={(e) => setMaThanhVien(e.target.value)}
                  disabled={Boolean(editing)}
                  className="heritage-input"
                >
                  <option value="">— Chọn thành viên còn sống —</option>
                  {(editing
                    ? treeMembers.filter((m) => m.maThanhVien === maThanhVien)
                    : livingMembers
                  ).map((m) => (
                    <option key={m.maThanhVien} value={m.maThanhVien}>
                      {m.maThanhVien} – {m.hoTen} (Đời {m.doi})
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Ngày giờ mất (Dương lịch)" required error={errors.ngayGioMat}>
                <DateInput withTime value={ngayGioMat} onChange={setNgayGioMat} />
              </Field>

              <div>
                <div className="heritage-label">Ngày giỗ Âm lịch quy đổi tự động</div>
                <div className="flex min-h-[2.7rem] items-center gap-2 rounded-[2px] border border-line-strong bg-raised px-3 py-1.5 text-sm font-bold text-strong">
                  <Calendar className="h-4 w-4 shrink-0 text-muted" />
                  <span>
                    {previewLunar
                      ? `${String(previewLunar.day).padStart(2, '0')} tháng ${String(
                          previewLunar.month
                        ).padStart(
                          2,
                          '0'
                        )} Âm lịch (năm ${previewLunar.year}${previewLunar.leap ? ' nhuận' : ''})`
                      : '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
              <Field label="Nguyên nhân mất" required error={errors.maNguyenNhan}>
                <select
                  value={maNguyenNhan}
                  onChange={(e) => setMaNguyenNhan(e.target.value)}
                  className="heritage-input"
                >
                  <option value="">— Chọn nguyên nhân —</option>
                  {db.nguyenNhanMat.map((n) => (
                    <option key={n.maNguyenNhan} value={n.maNguyenNhan}>
                      {n.tenNguyenNhan}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Địa điểm mai táng" required error={errors.maDiaDiem}>
                <select
                  value={maDiaDiem}
                  onChange={(e) => setMaDiaDiem(e.target.value)}
                  className="heritage-input"
                >
                  <option value="">— Chọn địa điểm —</option>
                  {db.diaDiemMaiTang.map((d) => (
                    <option key={d.maDiaDiem} value={d.maDiaDiem}>
                      {d.tenDiaDiem}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="Người chủ trì cúng giỗ"
                error={errors.maNguoiChuTri}
                hint={!maNguoiChuTri && 'Để trống thì lấy thành viên còn sống đầu tiên.'}
              >
                <select
                  value={maNguoiChuTri}
                  onChange={(e) => setMaNguoiChuTri(e.target.value)}
                  className="heritage-input"
                >
                  <option value="">(Tự chọn đại diện)</option>
                  {hostOptions.map((h) => (
                    <option key={h.maThanhVien} value={h.maThanhVien}>
                      {h.hoTen} (Đời {h.doi})
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Địa điểm cúng giỗ hằng năm" error={errors.diaDiemCung}>
                <input
                  type="text"
                  maxLength={250}
                  value={diaDiemCung}
                  onChange={(e) => setDiaDiemCung(e.target.value)}
                  className="heritage-input"
                />
              </Field>
            </div>

            <FormActions onCancel={resetForm} saving={saving} />
          </HeritageForm>
        </HeritageCard>
      </div>

      <HeritageCard
        className="mt-6"
        title="Hồ sơ kết thúc và lịch giỗ đã tạo"
        badge={`${treeDeaths.length} hồ sơ`}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Họ tên thành viên</th>
                <th className="text-center">Đời</th>
                <th>Ngày giờ mất (DL)</th>
                <th>Ngày giỗ (ÂL)</th>
                <th>Nguyên nhân</th>
                <th>Địa điểm mai táng</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {treeDeaths.length === 0 ? (
                <tr>
                  <td colSpan={8} className="cell-empty">
                    Chưa có hồ sơ kết thúc nào trong cây gia phả này.
                  </td>
                </tr>
              ) : (
                treeDeaths.map((k) => {
                  const m = memberById.get(k.maThanhVien);
                  const nn = db.nguyenNhanMat.find((n) => n.maNguyenNhan === k.maNguyenNhan);
                  const dd = db.diaDiemMaiTang.find((d) => d.maDiaDiem === k.maDiaDiem);
                  const gioEv = anniversaryOf(k);
                  const fallbackLunar = solarIsoToLunar(k.ngayGioMat);
                  const paid = condolencePaid(k, treeExpenses, db.loaiThuChi);
                  return (
                    <tr key={k.maKetThuc}>
                      <td className="font-semibold text-muted">{k.maKetThuc}</td>
                      <td className="cell-text font-semibold text-strong">
                        <span className="inline-flex items-center gap-1.5">
                          <Flower2 className="h-4 w-4 shrink-0 text-muted" />
                          {m?.hoTen ?? k.maThanhVien}
                        </span>
                      </td>
                      <td className="text-center">
                        <StatusBadge variant="neutral">Đời {m?.doi ?? '?'}</StatusBadge>
                      </td>
                      <td className="text-normal">{formatDateTimeVN(k.ngayGioMat)}</td>
                      <td>
                        <StatusBadge variant="neutral">
                          {formatLunarShort(
                            gioEv?.ngayAmLich ?? fallbackLunar?.day ?? null,
                            gioEv?.thangAmLich ?? fallbackLunar?.month ?? null
                          )}
                        </StatusBadge>
                      </td>
                      <td className="text-normal">{nn?.tenNguyenNhan ?? '—'}</td>
                      <td className="text-normal">{dd?.tenDiaDiem ?? '—'}</td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {paid.total > 0 && (
                            <StatusBadge variant="success">Đã chi {paid.codes}</StatusBadge>
                          )}
                          {canWrite('quy-dong-ho') &&
                            (paid.total === 0 || paid.total < dinhMucPhungVieng) && (
                              <SecondaryButton
                                compact
                                title="Lập phiếu chi phúng viếng"
                                icon={<Wallet className="h-4 w-4" />}
                                onClick={() =>
                                  navigate('quy-dong-ho', {
                                    screen: 'quy-dong-ho',
                                    memberId: k.maThanhVien,
                                    condolence: true,
                                  })
                                }
                              >
                                {paid.total > 0 ? 'Chi thêm' : 'Phúng viếng'}
                              </SecondaryButton>
                            )}
                          <EditButton
                            iconOnly
                            what={`hồ sơ kết thúc của ${m?.hoTen}`}
                            onClick={() => guardUnsaved(() => startEdit(k))}
                          />
                          <DeleteButton
                            iconOnly
                            what={`hồ sơ kết thúc của ${m?.hoTen}`}
                            consequence="Thành viên trở lại trạng thái Còn sống và lễ giỗ đã tạo bị xóa theo, không lấy lại được. Người đã có phiếu chi phúng viếng thì phải xóa phiếu chi trước."
                            onConfirm={() => void handleDelete(k)}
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
