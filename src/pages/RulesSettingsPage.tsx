import React, { useEffect, useRef, useState } from 'react';
import { type CatalogKey, useGenealogy } from '../store/GenealogyContext';
import type { ThamSo } from '../types/models';
import { formatDateVN, formatVND } from '../utils/format';
import { focusFirstField, revealForm } from '../utils/revealForm';
import { guardUnsaved } from '../utils/unsaved';
import { useUnsaved } from '../hooks/useUnsaved';
import { PrintSheet } from '../components/ui/PrintSheet';
import {
  checkInteger,
  checkMoney,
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
import { DeleteButton } from '../components/ui/Dialog';
import { Field, HeritageForm, MoneyField } from '../components/ui/Field';
import {
  FeedbackBanner,
  FieldGroup,
  HeritageCard,
  PageHeader,
  StatusBadge,
} from '../components/ui/Primitives';
import { EditButton, FormActions, PrintButton } from '../components/ui/actions';

/** Khớp với MAX_QUOTA_AMOUNT ở backend/src/utils/money.ts */
const MAX_QUOTA = 2_000_000_000;

interface CatalogExtra {
  column: string;
  label: string;
  money?: boolean;
  /** Không có giới hạn số nghĩa là cột chọn Thu hoặc Chi. */
  range?: { min: number; max: number };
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
    label: 'Loại thành tích và định mức thưởng',
    idColumn: 'maLoaiThanhTich',
    nameColumn: 'tenLoaiThanhTich',
    nameLabel: 'Tên loại thành tích',
    extra: {
      column: 'dinhMucKhenThuong',
      label: 'Định mức thưởng (đ)',
      money: true,
      range: { min: 0, max: MAX_QUOTA },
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
    label: 'Nội dung thu, lý do chi',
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
    if (!extra.range) checks[extra.column] = requireChoice(draft.extra, label);
    else if (extra.money) checks[extra.column] = checkMoney(draft.extra, label, extra.range);
    else checks[extra.column] = checkInteger(draft.extra, label, extra.range);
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

/** Ô nhập số có nhãn, tách hàng nghìn khi là số tiền. */
const NumberField: React.FC<
  Omit<React.ComponentProps<typeof Field>, 'children'> & {
    money: boolean;
    range: { min: number; max: number };
    value: string;
    onChange: (value: string) => void;
    inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  }
> = ({ money, range, value, onChange, inputProps, ...field }) =>
  money ? (
    <MoneyField {...field} inputProps={inputProps} value={value} onChange={onChange} />
  ) : (
    <Field {...field}>
      <input
        {...inputProps}
        type="number"
        min={range.min}
        max={range.max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="heritage-input"
      />
    </Field>
  );

const formatParam = (param: ThamSo, value: number) =>
  param.donVi === 'đ' ? formatVND(value) : `${value.toLocaleString('vi-VN')} ${param.donVi}`;

/** Hàng tiêu đề và các hàng tham số dùng chung cột */
const PARAM_COLUMNS = 'gap-x-5 gap-y-2 px-5 py-3 md:grid-cols-[1.8fr_1fr_1.2fr_1.3fr]';

/** Các tham số trong một form: ô để trống nghĩa là giữ nguyên giá trị hiện tại. */
const ParamsForm: React.FC<{
  onSubmit: () => void;
  onSaved: (params: ThamSo[], message: string) => void;
  onFailed: (message: string) => void;
}> = ({ onSubmit, onSaved, onFailed }) => {
  const { db } = useGenealogy();
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const unsaved = useUnsaved<HTMLFormElement>(Object.entries(values).filter(([, value]) => value));

  const reset = () => {
    setValues({});
    setErrors({});
    unsaved.settle();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    onSubmit();
    const changed = db.thamSo.filter((param) => values[param.tenThamSo]);
    const problems =
      changed.length === 0
        ? { [db.thamSo[0].tenThamSo]: 'Vui lòng nhập giá trị mới cho ít nhất một tham số.' }
        : collectErrors(
            Object.fromEntries(
              changed.map((param) => {
                const value = values[param.tenThamSo];
                const range = { min: param.toiThieu, max: param.toiDa };
                const problem =
                  (param.donVi === 'đ'
                    ? checkMoney(value, 'giá trị mới', range)
                    : checkInteger(value, 'giá trị mới', {
                        ...range,
                        format: (n) => formatParam(param, n),
                      })) ??
                  (Number(value) === param.giaTri
                    ? 'Giá trị mới đang trùng với giá trị hiện tại.'
                    : undefined);
                return [param.tenThamSo, problem];
              })
            )
          );
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;

    setSaving(true);
    const res = await updateParamsApi(
      Object.fromEntries(changed.map((param) => [param.tenThamSo, Number(values[param.tenThamSo])]))
    );
    setSaving(false);
    if (res.ok && res.data) {
      const summary = changed.map(
        (param) => `“${param.nhan}” thành ${formatParam(param, Number(values[param.tenThamSo]))}`
      );
      reset();
      onSaved(res.data, `Đã đổi ${summary.join('; ')}, áp dụng từ hôm nay.`);
      return;
    }
    setErrors(res.fieldErrors ?? {});
    if (!res.fieldErrors) onFailed(res.message);
  };

  return (
    <HeritageForm errors={errors} unsaved={unsaved} onSubmit={handleSubmit}>
      <div
        className={`${PARAM_COLUMNS} hidden bg-raised text-sm font-semibold text-strong md:grid`}
      >
        <div>Tham số</div>
        <div>Hiện tại</div>
        <div>Áp dụng từ</div>
        <div>Giá trị mới</div>
      </div>
      <div className="divide-y divide-line">
        {db.thamSo.map((param) => (
          <div key={param.tenThamSo} className={`${PARAM_COLUMNS} grid grid-cols-2 md:items-start`}>
            <div className="max-md:col-span-2">
              <div className="text-sm font-semibold text-strong">{param.nhan}</div>
            </div>
            <div>
              <div className="text-sm text-muted md:hidden">Hiện tại</div>
              <div className="text-base font-bold tabular-nums text-strong">
                {formatParam(param, param.giaTri)}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted md:hidden">Áp dụng từ</div>
              <div className="text-sm font-semibold text-strong">
                {formatDateVN(param.ngayApDung)}
              </div>
              {param.giaTriCu !== null && (
                <p className="field-hint">
                  Trước đó: {formatParam(param, param.giaTriCu)}
                  {param.nguoiCapNhat && `, người sửa: ${param.nguoiCapNhat}`}
                </p>
              )}
            </div>
            <NumberField
              className="max-md:col-span-2 md:[&_.heritage-label]:sr-only"
              label={`Giá trị mới (${param.donVi})`}
              error={errors[param.tenThamSo]}
              hint={`${param.toiThieu} – ${formatParam(param, param.toiDa)}`}
              inputProps={{ 'aria-label': `${param.nhan}: giá trị mới` }}
              money={param.donVi === 'đ'}
              range={{ min: param.toiThieu, max: param.toiDa }}
              value={values[param.tenThamSo] ?? ''}
              onChange={(value) => setValues((prev) => ({ ...prev, [param.tenThamSo]: value }))}
            />
          </div>
        ))}
      </div>
      <div className="px-5 pb-4">
        <FormActions
          onCancel={reset}
          saving={saving}
          note={<p className="field-hint !mt-0">Để trống ô giá trị mới nếu giữ nguyên.</p>}
        />
      </div>
    </HeritageForm>
  );
};

export const RulesSettingsPage: React.FC = () => {
  const { db, replaceSettingsLocal } = useGenealogy();

  const [activeKey, setActiveKey] = useState<CatalogKey>('loaiThanhTich');
  const catalog = CATALOGS.find((c) => c.key === activeKey)!;
  const { extra } = catalog;

  const [draft, setDraft] = useState<RowDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const formRef = useRef<HTMLDivElement>(null);
  const unsaved = useUnsaved<HTMLFormElement>(draft);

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

  const resetForm = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setErrors({});
    unsaved.settle();
  };

  const handleSelectCatalog = (key: CatalogKey) =>
    guardUnsaved(() => {
      setActiveKey(key);
      resetForm();
      setFeedback(null);
    }, unsaved.ref.current);

  const startEdit = (row: (typeof rows)[number]) =>
    guardUnsaved(() => {
      setEditingId(row.id);
      setDraft({ name: row.name, extra: String(row.extra) });
      setErrors({});
      setFeedback(null);
      unsaved.settle();
      revealForm(formRef.current);
    }, unsaved.ref.current);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFeedback(null);
    const problems = checkDraft(catalog, draft);
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    setSaving(true);
    const res = await saveCatalogApi(activeKey, toPayload(catalog, draft), editingId ?? undefined);
    setSaving(false);
    if (!res.ok) {
      setErrors(res.fieldErrors ?? {});
      if (!res.fieldErrors) setFeedback({ type: 'error', message: res.message });
      return;
    }
    await refreshSettings();
    resetForm();
    focusFirstField(formRef.current);
    setFeedback({ type: 'success', message: res.message });
  };

  const handleDelete = async (id: string) => {
    setFeedback(null);
    const res = await deleteCatalogApi(activeKey, id);
    if (res.ok) {
      await refreshSettings();
      if (editingId === id) resetForm();
    }
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
  };

  return (
    <div>
      <PrintSheet
        title={`DANH MỤC ${catalog.label.toLocaleUpperCase('vi')}`}
        subtitle="Dùng chung cho mọi cây gia phả"
      >
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '10%' }}>STT</th>
              <th style={{ width: '20%' }}>Mã</th>
              <th>{catalog.nameLabel}</th>
              {extra && <th>{extra.label}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id}>
                <td style={{ textAlign: 'center' }}>{index + 1}</td>
                <td>{row.id}</td>
                <td>{row.name}</td>
                {extra && <td className="print-money">{extra.format(row.extra)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </PrintSheet>
      <PageHeader
        title="Danh mục và quy định"
        actions={<PrintButton title="In danh mục đang chọn" onClick={() => window.print()} />}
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
          title="Tham số vận hành"
          help="Giá trị mới có hiệu lực từ ngày lưu. Phiếu và hồ sơ đã lập trước đó không bị tính lại."
          bodyClassName="p-0"
        >
          <ParamsForm
            onSubmit={() => setFeedback(null)}
            onSaved={(thamSo, message) => {
              replaceSettingsLocal({ thamSo });
              setFeedback({ type: 'success', message });
            }}
            onFailed={(message) => setFeedback({ type: 'error', message })}
          />
        </HeritageCard>

        <HeritageCard
          title="Danh mục"
          help="Mục đã được hồ sơ, thành tích hoặc phiếu thu chi sử dụng thì không xóa được, nhưng vẫn đổi được tên."
        >
          <div className="mb-4 flex flex-wrap gap-2">
            {CATALOGS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={tab.key === activeKey}
                onClick={() => handleSelectCatalog(tab.key)}
                className={`frame px-3 py-1.5 text-sm font-semibold ${
                  tab.key === activeKey
                    ? 'frame-fill bg-action-fill text-on-fill'
                    : 'frame-line-strong bg-field text-normal hover:frame-line-strong hover:bg-raised hover:text-strong'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div ref={formRef} className="mb-5 scroll-mt-20">
            <HeritageForm errors={errors} unsaved={unsaved} onSubmit={handleSubmit}>
              <FieldGroup
                title={
                  editingId
                    ? `Sửa mục ${editingId} của danh mục ${catalog.label}`
                    : `Thêm mục vào danh mục ${catalog.label}`
                }
                className="space-y-4"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <Field
                    className="min-w-0 flex-1"
                    label={catalog.nameLabel}
                    required
                    error={errors[catalog.nameColumn]}
                  >
                    <input
                      type="text"
                      maxLength={100}
                      value={draft.name}
                      onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                      className="heritage-input"
                    />
                  </Field>
                  {extra?.range && (
                    <NumberField
                      className="w-full shrink-0 sm:w-52"
                      label={extra.label}
                      required
                      error={errors[extra.column]}
                      money={extra.money ?? false}
                      range={extra.range}
                      value={draft.extra}
                      onChange={(value) => setDraft((d) => ({ ...d, extra: value }))}
                    />
                  )}
                  {extra && !extra.range && (
                    <Field
                      className="w-full shrink-0 sm:w-52"
                      label={extra.label}
                      required
                      error={errors[extra.column]}
                    >
                      <select
                        value={draft.extra}
                        onChange={(e) => setDraft((d) => ({ ...d, extra: e.target.value }))}
                        className="heritage-input"
                      >
                        <option value="">— Chọn —</option>
                        <option value="Thu">Thu</option>
                        <option value="Chi">Chi</option>
                      </select>
                    </Field>
                  )}
                </div>
                <FormActions onCancel={resetForm} saving={saving} />
              </FieldGroup>
            </HeritageForm>
          </div>

          <div className="table-scroll rounded-control border border-line">
            <table className="archival-table">
              <thead>
                <tr>
                  <th className="w-24">Mã</th>
                  <th>{catalog.nameLabel}</th>
                  {extra && (
                    <th className={extra.range ? 'w-52 text-right' : 'w-52'}>{extra.label}</th>
                  )}
                  <th className="w-36 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="font-semibold text-muted">{row.id}</td>
                    <td className="cell-text font-medium text-strong">{row.name}</td>
                    {extra && (
                      <td
                        className={
                          extra.range
                            ? 'whitespace-nowrap text-right font-semibold text-strong'
                            : ''
                        }
                      >
                        {extra.range ? (
                          extra.format(row.extra)
                        ) : (
                          <StatusBadge variant={row.extra === 'Thu' ? 'success' : 'neutral'}>
                            {row.extra}
                          </StatusBadge>
                        )}
                      </td>
                    )}
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <EditButton
                          iconOnly
                          what={`mục ${row.name}`}
                          onClick={() => startEdit(row)}
                        />
                        <DeleteButton
                          iconOnly
                          what={`mục ${row.id}, ${row.name}`}
                          consequence={`Mục này bị xóa khỏi danh mục “${catalog.label}” của mọi cây gia phả, không lấy lại được. Mục đang được dùng trong hồ sơ hoặc phiếu thì không xóa được.`}
                          onConfirm={() => void handleDelete(row.id)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </HeritageCard>
      </div>
    </div>
  );
};
