import React, { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Printer, Save, ShieldAlert, X } from 'lucide-react';
import { type CatalogKey, useGenealogy } from '../store/GenealogyContext';
import type { ThamSo } from '../types/models';
import { formatDateVN, formatVND } from '../utils/format';
import {
  checkInteger,
  collectErrors,
  requireChoice,
  requireText,
  type FieldErrors,
} from '../utils/validate';
import {
  deleteCatalogApi,
  fetchSettingsApi,
  saveCatalogApi,
  updateParamsApi,
} from '../services/settingsApi';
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

/** Khớp với MAX_QUOTA_AMOUNT ở backend/src/utils/money.ts */
const MAX_QUOTA = 2_000_000_000;

interface CatalogExtra {
  column: string;
  label: string;
  /** Không có giới hạn số nghĩa là cột chọn Thu hoặc Chi. */
  range?: { min: number; max: number; format?: (n: number) => string };
  format: (value: string | number) => string;
}

interface CatalogMeta {
  key: CatalogKey;
  label: string;
  idColumn: string;
  nameColumn: string;
  nameLabel: string;
  extra?: CatalogExtra;
}

const CATALOGS: CatalogMeta[] = [
  {
    key: 'loaiThanhTich',
    label: 'Loại thành tích & Định mức thưởng',
    idColumn: 'maLoaiThanhTich',
    nameColumn: 'tenLoaiThanhTich',
    nameLabel: 'Tên loại thành tích',
    extra: {
      column: 'dinhMucKhenThuong',
      label: 'Định mức thưởng (đ)',
      range: { min: 0, max: MAX_QUOTA, format: formatVND },
      format: (value) => formatVND(Number(value)),
    },
  },
  {
    key: 'queQuan',
    label: 'Quê quán',
    idColumn: 'maQueQuan',
    nameColumn: 'tenQueQuan',
    nameLabel: 'Tên quê quán',
  },
  {
    key: 'ngheNghiep',
    label: 'Nghề nghiệp',
    idColumn: 'maNgheNghiep',
    nameColumn: 'tenNgheNghiep',
    nameLabel: 'Tên nghề nghiệp',
  },
  {
    key: 'loaiQuanHe',
    label: 'Loại quan hệ',
    idColumn: 'maLoaiQuanHe',
    nameColumn: 'tenLoaiQuanHe',
    nameLabel: 'Tên loại quan hệ',
  },
  {
    key: 'nguyenNhanMat',
    label: 'Nguyên nhân mất',
    idColumn: 'maNguyenNhan',
    nameColumn: 'tenNguyenNhan',
    nameLabel: 'Tên nguyên nhân',
  },
  {
    key: 'diaDiemMaiTang',
    label: 'Địa điểm mai táng',
    idColumn: 'maDiaDiem',
    nameColumn: 'tenDiaDiem',
    nameLabel: 'Tên địa điểm',
  },
  {
    key: 'mocTuoiMungTho',
    label: 'Mốc tuổi mừng thọ',
    idColumn: 'maMocTuoi',
    nameColumn: 'danhHieuMungTho',
    nameLabel: 'Danh hiệu mừng thọ',
    extra: {
      column: 'tuoiMungTho',
      label: 'Mốc tuổi',
      range: { min: 1, max: 150 },
      format: (value) => `${value} tuổi`,
    },
  },
  {
    key: 'loaiThuChi',
    label: 'Nội dung Thu / Lý do Chi',
    idColumn: 'maLoaiThuChi',
    nameColumn: 'tenLoaiThuChi',
    nameLabel: 'Tên khoản thu hoặc chi',
    extra: { column: 'phanLoai', label: 'Phân loại', format: String },
  },
];

interface RowDraft {
  name: string;
  extra: string;
}

const EMPTY_DRAFT: RowDraft = { name: '', extra: '' };

function checkDraft({ nameColumn, nameLabel, extra }: CatalogMeta, draft: RowDraft): FieldErrors {
  const lowerFirst = (text: string) => text.charAt(0).toLocaleLowerCase('vi') + text.slice(1);
  const checks: Record<string, string | undefined> = {
    [nameColumn]: requireText(draft.name, lowerFirst(nameLabel)),
  };
  if (extra) {
    const label = lowerFirst(extra.label.replace(' (đ)', ''));
    checks[extra.column] = extra.range
      ? checkInteger(draft.extra, label, extra.range)
      : requireChoice(draft.extra, label);
  }
  return collectErrors(checks);
}

