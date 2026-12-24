import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { downloadCsv, formatDateVN, todayIso } from '../utils/format';
import { checkInteger, collectErrors, type FieldErrors } from '../utils/validate';
import { Field, HeritageForm, RequiredNote } from '../components/ui/Field';
import { useEntryState } from '../hooks/useEntryState';
import { PrintSheet } from '../components/ui/PrintSheet';
import {
  FeedbackBanner,
  HeritageCard,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui/Primitives';
import { BrassCorner } from '../components/ui/HeritageArt';
import {
  fetchAchievementsReport,
  fetchDemographicsReport,
  type AchievementReportRow,
  type DemographicsRow,
} from '../services/reportApi';

/** Khớp với backend/src/services/report.service.ts */
const MIN_YEAR = 1800;
const MAX_YEARS = 200;

const BM51_COLUMNS = ['STT', 'Năm', 'Số Lượng Sinh', 'Số Lượng Kết Hôn', 'Số Lượng Mất'];
const BM52_COLUMNS = ['STT', 'Loại Thành Tích', 'Số Lượng'];

export const AnnualReportPage: React.FC = () => {
  const { activeTree } = useGenealogy();
  const currentYear = new Date().getFullYear();

  const [fromYear, setFromYear] = useEntryState('bao-cao-tu', String(currentYear - 4));
  const [toYear, setToYear] = useEntryState('bao-cao-den', String(currentYear));
  const [appliedRange, setAppliedRange] = useEntryState('bao-cao-ky', {
    from: currentYear - 4,
    to: currentYear,
  });
  const [yearErrors, setYearErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [serverDemographics, setServerDemographics] = useState<DemographicsRow[] | null>(null);
  const [serverAchievements, setServerAchievements] = useState<AchievementReportRow[] | null>(null);

  useEffect(() => {
    if (!activeTree) return;
    const controller = new AbortController();
    setServerDemographics(null);
    setServerAchievements(null);
    Promise.all([
      fetchDemographicsReport(
        activeTree.maCayGiaPha,
        appliedRange.from,
        appliedRange.to,
        controller.signal
      ),
      fetchAchievementsReport(
        activeTree.maCayGiaPha,
        appliedRange.from,
        appliedRange.to,
        controller.signal
      ),
    ]).then(([demographics, achievements]) => {
      if (controller.signal.aborted) return;
      if (!demographics.ok || !achievements.ok || !demographics.data || !achievements.data) {
        const failed = demographics.ok ? achievements : demographics;
        setYearErrors(failed.fieldErrors ?? {});
        setError(failed.message);
        return;
      }
      setError(null);
      setServerDemographics(demographics.data);
      setServerAchievements(achievements.data);
    });
    return () => controller.abort();
  }, [activeTree?.maCayGiaPha, appliedRange.from, appliedRange.to]);

  const ready = serverDemographics !== null && serverAchievements !== null;

  const showReport = (from: number, to: number) => {
    setYearErrors({});
    setError(null);
    setAppliedRange({ from, to });
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const range = { min: MIN_YEAR, max: currentYear };
    const problems = collectErrors({
      fromYear: checkInteger(fromYear, 'năm', range),
      toYear: checkInteger(toYear, 'năm', range),
    });
    const [from, to] = [Number(fromYear), Number(toYear)];
    if (Object.keys(problems).length === 0) {
      if (from > to) problems.fromYear = 'Từ năm không được sau Đến năm.';
      else if (to - from + 1 > MAX_YEARS)
        problems.fromYear = `Mỗi báo cáo tối đa ${MAX_YEARS} năm.`;
    }
    if (Object.keys(problems).length > 0) {
      // Không để số liệu của kỳ trước nằm dưới một khoảng năm sai
      setYearErrors(problems);
      setError(null);
      setServerDemographics(null);
      setServerAchievements(null);
      return;
    }
    if (from === appliedRange.from && to === appliedRange.to && ready) return;
    showReport(from, to);
  };

  const bm51Rows = useMemo(() => {
    return (serverDemographics ?? []).map((r) => ({
      nam: r.nam,
      sinh: r.soLuongSinh,
      ketHon: r.soLuongKetHon,
      mat: r.soLuongMat,
    }));
  }, [serverDemographics]);

  const bm51Totals = useMemo(
    () =>
      bm51Rows.reduce(
        (acc, r) => ({
          sinh: acc.sinh + r.sinh,
          ketHon: acc.ketHon + r.ketHon,
          mat: acc.mat + r.mat,
        }),
        { sinh: 0, ketHon: 0, mat: 0 }
      ),
    [bm51Rows]
  );

  const maxBarValue = useMemo(
    () => Math.max(1, ...bm51Rows.flatMap((r) => [r.sinh, r.ketHon, r.mat])),
    [bm51Rows]
  );

  const bm52Rows = useMemo(() => {
    const counts = new Map<string, { ma: string; ten: string; soLuong: number }>();
    for (const row of serverAchievements ?? []) {
      const current = counts.get(row.maLoaiThanhTich) ?? {
        ma: row.maLoaiThanhTich,
        ten: row.tenLoaiThanhTich,
        soLuong: 0,
      };
      current.soLuong += row.soLuong;
      counts.set(row.maLoaiThanhTich, current);
    }
    return [...counts.values()].filter((r) => r.soLuong > 0).sort((a, b) => b.soLuong - a.soLuong);
  }, [serverAchievements]);

  const totalAchievements = bm52Rows.reduce((acc, r) => acc + r.soLuong, 0);

  const periodText = `Từ năm: ${appliedRange.from}. Đến năm: ${appliedRange.to}`;
  const treeName = activeTree?.tenCayGiaPha ?? '';

  const handleExport = () => {
    downloadCsv(
      `BM5.1_TangGiam_${appliedRange.from}_${appliedRange.to}.csv`,
      BM51_COLUMNS,
      [
        ...bm51Rows.map((r, i) => [i + 1, r.nam, r.sinh, r.ketHon, r.mat]),
        ['', 'Tổng cộng', bm51Totals.sinh, bm51Totals.ketHon, bm51Totals.mat],
      ],
      ['BM5.1: Báo Cáo Tăng Giảm Thành Viên', treeName, periodText]
    );
  };
  const handleExportAchievements = () => {
    downloadCsv(
      `BM5.2_ThanhTich_${appliedRange.from}_${appliedRange.to}.csv`,
      BM52_COLUMNS,
      [...bm52Rows.map((r, i) => [i + 1, r.ten, r.soLuong]), ['', 'Tổng cộng', totalAchievements]],
      ['BM5.2: Báo Cáo Thành Tích Các Thành Viên', treeName, periodText]
    );
  };

  return (
    <div>
      <PageHeader
        badge="Thống kê & Tổng hợp"
        title="Lập Báo Cáo Thống Kê Năm"
        subtitle={`Tổng hợp biến động thành viên và thành tích theo giai đoạn năm cho ${activeTree?.tenCayGiaPha ?? 'cây gia phả'}.`}
        actions={
          <>
            <SecondaryButton
              icon={<Download className="h-4 w-4" />}
              onClick={handleExport}
              disabled={!ready}
            >
              Xuất CSV tăng giảm
            </SecondaryButton>
            <SecondaryButton
              icon={<Download className="h-4 w-4" />}
              onClick={handleExportAchievements}
              disabled={!ready}
            >
              Xuất CSV thành tích
            </SecondaryButton>
            <SecondaryButton
              icon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
              disabled={!ready}
            >
              In Báo Cáo
            </SecondaryButton>
          </>
        }
      />

      {error && <FeedbackBanner type="error" message={error} onClose={() => setError(null)} />}

      {/* Ceremonial Obsidian Archive Banner */}
      <div className="lacquer-panel no-print relative mb-6 flex flex-col items-center justify-between gap-4 rounded-[3px] border border-[#C9A45C]/30 px-6 py-4 sm:flex-row">
        <BrassCorner position="tl" className="opacity-50" />
        <div className="flex items-center gap-4">
          <img
            src="/art/clan-scroll-emblem.jpg"
            alt="Biểu trưng Trống đồng và Cuốn thư"
            className="hidden h-16 w-28 shrink-0 object-contain opacity-65 invert mix-blend-screen sm:block"
          />
          <div>
            <div className="text-2xs uppercase tracking-[0.16em] text-[#7BD4C2]">
              {ready
                ? `Kỳ tổng hợp: ${appliedRange.from} – ${appliedRange.to}`
                : 'Chưa có số liệu cho khoảng năm đã nhập'}
            </div>
            {ready && (
              <p className="font-heritage mt-1 text-sm text-[#D9CBB5]">
                Sinh mới <strong className="text-[#7BD4C2]">{bm51Totals.sinh}</strong> · Kết hôn{' '}
                <strong className="text-[#EBD197]">{bm51Totals.ketHon}</strong> · Qua đời{' '}
                <strong className="text-[#F2969B]">{bm51Totals.mat}</strong> · Thành tích vinh danh{' '}
                <strong className="text-[#E5C682]">{totalAchievements}</strong>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Period Picker */}
      <HeritageCard className="no-print mb-6" title="Chọn Giai Đoạn Thống Kê">
        <HeritageForm
          errors={yearErrors}
          onSubmit={handleApply}
          className="flex flex-wrap items-start gap-4"
        >
          {(
            [
              ['Từ năm', fromYear, setFromYear, yearErrors.fromYear],
              ['Đến năm', toYear, setToYear, yearErrors.toYear],
            ] as const
          ).map(([label, value, setValue, problem]) => (
            <Field key={label} label={label} required error={problem} className="w-48">
              <input
                type="number"
                min={MIN_YEAR}
                max={currentYear}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="heritage-input"
              />
            </Field>
          ))}
          <PrimaryButton
            type="submit"
            className="mt-[1.6rem]"
            icon={<BarChart3 className="h-4 w-4" />}
          >
            Tổng hợp báo cáo
          </PrimaryButton>
          <div className="flex flex-wrap items-center gap-1.5 md:ml-auto md:mt-[1.6rem]">
            {[
              { label: '5 năm gần đây', f: currentYear - 4, t: currentYear },
              { label: `2015–${currentYear}`, f: 2015, t: currentYear },
              { label: `1970–${currentYear}`, f: 1970, t: currentYear },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setFromYear(String(preset.f));
                  setToYear(String(preset.t));
                  showReport(preset.f, preset.t);
                }}
                className="rounded-[2px] border border-[#C9A45C]/30 bg-[#1B1713] px-2.5 py-1.5 text-xs font-medium text-[#D4C8B4] hover:border-[#E5C682] hover:text-[#FFF8EB]"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex w-full flex-wrap gap-x-4">
            <RequiredNote className="!mt-0" />
            <p className="field-hint !mt-0">
              Từ năm {MIN_YEAR} đến {currentYear}, mỗi báo cáo tối đa {MAX_YEARS} năm.
            </p>
          </div>
        </HeritageForm>
      </HeritageCard>

      {/* Visual Chart for BM5.1 */}
      {ready && bm51Rows.length <= 15 && (
        <HeritageCard
          className="no-print mb-6"
          title={`Biểu Đồ Biến Động Nhân Đinh (${appliedRange.from} – ${appliedRange.to})`}
          headerRight={
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-[#7BD4C2]">
                <span className="h-2.5 w-2.5 rounded-[1px] bg-[#52AC9C]" /> Sinh ({bm51Totals.sinh})
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#EBD197]">
                <span className="h-2.5 w-2.5 rounded-[1px] bg-[#D4B16A]" /> Kết hôn (
                {bm51Totals.ketHon})
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#F2969B]">
                <span className="h-2.5 w-2.5 rounded-[1px] bg-[#C83238]" /> Mất ({bm51Totals.mat})
              </span>
            </div>
          }
        >
          <div className="flex h-48 items-end gap-3 overflow-x-auto pb-2 pt-4">
            {bm51Rows.map((r) => (
              <div key={r.nam} className="flex min-w-[54px] flex-1 flex-col items-center">
                <div className="flex h-36 w-full items-end justify-center gap-1 border-b border-[#C9A45C]/20 pb-1">
                  <div
                    title={`Sinh: ${r.sinh}`}
                    className="w-3.5 rounded-t-[2px] bg-[#52AC9C] transition-all"
                    style={{
                      height: `${Math.max(r.sinh > 0 ? 10 : 0, (r.sinh / maxBarValue) * 100)}%`,
                    }}
                  />
                  <div
                    title={`Kết hôn: ${r.ketHon}`}
                    className="w-3.5 rounded-t-[2px] bg-[#D4B16A] transition-all"
                    style={{
                      height: `${Math.max(r.ketHon > 0 ? 10 : 0, (r.ketHon / maxBarValue) * 100)}%`,
                    }}
                  />
                  <div
                    title={`Mất: ${r.mat}`}
                    className="w-3.5 rounded-t-[2px] bg-[#C83238] transition-all"
                    style={{
                      height: `${Math.max(r.mat > 0 ? 10 : 0, (r.mat / maxBarValue) * 100)}%`,
                    }}
                  />
                </div>
                <span className="mt-2 text-xs font-semibold text-[#C8BCA8]">{r.nam}</span>
              </div>
            ))}
          </div>
        </HeritageCard>
      )}

      {/* Two Tables Side by Side */}
      {ready && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <HeritageCard
            className="xl:col-span-7"
            title={`Báo Cáo Tăng Giảm Thành Viên (${appliedRange.from} – ${appliedRange.to})`}
            bodyClassName="p-0"
          >
            <div className="max-h-[420px] overflow-auto">
              <table className="archival-table">
                <thead className="sticky top-0">
                  <tr>
                    <th className="px-4 py-3 text-center w-14">STT</th>
                    <th className="px-4 py-3 text-center">Năm</th>
                    <th className="px-4 py-3 text-right">Số Lượng Sinh</th>
                    <th className="px-4 py-3 text-right">Số Lượng Kết Hôn</th>
                    <th className="px-4 py-3 text-right">Số Lượng Mất</th>
                  </tr>
                </thead>
                <tbody>
                  {bm51Rows.map((r, idx) => (
                    <tr key={r.nam}>
                      <td className="px-4 py-2.5 text-center text-[#9E907C]">{idx + 1}</td>
                      <td className="px-4 py-2.5 text-center font-semibold text-[#FAF4E6]">
                        {r.nam}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-[#7BD4C2]">
                        {r.sinh}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-[#EBD197]">
                        {r.ketHon}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-[#F2969B]">
                        {r.mat}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#C9A45C]/35 bg-[#100E0C] font-bold text-[#FAF4E6]">
                    <td colSpan={2} className="px-4 py-3 text-center">
                      Tổng cộng giai đoạn
                    </td>
                    <td className="px-4 py-3 text-right text-[#7BD4C2]">{bm51Totals.sinh}</td>
                    <td className="px-4 py-3 text-right text-[#EBD197]">{bm51Totals.ketHon}</td>
                    <td className="px-4 py-3 text-right text-[#F2969B]">{bm51Totals.mat}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </HeritageCard>

          <HeritageCard
            className="xl:col-span-5"
            title={`Tổng Hợp Thành Tích Các Thành Viên (${appliedRange.from} – ${appliedRange.to})`}
            badge={`Tổng: ${totalAchievements}`}
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="archival-table">
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-center w-14">STT</th>
                    <th className="px-4 py-3">Loại Thành Tích</th>
                    <th className="px-4 py-3 text-right w-28">Số Lượng</th>
                  </tr>
                </thead>
                <tbody>
                  {bm52Rows.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-10 text-center text-sm text-[#918473]">
                        Không có thành tích nào phát sinh trong giai đoạn {appliedRange.from} –{' '}
                        {appliedRange.to}.
                      </td>
                    </tr>
                  ) : (
                    bm52Rows.map((r, idx) => (
                      <tr key={r.ma}>
                        <td className="px-4 py-3 text-center text-[#9E907C]">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#FAF4E6]">{r.ten}</div>
                          <div className="no-print mt-1.5 h-1.5 w-full overflow-hidden rounded-[1px] bg-[#C9A45C]/20">
                            <div
                              className="h-full bg-gradient-to-r from-[#B3232A] to-[#D4B16A]"
                              style={{
                                width: `${Math.round((r.soLuong / Math.max(1, totalAchievements)) * 100)}%`,
                              }}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#EBD197]">
                          {r.soLuong}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </HeritageCard>
        </div>
      )}

      {ready && (
        <PrintSheet>
          <h1 className="print-title">BÁO CÁO NĂM</h1>
          <p className="print-subtitle">{treeName}</p>
          <p className="print-criteria">{periodText}</p>

          <h2 className="print-heading">BM5.1: Báo Cáo Tăng Giảm Thành Viên</h2>
          <table className="print-table">
            <thead>
              <tr>
                {BM51_COLUMNS.map((name) => (
                  <th key={name}>{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bm51Rows.map((r, index) => (
                <tr key={r.nam} className="print-numbers">
                  <td>{index + 1}</td>
                  <td>{r.nam}</td>
                  <td>{r.sinh}</td>
                  <td>{r.ketHon}</td>
                  <td>{r.mat}</td>
                </tr>
              ))}
              <tr className="print-numbers print-total">
                <td colSpan={2}>Tổng cộng</td>
                <td>{bm51Totals.sinh}</td>
                <td>{bm51Totals.ketHon}</td>
                <td>{bm51Totals.mat}</td>
              </tr>
            </tbody>
          </table>

          <h2 className="print-heading">BM5.2: Báo Cáo Thành Tích Các Thành Viên</h2>
          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: '12%' }}>{BM52_COLUMNS[0]}</th>
                <th>{BM52_COLUMNS[1]}</th>
                <th style={{ width: '20%' }}>{BM52_COLUMNS[2]}</th>
              </tr>
            </thead>
            <tbody>
              {bm52Rows.map((r, index) => (
                <tr key={r.ma}>
                  <td style={{ textAlign: 'center' }}>{index + 1}</td>
                  <td>{r.ten}</td>
                  <td style={{ textAlign: 'center' }}>{r.soLuong}</td>
                </tr>
              ))}
              <tr className="print-total">
                <td colSpan={2}>Tổng cộng</td>
                <td style={{ textAlign: 'center' }}>{totalAchievements}</td>
              </tr>
            </tbody>
          </table>
          <p className="print-footer">Ngày in: {formatDateVN(todayIso())}</p>
        </PrintSheet>
      )}
    </div>
  );
};
