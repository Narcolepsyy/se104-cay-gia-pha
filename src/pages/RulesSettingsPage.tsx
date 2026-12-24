import React, { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Printer, Save, ShieldAlert, X } from 'lucide-react';
import { type CatalogKey, useGenealogy } from '../store/GenealogyContext';
import { formatVND } from '../utils/format';
import { deleteCatalogApi, fetchSettingsApi, saveCatalogApi, updateParamsApi } from '../services/settingsApi';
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

const CATALOG_TABS: Array<{ key: CatalogKey; label: string }> = [
  { key: 'loaiThanhTich', label: 'Loại thành tích & Định mức thưởng' },
  { key: 'queQuan', label: 'Quê quán' },
  { key: 'ngheNghiep', label: 'Nghề nghiệp' },
  { key: 'loaiQuanHe', label: 'Loại quan hệ' },
  { key: 'nguyenNhanMat', label: 'Nguyên nhân mất' },
  { key: 'diaDiemMaiTang', label: 'Địa điểm mai táng' },
  { key: 'mocTuoiMungTho', label: 'Mốc tuổi mừng thọ' },
  { key: 'loaiThuChi', label: 'Nội dung Thu / Lý do Chi' },
];

export const RulesSettingsPage: React.FC = () => {
  const {
    db,
    theme,
    soNgayNhacGio,
    dinhMucPhungVieng,
    replaceSettingsLocal,
  } = useGenealogy();
  const isLight = theme === 'light';

  const [activeCatalog, setActiveCatalog] = useState<CatalogKey>('loaiThanhTich');

  // Dedicated "Add New" bar state
  const [newName, setNewName] = useState('');
  const [newExtraNumber, setNewExtraNumber] = useState<string>('1000000');
  const [newExtraPhanLoai, setNewExtraPhanLoai] = useState<'Thu' | 'Chi'>('Thu');

  // True In-Row Inline Edit state
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editRowName, setEditRowName] = useState('');
  const [editRowNumber, setEditRowNumber] = useState('');
  const [editRowPhanLoai, setEditRowPhanLoai] = useState<'Thu' | 'Chi'>('Thu');

  const [nhacGioInput, setNhacGioInput] = useState(String(soNgayNhacGio));
  const [phungViengInput, setPhungViengInput] = useState(String(dinhMucPhungVieng));

  const [maxTreesInput, setMaxTreesInput] = useState(
    String(db.thamSo.find((t) => t.tenThamSo === 'SoCayGiaPhaToiDa')?.giaTri ?? 20)
  );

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

  const hasExtraCol = ['loaiThanhTich', 'mocTuoiMungTho', 'loaiThuChi'].includes(activeCatalog);

  const buildPayload = (
    id: string,
    name: string,
    numStr: string,
    phanLoai: 'Thu' | 'Chi'
  ): Record<string, unknown> => {
    if (activeCatalog === 'loaiQuanHe') return { maLoaiQuanHe: id, tenLoaiQuanHe: name };
    if (activeCatalog === 'queQuan') return { maQueQuan: id, tenQueQuan: name };
    if (activeCatalog === 'ngheNghiep') return { maNgheNghiep: id, tenNgheNghiep: name };
    if (activeCatalog === 'loaiThanhTich') {
      return {
        maLoaiThanhTich: id,
        tenLoaiThanhTich: name,
        dinhMucKhenThuong: Math.max(0, Number(numStr) || 0),
      };
    }
    if (activeCatalog === 'nguyenNhanMat') return { maNguyenNhan: id, tenNguyenNhan: name };
    if (activeCatalog === 'diaDiemMaiTang') return { maDiaDiem: id, tenDiaDiem: name };
    if (activeCatalog === 'mocTuoiMungTho') {
      return {
        maMocTuoi: id,
        tuoiMungTho: Number(numStr) || 0,
        danhHieuMungTho: name,
      };
    }
    return {
      maLoaiThuChi: id,
      tenLoaiThuChi: name,
      phanLoai,
    };
  };

  const handleSelectCatalog = (key: CatalogKey) => {
    setActiveCatalog(key);
    setEditingRowId(null);
    setNewName('');
    setNewExtraNumber(key === 'mocTuoiMungTho' ? '75' : '1000000');
    setNewExtraPhanLoai('Thu');
    setFeedback(null);
  };

  const handleAddNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveCatalogApi(
      activeCatalog,
      buildPayload('', newName, newExtraNumber, newExtraPhanLoai)
    );
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) {
      await refreshSettings();
      setNewName('');
      setNewExtraNumber(activeCatalog === 'mocTuoiMungTho' ? '75' : '1000000');
    }
  };

  const startInlineEdit = (row: {
    id: string;
    name: string;
    rawExtra?: string | number;
  }) => {
    setEditingRowId(row.id);
    setEditRowName(row.name);
    if (activeCatalog === 'loaiThuChi') {
      setEditRowPhanLoai((row.rawExtra as 'Thu' | 'Chi') || 'Thu');
    } else if (row.rawExtra !== undefined) {
      setEditRowNumber(String(row.rawExtra));
    }
  };

  const cancelInlineEdit = () => {
    setEditingRowId(null);
  };

  const commitInlineEdit = async (id: string) => {
    const res = await saveCatalogApi(
      activeCatalog,
      buildPayload(id, editRowName, editRowNumber, editRowPhanLoai)
    );
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) {
      await refreshSettings();
      setEditingRowId(null);
    }
  };

  const handleRowKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitInlineEdit(id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelInlineEdit();
    }
  };

  const handleSaveThamSo = async (e: React.FormEvent) => {
    e.preventDefault();
    const r2 = await updateParamsApi(Number(nhacGioInput), Number(phungViengInput), Number(maxTreesInput));
    if (r2.ok) await refreshSettings();
    setFeedback({
      type: r2.ok ? 'success' : 'error',
      message: r2.ok
        ? 'Đã cập nhật toàn bộ tham số hệ thống và áp dụng ngay lập tức.'
        : r2.message,
    });
  };

  const rows: Array<{ id: string; name: string; extra?: string; rawExtra?: string | number }> = (() => {
    if (activeCatalog === 'loaiQuanHe')
      return db.loaiQuanHe.map((x) => ({ id: x.maLoaiQuanHe, name: x.tenLoaiQuanHe }));
    if (activeCatalog === 'queQuan')
      return db.queQuan.map((x) => ({ id: x.maQueQuan, name: x.tenQueQuan }));
    if (activeCatalog === 'ngheNghiep')
      return db.ngheNghiep.map((x) => ({ id: x.maNgheNghiep, name: x.tenNgheNghiep }));
    if (activeCatalog === 'loaiThanhTich')
      return db.loaiThanhTich.map((x) => ({
        id: x.maLoaiThanhTich,
        name: x.tenLoaiThanhTich,
        extra: formatVND(x.dinhMucKhenThuong),
        rawExtra: x.dinhMucKhenThuong,
      }));
    if (activeCatalog === 'nguyenNhanMat')
      return db.nguyenNhanMat.map((x) => ({ id: x.maNguyenNhan, name: x.tenNguyenNhan }));
    if (activeCatalog === 'diaDiemMaiTang')
      return db.diaDiemMaiTang.map((x) => ({ id: x.maDiaDiem, name: x.tenDiaDiem }));
    if (activeCatalog === 'mocTuoiMungTho')
      return db.mocTuoiMungTho.map((x) => ({
        id: x.maMocTuoi,
        name: x.danhHieuMungTho,
        extra: `${x.tuoiMungTho} tuổi`,
        rawExtra: x.tuoiMungTho,
      }));
    return db.loaiThuChi.map((x) => ({
      id: x.maLoaiThuChi,
      name: x.tenLoaiThuChi,
      extra: x.phanLoai,
      rawExtra: x.phanLoai,
    }));
  })();

  const activeMeta = CATALOG_TABS.find((t) => t.key === activeCatalog)!;

  return (
    <div>
      <section className="print-sheet hidden print:block">
        <h1 className="print-title">DANH MỤC {activeMeta.label.toUpperCase()}</h1>
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '10%' }}>STT</th>
              <th style={{ width: '20%' }}>Mã</th>
              <th>Giá trị</th>
              {hasExtraCol && <th>Quy định</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id}>
                <td style={{ textAlign: 'center' }}>{index + 1}</td>
                <td>{row.id}</td>
                <td>{row.name}</td>
                {hasExtraCol && <td>{row.extra}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="print:hidden">
      <PageHeader
        badge="Cấu hình hệ thống"
        title="Thiết Lập Danh Mục & Quy Định"
        subtitle="Quản lý linh hoạt các danh mục tra cứu, định mức khen thưởng – phúng viếng và thời hạn nhắc giỗ toàn hệ thống."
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

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <HeritageCard
          className="xl:col-span-8"
          title="Quản Lý Danh Mục Hệ Thống"
          subtitle="Chọn một danh mục bên dưới để thêm mới hoặc nhấn biểu tượng bút chì để chỉnh sửa trực tiếp ngay trên dòng."
          badge={activeMeta.label}
        >
          {/* Catalog Category Tabs */}
          <div className="mb-5 flex flex-wrap gap-2">
            {CATALOG_TABS.map((tab) => {
              const active = tab.key === activeCatalog;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelectCatalog(tab.key)}
                  className={`whitespace-nowrap rounded-[2px] border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'btn-solid-crimson border-[#E5C682]/70 bg-[#9B1F24] text-[#FFF8EB]'
                      : isLight
                        ? 'border-[#D1C0A1] bg-[#FFFDF8] text-[#4A3F34] hover:border-[#9A742B] hover:bg-[#F4ECE0] hover:text-[#1B1714]'
                        : 'border-[#C9A45C]/30 bg-[#1B1713] text-[#CFC4B2] hover:border-[#E5C682] hover:text-[#FAF4E6]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Dedicated Add-New Toolbar */}
          <form
            onSubmit={handleAddNew}
            className="mb-5 rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B]/85 p-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 min-w-0">
                <label className="heritage-label">
                  {activeCatalog === 'mocTuoiMungTho'
                    ? 'Thêm danh hiệu mừng thọ mới *'
                    : 'Thêm giá trị danh mục mới *'}
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nhập tên giá trị mới..."
                  className="heritage-input h-[40px]"
                />
              </div>

              {activeCatalog === 'loaiThanhTich' && (
                <div className="w-full sm:w-44 shrink-0">
                  <label className="heritage-label">Định mức thưởng (VND)</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={newExtraNumber}
                    onChange={(e) => setNewExtraNumber(e.target.value)}
                    className="heritage-input h-[40px]"
                  />
                </div>
              )}

              {activeCatalog === 'mocTuoiMungTho' && (
                <div className="w-full sm:w-36 shrink-0">
                  <label className="heritage-label">Số tuổi mừng thọ *</label>
                  <input
                    type="number"
                    min={1}
                    max={150}
                    required
                    value={newExtraNumber}
                    onChange={(e) => setNewExtraNumber(e.target.value)}
                    className="heritage-input h-[40px]"
                  />
                </div>
              )}

              {activeCatalog === 'loaiThuChi' && (
                <div className="w-full sm:w-32 shrink-0">
                  <label className="heritage-label">Phân loại</label>
                  <select
                    value={newExtraPhanLoai}
                    onChange={(e) => setNewExtraPhanLoai(e.target.value as 'Thu' | 'Chi')}
                    className="heritage-input h-[40px]"
                  >
                    <option value="Thu">Thu</option>
                    <option value="Chi">Chi</option>
                  </select>
                </div>
              )}

              <PrimaryButton
                type="submit"
                className="h-[40px] px-4 text-xs"
                icon={<Plus className="h-3.5 w-3.5" />}
              >
                Thêm mới
              </PrimaryButton>
            </div>
          </form>

          {/* Catalog Rows Table with True In-Place Inline Editing */}
          <div className="overflow-x-auto rounded-[2px] border border-[#C9A45C]/25">
            <table className="archival-table">
              <thead>
                <tr>
                  <th className="px-4 py-2.5 w-24">Mã</th>
                  <th className="px-4 py-2.5">Giá trị danh mục</th>
                  {hasExtraCol && (
                    <th className="px-4 py-2.5 text-right w-44">
                      {activeCatalog === 'loaiThanhTich'
                        ? 'Định mức thưởng'
                        : activeCatalog === 'mocTuoiMungTho'
                          ? 'Mốc tuổi'
                          : 'Phân loại'}
                    </th>
                  )}
                  <th className="px-4 py-2.5 text-right w-36">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isEditing = editingRowId === r.id;
                  return (
                    <tr
                      key={r.id}
                      className={
                        isEditing
                          ? isLight
                            ? 'bg-[#F8F0DC] shadow-[inset_3px_0_0_#9B1F24]'
                            : 'bg-[#241C12] shadow-[inset_3px_0_0_#E5C682]'
                          : ''
                      }
                    >
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#E5C682]">
                        {r.id}
                      </td>

                      <td className="px-4 py-2">
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={editRowName}
                            onChange={(e) => setEditRowName(e.target.value)}
                            onKeyDown={(e) => handleRowKeyDown(e, r.id)}
                            aria-label="Tên giá trị danh mục"
                            className="heritage-input h-8 py-1 text-sm"
                          />
                        ) : (
                          <span className="font-medium text-[#FAF4E6]">{r.name}</span>
                        )}
                      </td>

                      {hasExtraCol && (
                        <td className="px-4 py-2 text-right font-semibold text-[#7BD4C2]">
                          {isEditing ? (
                            activeCatalog === 'loaiThuChi' ? (
                              <select
                                value={editRowPhanLoai}
                                onChange={(e) => setEditRowPhanLoai(e.target.value as 'Thu' | 'Chi')}
                                onKeyDown={(e) => handleRowKeyDown(e, r.id)}
                                className="heritage-input h-8 py-1 text-xs"
                              >
                                <option value="Thu">Thu</option>
                                <option value="Chi">Chi</option>
                              </select>
                            ) : (
                              <input
                                type="number"
                                min={activeCatalog === 'mocTuoiMungTho' ? 1 : 0}
                                max={activeCatalog === 'mocTuoiMungTho' ? 150 : undefined}
                                step={activeCatalog === 'mocTuoiMungTho' ? 1 : 1000}
                                value={editRowNumber}
                                onChange={(e) => setEditRowNumber(e.target.value)}
                                onKeyDown={(e) => handleRowKeyDown(e, r.id)}
                                aria-label="Giá trị bổ sung"
                                className="heritage-input h-8 py-1 text-right text-sm"
                              />
                            )
                          ) : activeCatalog === 'loaiThuChi' ? (
                            <StatusBadge variant={r.extra === 'Thu' ? 'living' : 'crimson'}>
                              {r.extra}
                            </StatusBadge>
                          ) : (
                            r.extra
                          )}
                        </td>
                      )}

                      <td className="px-4 py-2 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <IconButton
                              type="button"
                              variant="confirm"
                              title="Lưu thay đổi (Enter)"
                              aria-label="Lưu thay đổi"
                              onClick={() => commitInlineEdit(r.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </IconButton>
                            <IconButton
                              type="button"
                              variant="neutral"
                              title="Hủy chỉnh sửa (Esc)"
                              aria-label="Hủy chỉnh sửa"
                              onClick={cancelInlineEdit}
                            >
                              <X className="h-3.5 w-3.5" />
                            </IconButton>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <IconButton
                              type="button"
                              variant="neutral"
                              title="Chỉnh sửa trực tiếp"
                              aria-label={`Chỉnh sửa ${r.name}`}
                              onClick={() => startInlineEdit(r)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </IconButton>
                            <InlineDeleteConfirm
                              title={`Xóa ${r.name}`}
                              onConfirm={async () => {
                                const res = await deleteCatalogApi(activeCatalog, r.id);
                                setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
                                if (res.ok) await refreshSettings();
                              }}
                            />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </HeritageCard>

        <div className="space-y-5 xl:col-span-4">
          <HeritageCard
            title="Tham Số Vận Hành"
            subtitle="Áp dụng đồng bộ cho lịch giỗ và phiếu chi quỹ"
          >
            <form onSubmit={handleSaveThamSo} className="space-y-4">
              <div>
                <label className="heritage-label">Số ngày nhắc trước ngày giỗ (ngày)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  required
                  value={nhacGioInput}
                  onChange={(e) => setNhacGioInput(e.target.value)}
                  className="heritage-input"
                />
                <p className="mt-1 text-xs text-[#9E907C]">
                  Hiển thị cảnh báo giỗ cận kề trên Phả đồ và Lịch sự kiện (mặc định 7 ngày).
                </p>
              </div>

              <div>
                <label className="heritage-label">Định mức chi phúng viếng tối đa (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  required
                  value={phungViengInput}
                  onChange={(e) => setPhungViengInput(e.target.value)}
                  className="heritage-input"
                />
                <p className="mt-1 text-xs text-[#9E907C]">
                  Phiếu chi phúng viếng không được vượt mức này:{' '}
                  <strong className="text-[#FAF4E6]">
                    {formatVND(Number(phungViengInput) || 0)}
                  </strong>
                  .
                </p>
              </div>

              <div>
                <label className="heritage-label" htmlFor="max-trees">
                  Số cây gia phả tối đa mỗi tài khoản
                </label>
                <input
                  id="max-trees"
                  type="number"
                  min={1}
                  max={1000}
                  required
                  value={maxTreesInput}
                  onChange={(e) => setMaxTreesInput(e.target.value)}
                  className="heritage-input"
                />
              </div>

              <PrimaryButton type="submit" className="w-full" icon={<Save className="h-4 w-4" />}>
                Lưu tham số hệ thống
              </PrimaryButton>
            </form>
          </HeritageCard>

          <HeritageCard title="Nguyên Tắc Bảo Toàn Dữ Liệu">
            <div className="space-y-3 text-xs leading-relaxed">
              <div
                className={`flex items-start gap-2.5 rounded-[2px] border border-l-2 p-3.5 ${
                  isLight
                    ? 'border-[#DFBC7A] border-l-[#B37510] bg-[#FDF5E2] text-[#5C3A06]'
                    : 'border-[#D69838]/40 border-l-[#E5A93C] bg-[#291F0F]/90 text-[#F3D79B]'
                }`}
              >
                <ShieldAlert
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    isLight ? 'text-[#B37510]' : 'text-[#E5A93C]'
                  }`}
                />
                <span>
                  <strong className={isLight ? 'text-[#3A2202]' : 'text-[#FFF4DC]'}>
                    Kiểm soát cân đối quỹ cố định:
                  </strong>{' '}
                  Số tiền xuất chi quỹ dòng họ <em>không bao giờ</em> được vượt quá số dư quỹ hiện
                  tại nhằm bảo đảm minh bạch tài chính.
                </span>
              </div>
              <p className={isLight ? 'text-[#4F453B]' : 'text-[#BFB3A0]'}>
                <strong className={isLight ? 'text-[#1B1714]' : 'text-[#FAF4E6]'}>
                  Bảo vệ dữ liệu lịch sử:
                </strong>{' '}
                Các mục danh mục đã gắn với hồ sơ thành viên, thành tích, kết thúc hoặc phiếu thu
                chi sẽ không thể xóa trực tiếp; bạn vẫn có thể cập nhật tên hiển thị bất kỳ lúc nào.
              </p>
            </div>
          </HeritageCard>
        </div>
      </div>
      </div>
    </div>
  );
};