const toPayload = (
  { nameColumn, extra }: CatalogMeta,
  draft: RowDraft
): Record<string, unknown> => ({
  [nameColumn]: draft.name.trim(),
  ...(extra && { [extra.column]: extra.range ? Number(draft.extra) : draft.extra }),
});

/** Ô nhập cột phụ của danh mục: số (định mức, mốc tuổi) hoặc phân loại Thu/Chi. */
const ExtraInput: React.FC<
  { extra: CatalogExtra; value: string; onChange: (value: string) => void } & Pick<
    React.InputHTMLAttributes<HTMLElement>,
    | 'id'
    | 'className'
    | 'onKeyDown'
    | 'aria-label'
    | 'aria-invalid'
    | 'aria-describedby'
    | 'aria-required'
  >
> = ({ extra, value, onChange, className = '', ...props }) =>
  extra.range ? (
    <input
      {...props}
      type="number"
      min={extra.range.min}
      max={extra.range.max}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`heritage-input ${className}`}
    />
  ) : (
    <select
      {...props}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`heritage-input ${className}`}
    >
      <option value="">— Chọn —</option>
      <option value="Thu">Thu</option>
      <option value="Chi">Chi</option>
    </select>
  );

const formatParam = (param: ThamSo, value: number) =>
  param.donVi === 'đ' ? formatVND(value) : `${value.toLocaleString('vi-VN')} ${param.donVi}`;

/** Một tham số: giá trị đang áp dụng, ngày áp dụng và ô nhập giá trị mới tách riêng. */
const ParamRow: React.FC<{
  param: ThamSo;
  onSubmit: () => void;
  onSaved: (params: ThamSo[], message: string) => void;
  onFailed: (message: string) => void;
}> = ({ param, onSubmit, onSaved, onFailed }) => {
  const [value, setValue] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    onSubmit();
    const problem =
      checkInteger(value, 'giá trị mới', {
        min: param.toiThieu,
        max: param.toiDa,
        format: (n) => formatParam(param, n),
      }) ??
      (Number(value) === param.giaTri ? 'Giá trị mới đang trùng với giá trị hiện tại.' : undefined);
    setErrors(collectErrors({ value: problem }));
    if (problem) return;

    setSaving(true);
    const res = await updateParamsApi({ [param.tenThamSo]: Number(value) });
    setSaving(false);
    if (res.ok && res.data) {
      setValue('');
      onSaved(
        res.data,
        `Đã đổi "${param.nhan}" thành ${formatParam(param, Number(value))}, áp dụng từ hôm nay.`
      );
      return;
    }
    const serverError = res.fieldErrors?.[param.tenThamSo];
    if (serverError) setErrors({ value: serverError });
    else onFailed(res.message);
  };

  return (
    <HeritageForm
      errors={errors}
      onSubmit={handleSubmit}
      aria-label={param.nhan}
      className="grid grid-cols-1 gap-x-5 gap-y-3 px-5 py-4 md:grid-cols-[1.7fr_1fr_1fr_1.8fr] md:items-start"
    >
      <div>
        <div className="font-semibold text-[#FAF4E6]">{param.nhan}</div>
        <p className="field-hint">{param.moTa}</p>
      </div>
      <div>
        <div className="heritage-label">Giá trị hiện tại</div>
        <div className="font-heritage text-lg font-bold text-[#7BD4C2]">
          {formatParam(param, param.giaTri)}
        </div>
      </div>
      <div>
        <div className="heritage-label">Ngày áp dụng</div>
        <div className="font-semibold text-[#FAF4E6]">{formatDateVN(param.ngayApDung)}</div>
        {param.giaTriCu !== null && (
          <p className="field-hint">
            Trước đó: {formatParam(param, param.giaTriCu)}
            {param.nguoiCapNhat && ` · Người sửa: ${param.nguoiCapNhat}`}
          </p>
        )}
      </div>
      <div className="flex items-start gap-2">
        <Field
          className="min-w-0 flex-1"
          label={`Giá trị mới (${param.donVi})`}
          required
          error={errors.value}
          hint={`Từ ${formatParam(param, param.toiThieu)} đến ${formatParam(param, param.toiDa)}`}
        >
          <input
            type="number"
            min={param.toiThieu}
            max={param.toiDa}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="heritage-input"
          />
        </Field>
        <PrimaryButton
          type="submit"
          saving={saving}
          className="mt-[1.6rem]"
          icon={<Save className="h-4 w-4" />}
          aria-label={`Lưu ${param.nhan}`}
        >
          Lưu
        </PrimaryButton>
      </div>
    </HeritageForm>
  );
};

