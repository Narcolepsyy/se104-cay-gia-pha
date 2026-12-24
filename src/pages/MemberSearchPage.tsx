import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  GitCompareArrows,
  Loader2,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { downloadCsv, formatDateVN } from '../utils/format';
import { originLabel } from '../utils/memberHistory';
import { isSpouseRelation } from '../utils/relations';
import { MemberProfileDrawer } from '../components/MemberProfileDrawer';
import { Field } from '../components/ui/Field';
import {
  fetchAllMembers,
  type MemberSearchItem,
  type MemberSearchParams,
  type SortField,
} from '../api/members';
import { useEntryState } from '../hooks/useEntryState';
import { useDebouncedValue, useMemberSearch } from '../hooks/useMemberSearch';
import {
  HeritageCard,
  PageHeader,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';

const DEBOUNCE_MS = 300;
const PAGE_SIZES = [20, 50, 100];
const SORT_OPTIONS: Array<{ value: SortField; label: string }> = [
  { value: 'doi', label: 'Đời → Ngày sinh' },
  { value: 'ngaySinh', label: 'Ngày sinh' },
  { value: 'hoTen', label: 'Họ tên' },
  { value: 'maThanhVien', label: 'Mã thành viên' },
];

const MAX_KEYWORD = 100;

/** Ô năm sinh để trống là không lọc; đã gõ thì phải đủ một năm hợp lệ. */
function checkYear(text: string): string | undefined {
  if (!text.trim() || (/^\d{4}$/.test(text) && Number(text) >= 1000)) return undefined;
  return 'Năm sinh phải gồm 4 chữ số, từ 1000 trở đi.';
}

export const MemberSearchPage: React.FC = () => {
  const { db, activeTree, treeMembers, navigate, canAccess } = useGenealogy();
  const treeId = activeTree?.maCayGiaPha;

  const [keyword, setKeyword] = useEntryState('tu-khoa', '');
  const [filterDoi, setFilterDoi] = useEntryState('doi', 'all');
  const [filterQueQuan, setFilterQueQuan] = useEntryState('que-quan', 'all');
  const [filterNgheNghiep, setFilterNgheNghiep] = useEntryState('nghe-nghiep', 'all');
  const [filterGioiTinh, setFilterGioiTinh] = useEntryState('gioi-tinh', 'all');
  const [filterTrangThai, setFilterTrangThai] = useEntryState('trang-thai', 'all');
  const [yearFromInput, setYearFromInput] = useEntryState('nam-tu', '');
  const [yearToInput, setYearToInput] = useEntryState('nam-den', '');
  const [sortBy, setSortBy] = useEntryState<SortField>('sap-xep', 'doi');
  const [sortDir, setSortDir] = useEntryState<'asc' | 'desc'>('chieu', 'asc');
  const [page, setPage] = useEntryState('trang', 1);
  const [pageSize, setPageSize] = useEntryState('so-dong', 20);

  const [printRows, setPrintRows] = useState<MemberSearchItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [openMemberId, setOpenMemberId] = useState<string | null>(null);
  const closeProfile = useCallback(() => setOpenMemberId(null), []);
  const [actionError, setActionError] = useState<string | null>(null);

  // Debounce các ô gõ tay để không gọi API sau mỗi phím.
  const debouncedKeyword = useDebouncedValue(keyword, DEBOUNCE_MS);
  const debouncedYearFrom = useDebouncedValue(yearFromInput, DEBOUNCE_MS);
  const debouncedYearTo = useDebouncedValue(yearToInput, DEBOUNCE_MS);

  const marriedInIds = useMemo(() => {
    const spouseRelations = new Set(
      db.loaiQuanHe.filter(isSpouseRelation).map((rel) => rel.maLoaiQuanHe)
    );
    return new Set(
      treeMembers
        .filter((m) => m.maLoaiQuanHe && spouseRelations.has(m.maLoaiQuanHe))
        .map((m) => m.maThanhVien)
    );
  }, [db.loaiQuanHe, treeMembers]);

  /** Cột Cha/Mẹ của BM3. */
  const parentsDisplay = (m: MemberSearchItem): string =>
    [m.tenCha, m.tenMe].filter(Boolean).join(' & ') ||
    originLabel(m, marriedInIds.has(m.maThanhVien));

  const maxDoi = useMemo(() => treeMembers.reduce((mx, m) => Math.max(mx, m.doi), 1), [treeMembers]);

  const keywordError =
    keyword.trim().length > MAX_KEYWORD ? `Từ khóa tối đa ${MAX_KEYWORD} ký tự.` : undefined;
  const yearFromError = checkYear(yearFromInput);
  const yearToError =
    checkYear(yearToInput) ??
    (yearFromInput && yearToInput && Number(yearFromInput) > Number(yearToInput)
      ? 'Năm sinh đến phải bằng hoặc sau năm sinh từ.'
      : undefined);
  const invalid = Boolean(keywordError ?? yearFromError ?? yearToError);
  // Ô đang có lỗi thì bảng không được giữ kết quả của lần tìm trước
  const settled =
    keyword === debouncedKeyword &&
    yearFromInput === debouncedYearFrom &&
    yearToInput === debouncedYearTo;

  // Bộ lọc + sắp xếp (không gồm phân trang) — dùng chung cho bảng, In và Xuất CSV.
  const filterParams = useMemo<MemberSearchParams>(() => {
    const p: MemberSearchParams = { sortBy, sortDir };
    const q = debouncedKeyword.trim();
    if (q) p.q = q;
    if (filterDoi !== 'all') p.doi = Number(filterDoi);
    if (filterGioiTinh === 'Nam' || filterGioiTinh === 'Nữ') p.gioiTinh = filterGioiTinh;
    if (filterTrangThai === 'Còn sống' || filterTrangThai === 'Đã mất') p.trangThai = filterTrangThai;
    if (filterQueQuan !== 'all') p.maQueQuan = filterQueQuan;
    if (filterNgheNghiep !== 'all') p.maNgheNghiep = filterNgheNghiep;
    if (debouncedYearFrom) p.namSinhTu = Number(debouncedYearFrom);
    if (debouncedYearTo) p.namSinhDen = Number(debouncedYearTo);
    return p;
  }, [
    sortBy,
    sortDir,
    debouncedKeyword,
    filterDoi,
    filterGioiTinh,
    filterTrangThai,
    filterQueQuan,
    filterNgheNghiep,
    debouncedYearFrom,
    debouncedYearTo,
  ]);

  const params = useMemo<MemberSearchParams>(
    () => ({ ...filterParams, page, pageSize }),
    [filterParams, page, pageSize]
  );

  const { data, loading, error, reload } = useMemberSearch(
    invalid || !settled ? undefined : treeId,
    params
  );

  const items = invalid || error ? [] : (data?.items ?? []);
  const total = invalid || error ? 0 : (data?.pagination.total ?? 0);
  const totalPages = data?.pagination.totalPages ?? 1;
  const totalInTree = data?.totalInTree ?? treeMembers.length;

  useEffect(() => {
    const clear = () => setPrintRows(null);
    window.addEventListener('afterprint', clear);
    return () => window.removeEventListener('afterprint', clear);
  }, []);

  const resetFilters = () => {
    setKeyword('');
    setFilterDoi('all');
    setFilterQueQuan('all');
    setFilterNgheNghiep('all');
    setFilterGioiTinh('all');
    setFilterTrangThai('all');
    setYearFromInput('');
    setYearToInput('');
    setSortBy('doi');
    setSortDir('asc');
    setPage(1);
  };

  const criteriaText = useMemo(() => {
    const parts: string[] = [];
    if (filterParams.q) parts.push(`Họ tên/Mã chứa “${filterParams.q}”`);
    if (filterParams.doi !== undefined) parts.push(`Đời ${filterParams.doi}`);
    if (filterParams.gioiTinh) parts.push(`Giới tính ${filterParams.gioiTinh}`);
    if (filterParams.maQueQuan) {
      const name = db.queQuan.find((q) => q.maQueQuan === filterParams.maQueQuan)?.tenQueQuan;
      parts.push(`Quê quán ${name ?? filterParams.maQueQuan}`);
    }
    if (filterParams.maNgheNghiep) {
      const name = db.ngheNghiep.find((n) => n.maNgheNghiep === filterParams.maNgheNghiep)?.tenNgheNghiep;
      parts.push(`Nghề nghiệp ${name ?? filterParams.maNgheNghiep}`);
    }
    if (filterParams.trangThai) parts.push(`Trạng thái ${filterParams.trangThai}`);
    if (filterParams.namSinhTu !== undefined || filterParams.namSinhDen !== undefined) {
      parts.push(`Năm sinh ${filterParams.namSinhTu ?? '…'} – ${filterParams.namSinhDen ?? '…'}`);
    }
    return parts.length ? parts.join('; ') : 'Tất cả thành viên';
  }, [filterParams, db.queQuan, db.ngheNghiep]);

  const handleExportCsv = async () => {
    if (!treeId || invalid) return;
    setBusy(true);
    setActionError(null);
    try {
      const all = await fetchAllMembers(treeId, filterParams);
      const headers = ['STT', 'Mã TV', 'Họ Tên', 'Ngày Sinh', 'Đời', 'Cha/Mẹ', 'Quê quán', 'Nghề nghiệp', 'Trạng thái'];
      const rows = all.map((m) => [
        m.stt,
        m.maThanhVien,
        m.hoTen,
        formatDateVN(m.ngaySinh),
        m.doi,
        parentsDisplay(m),
        m.tenQueQuan,
        m.tenNgheNghiep,
        m.trangThai,
      ]);
      downloadCsv(`DanhSachThanhVien_${treeId}.csv`, headers, rows);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể xuất danh sách');
    } finally {
      setBusy(false);
    }
  };

  // In toàn bộ kết quả theo bộ lọc (không chỉ trang đang xem), đúng 5 cột BM3.
  const handlePrint = async () => {
    if (!treeId || invalid) return;
    setBusy(true);
    setActionError(null);
    try {
      const all = await fetchAllMembers(treeId, filterParams);
      flushSync(() => setPrintRows(all));
      window.print();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể in danh sách');
    } finally {
      setBusy(false);
    }
  };

  const printList = printRows ?? items;
  const bannerError = actionError ?? error;

  return (
    <div>
      {/* ====== Giao diện màn hình (ẩn khi in) ====== */}
      <div className="print:hidden">
        <PageHeader
          badge="Tra cứu phả hệ"
          title="Tra Cứu Danh Sách Thành Viên"
          subtitle="Tìm kiếm linh hoạt theo họ tên, đời, quê quán, nghề nghiệp, năm sinh; xem hồ sơ từng người, in hoặc xuất danh sách."
          actions={
            <>
              <SecondaryButton
                icon={<Download className="h-4 w-4" />}
                onClick={handleExportCsv}
                disabled={busy || invalid}
              >
                Xuất CSV
              </SecondaryButton>
              <SecondaryButton
                icon={<Printer className="h-4 w-4" />}
                onClick={handlePrint}
                disabled={busy || invalid}
              >
                In Danh Sách
              </SecondaryButton>
            </>
          }
        />

        <HeritageCard className="no-print mb-6" title="Bộ Lọc Tiêu Chí Tra Cứu">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1fr_1fr_1fr]">
            <Field
              className="sm:col-span-2"
              label="Họ tên hoặc mã thành viên"
              error={keywordError}
              hint="Gõ không dấu vẫn tìm được."
            >
              <input
                type="search"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(1);
                }}
                placeholder="Ví dụ: khanh linh"
                className="heritage-input"
              />
            </Field>

            <Field label="Đời">
              <select
                value={filterDoi}
                onChange={(e) => {
                  setFilterDoi(e.target.value);
                  setPage(1);
                }}
                className="heritage-input"
              >
                <option value="all">Tất cả ({maxDoi} đời)</option>
                {Array.from({ length: maxDoi }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Đời {d}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Quê quán">
              <select
                value={filterQueQuan}
                onChange={(e) => {
                  setFilterQueQuan(e.target.value);
                  setPage(1);
                }}
                className="heritage-input"
              >
                <option value="all">Tất cả</option>
                {db.queQuan.map((q) => (
                  <option key={q.maQueQuan} value={q.maQueQuan}>
                    {q.tenQueQuan}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Giới tính">
              <select
                value={filterGioiTinh}
                onChange={(e) => {
                  setFilterGioiTinh(e.target.value);
                  setPage(1);
                }}
                className="heritage-input"
              >
                <option value="all">Tất cả</option>
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
            </Field>

            <Field label="Trạng thái">
              <select
                value={filterTrangThai}
                onChange={(e) => {
                  setFilterTrangThai(e.target.value);
                  setPage(1);
                }}
                className="heritage-input"
              >
                <option value="all">Tất cả</option>
                <option value="Còn sống">Còn sống</option>
                <option value="Đã mất">Đã mất</option>
              </select>
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-4 border-t border-[#C9A45C]/18 pt-3.5">
            <div className="flex flex-wrap items-start gap-4">
              <Field label="Nghề nghiệp">
                <select
                  value={filterNgheNghiep}
                  onChange={(e) => {
                    setFilterNgheNghiep(e.target.value);
                    setPage(1);
                  }}
                  className="heritage-input w-auto"
                >
                  <option value="all">Tất cả nghề nghiệp</option>
                  {db.ngheNghiep.map((n) => (
                    <option key={n.maNgheNghiep} value={n.maNgheNghiep}>
                      {n.tenNgheNghiep}
                    </option>
                  ))}
                </select>
              </Field>

              {(
                [
                  ['Năm sinh từ', yearFromInput, setYearFromInput, yearFromError, '1950'],
                  ['Năm sinh đến', yearToInput, setYearToInput, yearToError, '2000'],
                ] as const
              ).map(([label, value, setValue, problem, example]) => (
                <Field key={label} label={label} error={problem} className="w-40">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={value}
                    onChange={(e) => {
                      setValue(e.target.value.replace(/\D/g, ''));
                      setPage(1);
                    }}
                    placeholder={`Ví dụ: ${example}`}
                    className="heritage-input"
                  />
                </Field>
              ))}

              <div>
                <label className="heritage-label">Sắp xếp theo</label>
                <div className="flex items-center gap-2">
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value as SortField);
                      setPage(1);
                    }}
                    className="heritage-input w-auto"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <SecondaryButton
                    type="button"
                    title={sortDir === 'asc' ? 'Đang tăng dần' : 'Đang giảm dần'}
                    onClick={() => {
                      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5"
                    icon={
                      sortDir === 'asc' ? (
                        <ArrowUp className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDown className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    {sortDir === 'asc' ? 'Tăng' : 'Giảm'}
                  </SecondaryButton>
                </div>
              </div>
            </div>

            <SecondaryButton
              type="button"
              onClick={resetFilters}
              className="text-xs sm:mt-[1.6rem]"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Đặt lại bộ lọc
            </SecondaryButton>
          </div>

        </HeritageCard>

        {bannerError && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-[#E05259]/55 bg-[#361215] px-4 py-3 text-sm text-[#FFD8DA]">
            <span>{bannerError}</span>
            <SecondaryButton type="button" onClick={reload} className="text-xs py-1.5 px-3">
              Thử lại
            </SecondaryButton>
          </div>
        )}

        <HeritageCard
          className="print-container"
          title={`Danh Sách Thành Viên — ${activeTree?.tenCayGiaPha ?? ''}`}
          badge={invalid ? 'Bộ lọc chưa hợp lệ' : `Tìm thấy ${total} / ${totalInTree} thành viên`}
          subtitle="Bấm vào một dòng để xem hồ sơ và quá trình hoạt động."
          bodyClassName="p-0"
        >
          <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <table className="archival-table">
              <thead>
                <tr>
                  <th className="px-4 py-3 text-center w-14">STT</th>
                  <th className="px-4 py-3">Họ Tên</th>
                  <th className="px-4 py-3">Ngày Sinh</th>
                  <th className="px-4 py-3 text-center">Đời</th>
                  <th className="px-4 py-3">Cha / Mẹ</th>
                  <th className="px-4 py-3">Quê quán & Nghề nghiệp</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#918473]">
                      {invalid ? (
                        'Hãy sửa ô đang báo lỗi ở bộ lọc để xem kết quả.'
                      ) : loading && !data ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" /> Đang tải danh sách...
                        </span>
                      ) : (
                        'Không tìm thấy thành viên phù hợp với điều kiện lọc hiện tại.'
                      )}
                    </td>
                  </tr>
                ) : (
                  items.map((m) => (
                    <tr
                      key={m.maThanhVien}
                      onClick={() => setOpenMemberId(m.maThanhVien)}
                      className="cursor-pointer"
                    >
                      <td className="px-4 py-3 text-center font-medium text-[#9E907C]">{m.stt}</td>
                      <td className="cell-text px-4 py-3">
                        <div className="font-semibold text-[#FAF4E6]">{m.hoTen}</div>
                        <div className="text-xs text-[#9E907C]">
                          {m.maThanhVien} · {m.gioiTinh}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8]">{formatDateVN(m.ngaySinh)}</td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge variant="gold">Đời {m.doi}</StatusBadge>
                      </td>
                      <td className="cell-text px-4 py-3 text-[#C8BCA8]">{parentsDisplay(m)}</td>
                      <td className="px-4 py-3 text-xs text-[#C8BCA8]">
                        <div>{m.tenQueQuan}</div>
                        <div className="text-[#918473]">{m.tenNgheNghiep}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={m.trangThai === 'Còn sống' ? 'living' : 'deceased'}>
                          {m.trangThai}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div
                          className="inline-flex flex-col items-stretch gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <SecondaryButton
                            type="button"
                            className="!px-2.5 !py-1 text-xs"
                            icon={<Eye className="h-3.5 w-3.5" />}
                            onClick={() => setOpenMemberId(m.maThanhVien)}
                          >
                            Xem hồ sơ
                          </SecondaryButton>
                          {canAccess('xung-ho') && (
                            <SecondaryButton
                              type="button"
                              className="!px-2.5 !py-1 text-xs"
                              icon={<GitCompareArrows className="h-3.5 w-3.5" />}
                              onClick={() =>
                                navigate('xung-ho', { screen: 'xung-ho', memberId: m.maThanhVien })
                              }
                            >
                              Xưng hô
                            </SecondaryButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C9A45C]/18 px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-[#918473]">
              <span>Số dòng/trang</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="heritage-input w-auto py-1 text-xs"
              >
                {PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            </div>
            <div className="flex items-center gap-2">
              <SecondaryButton
                type="button"
                className="px-2.5 py-1.5"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                icon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Trước
              </SecondaryButton>
              <span className="text-xs text-[#C8BCA8]">
                Trang {page} / {totalPages}
              </span>
              <SecondaryButton
                type="button"
                className="px-2.5 py-1.5"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau
                <ChevronRight className="h-3.5 w-3.5" />
              </SecondaryButton>
            </div>
          </div>
        </HeritageCard>
      </div>

      {openMemberId && (
        <MemberProfileDrawer
          memberId={openMemberId}
          onClose={closeProfile}
          onOpenMember={setOpenMemberId}
        />
      )}

      {/* ====== Bản in BM3: chỉ hiện khi in, đơn sắc, đủ 5 cột STT/Họ Tên/Ngày Sinh/Đời/Cha-Mẹ ====== */}
      <section className="print-sheet hidden print:block">
        <h1 className="print-title">DANH SÁCH THÀNH VIÊN</h1>
        <p className="print-subtitle">{activeTree?.tenCayGiaPha ?? ''}</p>
        <p className="print-criteria">Tiêu chí tra cứu: {criteriaText}</p>
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '8%' }}>STT</th>
              <th>Họ Tên</th>
              <th style={{ width: '16%' }}>Ngày Sinh</th>
              <th style={{ width: '8%' }}>Đời</th>
              <th>Cha / Mẹ</th>
            </tr>
          </thead>
          <tbody>
            {printList.length === 0 ? (
              <tr>
                <td colSpan={5}>Không tìm thấy thành viên phù hợp.</td>
              </tr>
            ) : (
              printList.map((m) => (
                <tr key={m.maThanhVien}>
                  <td style={{ textAlign: 'center' }}>{m.stt}</td>
                  <td>{m.hoTen}</td>
                  <td>{formatDateVN(m.ngaySinh)}</td>
                  <td style={{ textAlign: 'center' }}>{m.doi}</td>
                  <td>{parentsDisplay(m)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <p className="print-footer">
          Tổng số: {printList.length} thành viên. Ngày in: {new Date().toLocaleDateString('vi-VN')}.
        </p>
      </section>
    </div>
  );
};
