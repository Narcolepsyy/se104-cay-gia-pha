import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { downloadCsv, formatDateVN, todayIso } from '../utils/format';
import { yearGroups } from '../utils/period';
import { checkInteger, collectErrors, type FieldErrors } from '../utils/validate';
import { useEntryState } from '../hooks/useEntryState';
import { PrintSheet } from '../components/ui/PrintSheet';
import {
  fetchAchievementsReport,
  fetchDemographicsReport,
  type AchievementReportRow,
  type DemographicsRow,
} from '../services/reportApi';
import { BarChart, ColumnChart } from '../components/ui/Charts';
import { Field, HeritageForm, RequiredNote } from '../components/ui/Field';
import { FeedbackBanner, HeritageCard, PageHeader } from '../components/ui/Primitives';
import {
  ExportCsvButton,
  PrimaryButton,
  PrintButton,
  SecondaryButton,
} from '../components/ui/actions';

/** Khớp với backend/src/services/report.service.ts */
const MIN_YEAR = 1800;
const MAX_YEARS = 200;

const BM51_COLUMNS = ['STT', 'Năm', 'Số lượng sinh', 'Số lượng kết hôn', 'Số lượng mất'];
const BM51_TITLE = 'BM5.1: Báo cáo tăng giảm thành viên';
const BM52_TITLE = 'BM5.2: Báo cáo thành tích các thành viên';
const BM52_COLUMNS = ['STT', 'Loại thành tích', 'Số lượng'];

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
  }, [activeTree?.maCayGiaPha, appliedRange]);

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

  // Hai biểu mẫu nằm chung một tệp, cách nhau một dòng trống
  const handleExport = () =>
    downloadCsv(
      `BaoCaoNam_${appliedRange.from}_${appliedRange.to}.csv`,
      BM51_COLUMNS,
      [
        ...bm51Rows.map((r, i) => [i + 1, r.nam, r.sinh, r.ketHon, r.mat]),
        ['', 'Tổng cộng', bm51Totals.sinh, bm51Totals.ketHon, bm51Totals.mat],
        [],
        [BM52_TITLE],
        BM52_COLUMNS,
        ...bm52Rows.map((r, i) => [i + 1, r.ten, r.soLuong]),
        ['', 'Tổng cộng', totalAchievements],
      ],
      ['BÁO CÁO NĂM', treeName, periodText, '', BM51_TITLE]
    );

  const { size: yearsPerColumn, groups } = yearGroups(appliedRange.from, appliedRange.to);
  const movementChart = (
    <ColumnChart
      title="Số thành viên sinh, kết hôn và mất theo năm"
      unit="người"
      wholeNumbers
      note={
        yearsPerColumn > 1
          ? `Khoảng năm dài nên mỗi nhóm cột gộp ${yearsPerColumn} năm; số của từng năm có trong bảng.`
          : undefined
      }
      series={[
        { name: 'Sinh', color: 1 },
        { name: 'Kết hôn', color: 2 },
        { name: 'Mất', color: 3 },
      ]}
      groups={groups.map((group) => {
        const rows = bm51Rows.filter(
          (r) => r.nam >= Number(group.from.slice(0, 4)) && r.nam <= Number(group.to.slice(0, 4))
        );
        const sum = (key: 'sinh' | 'ketHon' | 'mat') => rows.reduce((acc, r) => acc + r[key], 0);
        return { label: group.label, values: [sum('sinh'), sum('ketHon'), sum('mat')] };
      })}
    />
  );
  const achievementChart = bm52Rows.length > 0 && (
    <BarChart
      title="Thành tích theo loại"
      unit="thành tích"
      rows={bm52Rows.map((r) => ({ label: r.ten, value: r.soLuong }))}
    />
  );

  return (
    <div>
      <PageHeader
        badge="Thống kê & Tổng hợp"
        title="Báo cáo thống kê năm"
        subtitle={`Tổng hợp biến động thành viên và thành tích theo khoảng năm của ${activeTree?.tenCayGiaPha ?? 'cây gia phả'}.`}
        actions={
          <>
            <ExportCsvButton onClick={handleExport} disabled={!ready} />
            <PrintButton onClick={() => window.print()} disabled={!ready} />
          </>
        }
      />

      {error && (
        <FeedbackBanner
          type="error"
          message={error}
          onRetry={() => setAppliedRange({ ...appliedRange })}
          onClose={() => setError(null)}
        />
      )}

      <HeritageCard className="mb-6" title="Chọn khoảng năm">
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
              <SecondaryButton
                key={preset.label}
                onClick={() => {
                  setFromYear(String(preset.f));
                  setToYear(String(preset.t));
                  showReport(preset.f, preset.t);
                }}
              >
                {preset.label}
              </SecondaryButton>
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

      {ready && (
        <HeritageCard
          className="mb-6"
          title={`Tổng hợp ${appliedRange.from}–${appliedRange.to}`}
          bodyClassName=""
        >
          <dl className="grid grid-cols-2 divide-line border-b border-line md:grid-cols-4 md:divide-x">
            {[
              ['Sinh', bm51Totals.sinh, 'người'],
              ['Kết hôn', bm51Totals.ketHon, 'người'],
              ['Mất', bm51Totals.mat, 'người'],
              ['Thành tích', totalAchievements, 'lượt ghi nhận'],
            ].map(([label, value, unit]) => (
              <div key={label} className="px-5 py-3">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="text-sm text-normal">
                  <strong className="text-xl tabular-nums text-strong">{value}</strong> {unit}
                </dd>
              </div>
            ))}
          </dl>
          <div
            className={`grid grid-cols-1 gap-x-10 gap-y-6 p-5 ${groups.length <= 6 ? 'xl:grid-cols-[1.9fr_1fr]' : ''}`}
          >
            {movementChart}
            {achievementChart}
          </div>
        </HeritageCard>
      )}

      {ready && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <HeritageCard
            className="xl:col-span-7"
            title={`Tăng giảm thành viên ${appliedRange.from}–${appliedRange.to}`}
            bodyClassName="p-0"
          >
            <div className="max-h-[420px] overflow-auto">
              <table className="archival-table">
                <thead>
                  <tr>
                    {BM51_COLUMNS.map((name, i) => (
                      <th key={name} className={i < 2 ? 'text-center' : 'text-right'}>
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bm51Rows.map((r, idx) => (
                    <tr key={r.nam}>
                      <td className="text-center text-muted">{idx + 1}</td>
                      <td className="text-center font-semibold text-strong">{r.nam}</td>
                      <td className="text-right font-semibold text-strong">{r.sinh}</td>
                      <td className="text-right font-semibold text-strong">{r.ketHon}</td>
                      <td className="text-right font-semibold text-strong">{r.mat}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line bg-well font-bold text-strong">
                    <td colSpan={2} className="text-center">
                      Tổng cộng
                    </td>
                    <td className="text-right">{bm51Totals.sinh}</td>
                    <td className="text-right">{bm51Totals.ketHon}</td>
                    <td className="text-right">{bm51Totals.mat}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </HeritageCard>

          <HeritageCard
            className="xl:col-span-5"
            title={`Thành tích thành viên ${appliedRange.from}–${appliedRange.to}`}
            badge={`Tổng: ${totalAchievements}`}
            bodyClassName="p-0"
          >
            <div className="table-scroll">
              <table className="archival-table">
                <thead>
                  <tr>
                    <th className="text-center w-14">STT</th>
                    <th>Loại thành tích</th>
                    <th className="text-right w-28">Số lượng</th>
                  </tr>
                </thead>
                <tbody>
                  {bm52Rows.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="cell-empty">
                        Không có thành tích nào phát sinh trong giai đoạn {appliedRange.from} –{' '}
                        {appliedRange.to}.
                      </td>
                    </tr>
                  ) : (
                    bm52Rows.map((r, idx) => (
                      <tr key={r.ma}>
                        <td className="text-center text-muted">{idx + 1}</td>
                        <td className="font-medium text-strong">{r.ten}</td>
                        <td className="text-right font-bold text-strong">{r.soLuong}</td>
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
        <PrintSheet title="BÁO CÁO NĂM" subtitle={BM51_TITLE} criteria={[treeName, periodText]}>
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

          {movementChart}
        </PrintSheet>
      )}
      {ready && (
        <PrintSheet title="BÁO CÁO NĂM" subtitle={BM52_TITLE} criteria={[treeName, periodText]}>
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
          {achievementChart}
          <p className="print-footer">Ngày in: {formatDateVN(todayIso())}</p>
        </PrintSheet>
      )}
    </div>
  );
};