export const RulesSettingsPage: React.FC = () => {
  const { db, theme, replaceSettingsLocal } = useGenealogy();
  const isLight = theme === 'light';

  const [activeKey, setActiveKey] = useState<CatalogKey>('loaiThanhTich');
  const catalog = CATALOGS.find((c) => c.key === activeKey)!;
  const { extra } = catalog;

  const [newDraft, setNewDraft] = useState<RowDraft>(EMPTY_DRAFT);
  const [newErrors, setNewErrors] = useState<FieldErrors>({});
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<RowDraft>(EMPTY_DRAFT);
  const [editErrors, setEditErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState<'new' | 'edit' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const refreshSettings = async (signal?: AbortSignal) => {
    const result = await fetchSettingsApi(signal);
    if (result.ok && result.data) replaceSettingsLocal(result.data);
    else if (!result.aborted) setFeedback({ type: 'error', message: result.message });
  };
  useEffect(() => {
    const controller = new AbortController();
    void refreshSettings(controller.signal);
    return () => controller.abort();
  }, []);

  const rows = (db[activeKey] as unknown as Array<Record<string, string | number>>).map((row) => ({
    id: String(row[catalog.idColumn]),
    name: String(row[catalog.nameColumn]),
    extra: extra ? row[extra.column] : '',
  }));

  const handleSelectCatalog = (key: CatalogKey) => {
    setActiveKey(key);
    setEditingRowId(null);
    setNewDraft(EMPTY_DRAFT);
    setNewErrors({});
    setFeedback(null);
  };

  /** Lưu một dòng mới (không có mã) hoặc sửa dòng có sẵn; trả về lỗi theo ô nếu máy chủ từ chối. */
  const saveRow = async (draft: RowDraft, id?: string): Promise<FieldErrors | null> => {
    setFeedback(null);
    const problems = checkDraft(catalog, draft);
    if (Object.keys(problems).length > 0) return problems;
    setSaving(id ? 'edit' : 'new');
    try {
      const res = await saveCatalogApi(activeKey, toPayload(catalog, draft), id);
      if (!res.ok) {
        if (!res.fieldErrors) setFeedback({ type: 'error', message: res.message });
        return res.fieldErrors ?? {};
      }
      await refreshSettings();
      setFeedback({ type: 'success', message: res.message });
      return null;
    } finally {
      setSaving(null);
    }
  };

  const handleAddNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const problems = await saveRow(newDraft);
    setNewErrors(problems ?? {});
    if (!problems) setNewDraft(EMPTY_DRAFT);
  };

  const startInlineEdit = (row: (typeof rows)[number]) => {
    setEditingRowId(row.id);
    setEditDraft({ name: row.name, extra: String(row.extra) });
    setEditErrors({});
  };

  const commitInlineEdit = async () => {
    if (saving || !editingRowId) return;
    const problems = await saveRow(editDraft, editingRowId);
    setEditErrors(problems ?? {});
    if (!problems) setEditingRowId(null);
  };

  const handleRowKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void commitInlineEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditingRowId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setFeedback(null);
    const res = await deleteCatalogApi(activeKey, id);
    if (res.ok) await refreshSettings();
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
  };

  return (
    <div>
      <section className="print-sheet hidden print:block">
        <h1 className="print-title">DANH MỤC {catalog.label.toUpperCase()}</h1>
        <p className="print-subtitle">Dùng chung cho mọi cây gia phả</p>
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '10%' }}>STT</th>
              <th style={{ width: '20%' }}>Mã</th>
              <th>Giá trị</th>
              {extra && <th>{extra.label}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id}>
                <td style={{ textAlign: 'center' }}>{index + 1}</td>
                <td>{row.id}</td>
                <td>{row.name}</td>
                {extra && <td>{extra.format(row.extra)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="print:hidden">
        <PageHeader
          badge="Cấu hình hệ thống"
          title="Thiết Lập Danh Mục & Quy Định"
          subtitle="Tham số vận hành, định mức khen thưởng và các danh mục dùng chung cho mọi cây gia phả."
          actions={
            <SecondaryButton icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              In danh mục
            </SecondaryButton>
          }
        />

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onClose={() => setFeedback(null)}
          />
        )}

        <div className="space-y-6">
          <HeritageCard
            title="Tham Số Vận Hành"
            subtitle="Giá trị mới có hiệu lực từ ngày lưu. Phiếu và hồ sơ đã lập trước đó không bị tính lại."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-[#C9A45C]/20">
              {db.thamSo.map((param) => (
                <ParamRow
                  key={param.tenThamSo}
                  param={param}
                  onSubmit={() => setFeedback(null)}
                  onSaved={(thamSo, message) => {
                    replaceSettingsLocal({ thamSo });
                    setFeedback({ type: 'success', message });
                  }}
                  onFailed={(message) => setFeedback({ type: 'error', message })}
                />
              ))}
            </div>
            <RequiredNote className="px-5 pb-4" />
          </HeritageCard>

          <HeritageCard
            title="Quản Lý Danh Mục"
            subtitle="Chọn một danh mục để thêm mục mới, hoặc bấm nút bút chì để sửa ngay trên dòng."
          >
            <div className="mb-5 flex flex-wrap gap-2">
              {CATALOGS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={tab.key === activeKey}
                  onClick={() => handleSelectCatalog(tab.key)}
                  className={`rounded-[2px] border px-3 py-1.5 text-xs font-semibold transition ${
                    tab.key === activeKey
                      ? 'btn-solid-crimson border-[#E5C682]/70 bg-[#9B1F24] text-[#FFF8EB]'
                      : isLight
                        ? 'border-[#D1C0A1] bg-[#FFFDF8] text-[#4A3F34] hover:border-[#9A742B] hover:bg-[#F4ECE0] hover:text-[#1B1714]'
                        : 'border-[#C9A45C]/30 bg-[#1B1713] text-[#CFC4B2] hover:border-[#E5C682] hover:text-[#FAF4E6]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <HeritageForm
              errors={newErrors}
              onSubmit={handleAddNew}
              className="mb-5 rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B]/85 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <Field
                  className="min-w-0 flex-1"
                  label={catalog.nameLabel}
                  required
                  error={newErrors[catalog.nameColumn]}
                >
                  <input
                    type="text"
                    maxLength={100}
                    value={newDraft.name}
                    onChange={(e) => setNewDraft((d) => ({ ...d, name: e.target.value }))}
                    className="heritage-input"
                  />
                </Field>
                {extra && (
                  <Field
                    className="w-full shrink-0 sm:w-52"
                    label={extra.label}
                    required
                    error={newErrors[extra.column]}
                  >
                    <ExtraInput
                      extra={extra}
                      value={newDraft.extra}
                      onChange={(value) => setNewDraft((d) => ({ ...d, extra: value }))}
                    />
                  </Field>
                )}
                <PrimaryButton
                  type="submit"
                  saving={saving === 'new'}
                  className="sm:mt-[1.6rem]"
                  icon={<Plus className="h-3.5 w-3.5" />}
                >
                  Thêm mới
                </PrimaryButton>
              </div>
              <RequiredNote className="mt-2" />
            </HeritageForm>

            <div className="overflow-x-auto rounded-[2px] border border-[#C9A45C]/25">
              <table className="archival-table">
                <thead>
                  <tr>
                    <th className="w-24 px-4 py-2.5">Mã</th>
                    <th className="px-4 py-2.5">{catalog.nameLabel}</th>
                    {extra && <th className="w-52 px-4 py-2.5 text-right">{extra.label}</th>}
                    <th className="w-36 px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) =>
                    row.id === editingRowId ? (
                      <tr
                        key={row.id}
                        className={
                          isLight
                            ? 'bg-[#F8F0DC] shadow-[inset_3px_0_0_#9B1F24]'
                            : 'bg-[#241C12] shadow-[inset_3px_0_0_#E5C682]'
                        }
                      >
                        <td className="px-4 py-2.5 align-top font-mono text-xs font-semibold text-[#E5C682]">
                          {row.id}
                        </td>
                        <td className="px-4 py-2 align-top">
                          <input
                            type="text"
                            autoFocus
                            maxLength={100}
                            value={editDraft.name}
                            onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                            onKeyDown={handleRowKeyDown}
                            aria-label={catalog.nameLabel}
                            aria-invalid={editErrors[catalog.nameColumn] ? true : undefined}
                            className="heritage-input min-w-[10rem] !py-1.5"
                          />
                          {editErrors[catalog.nameColumn] && (
                            <p className="field-error" role="alert">
                              {editErrors[catalog.nameColumn]}
                            </p>
                          )}
                        </td>
                        {extra && (
                          <td className="px-4 py-2 align-top">
                            <ExtraInput
                              extra={extra}
                              value={editDraft.extra}
                              onChange={(value) => setEditDraft((d) => ({ ...d, extra: value }))}
                              onKeyDown={handleRowKeyDown}
                              aria-label={extra.label}
                              aria-invalid={editErrors[extra.column] ? true : undefined}
                              className="min-w-[7rem] !py-1.5 text-right"
                            />
                            {editErrors[extra.column] && (
                              <p className="field-error" role="alert">
                                {editErrors[extra.column]}
                              </p>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-2 text-right align-top">
                          <div className="inline-flex items-center gap-1.5">
                            <IconButton
                              type="button"
                              variant="confirm"
                              title="Lưu thay đổi (Enter)"
                              aria-label="Lưu thay đổi"
                              disabled={saving === 'edit'}
                              onClick={() => void commitInlineEdit()}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </IconButton>
                            <IconButton
                              type="button"
                              title="Hủy chỉnh sửa (Esc)"
                              aria-label="Hủy chỉnh sửa"
                              onClick={() => setEditingRowId(null)}
                            >
                              <X className="h-3.5 w-3.5" />
                            </IconButton>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      <tr key={row.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#E5C682]">
                          {row.id}
                        </td>
                        <td className="cell-text px-4 py-2 font-medium text-[#FAF4E6]">
                          {row.name}
                        </td>
                        {extra && (
                          <td className="whitespace-nowrap px-4 py-2 text-right font-semibold text-[#7BD4C2]">
                            {extra.range ? (
                              extra.format(row.extra)
                            ) : (
                              <StatusBadge variant={row.extra === 'Thu' ? 'living' : 'crimson'}>
                                {row.extra}
                              </StatusBadge>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <IconButton
                              type="button"
                              title={`Sửa ${row.name}`}
                              aria-label={`Sửa ${row.name}`}
                              onClick={() => startInlineEdit(row)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </IconButton>
                            <InlineDeleteConfirm
                              title={`Xóa ${row.name}`}
                              onConfirm={() => void handleDelete(row.id)}
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </HeritageCard>

          <div
            className={`flex items-start gap-2.5 rounded-[2px] border border-l-2 p-3.5 text-xs leading-relaxed ${
              isLight
                ? 'border-[#DFBC7A] border-l-[#B37510] bg-[#FDF5E2] text-[#5C3A06]'
                : 'border-[#D69838]/40 border-l-[#E5A93C] bg-[#291F0F]/90 text-[#F3D79B]'
            }`}
          >
            <ShieldAlert
              className={`mt-0.5 h-4 w-4 shrink-0 ${isLight ? 'text-[#B37510]' : 'text-[#E5A93C]'}`}
            />
            <span>
              Mục danh mục đã được hồ sơ, thành tích hoặc phiếu thu chi sử dụng thì không xóa được,
              nhưng vẫn đổi được tên. Quỹ dòng họ không bao giờ được chi vượt số dư.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
