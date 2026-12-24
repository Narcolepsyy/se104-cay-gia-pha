import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowDownLeft, ArrowUpRight, Printer } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { downloadCsv, formatDateVN, formatVND, isValidDateInput, todayIso } from '../utils/format';
import { availableOn, condolencePaid, MAX_VOUCHER_AMOUNT } from '../utils/fund';
import { isCondolenceReason, isRewardReason } from '../utils/fundReasons';
import { ALL_TIME, checkPeriod, periodLabel, timeGroups, type Period } from '../utils/period';
import { focusFirstField, revealForm } from '../utils/revealForm';
import { guardUnsaved } from '../utils/unsaved';
import { useUnsaved } from '../hooks/useUnsaved';
import { useEntryState } from '../hooks/useEntryState';
import {
  checkDate,
  checkInteger,
  collectErrors,
  requireChoice,
  type FieldErrors,
} from '../utils/validate';
import { DateInput } from '../components/ui/DateInput';
import { PeriodPicker } from '../components/ui/PeriodPicker';
import { PrintSheet } from '../components/ui/PrintSheet';
import {
  createFundDisbursement,
  createFundReceipt,
  deleteFundDisbursement,
  deleteFundReceipt,
  fetchFundDisbursements,
  fetchFundReceipts,
  fetchFundSummary,
  updateFundDisbursement,
  updateFundReceipt,
} from '../services/fundApi';
import { AncientCoinIcon } from '../components/ui/ArchivalIcons';
import { ColumnChart } from '../components/ui/Charts';
import { DeleteButton } from '../components/ui/Dialog';
import { Field, HeritageForm, MoneyInput } from '../components/ui/Field';
import { BrassCorner } from '../components/ui/HeritageArt';
import {
  FeedbackBanner,
  HeritageCard,
  PageHeader,
  SegmentedControl,
  StatusBadge,
} from '../components/ui/Primitives';
import {
  EditButton,
  ExportCsvButton,
  FormActions,
  IconButton,
  PrintButton,
  ResetFilterButton,
} from '../components/ui/actions';

const LEDGER_FILTERS = [
  ['all', 'Tất cả'],
  ['thu', 'Phiếu thu'],
  ['chi', 'Phiếu chi'],
] as const;

const CONDOLENCE_NOTE = 'Chi phúng viếng theo định mức dòng họ';

interface LedgerRow {
  id: string;
  type: 'thu' | 'chi';
  date: string;
  memberId: string;
  reasonId: string;
  amount: number;
  thuQuyId: string;
  note: string;
  achievementId: string | null;
}

export const ClanFundPage: React.FC = () => {
  const {
    db,
    activeTree,
    currentUser,
    treeMembers,
    treeReceipts,
    treeExpenses,
    treeAchievements,
    treeDeaths,
    fundSummary,
    dinhMucPhungVieng,
    prefill,
    clearPrefill,
    canWrite,
    replaceTreeFundLocal,
  } = useGenealogy();

  const editable = canWrite('quy-dong-ho');
  const [voucherType, setVoucherType] = useState<'thu' | 'chi'>('thu');
  const [ledgerFilter, setLedgerFilter] = useEntryState<'all' | 'thu' | 'chi'>('so-quy', 'all');
  const [period, setPeriod] = useEntryState<Period>('so-quy-ky', ALL_TIME);
  const [editing, setEditing] = useState<LedgerRow | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const thuReasons = useMemo(
    () => db.loaiThuChi.filter((l) => l.phanLoai === 'Thu'),
    [db.loaiThuChi]
  );
  const chiReasons = useMemo(
    () => db.loaiThuChi.filter((l) => l.phanLoai === 'Chi'),
    [db.loaiThuChi]
  );

  const [maThanhVienGD, setMaThanhVienGD] = useState('');
  const [ngayGD, setNgayGD] = useState(todayIso());
  const [maLoaiThuChi, setMaLoaiThuChi] = useState('');
  const [soTien, setSoTien] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [maGhiNhan, setMaGhiNhan] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const unsaved = useUnsaved<HTMLFormElement>([
    maThanhVienGD,
    ngayGD,
    maLoaiThuChi,
    soTien,
    ghiChu,
    maGhiNhan,
  ]);
  const [loadFailed, setLoadFailed] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const refreshFund = async (treeId: string, signal?: AbortSignal) => {
    const [receipts, expenses, summary] = await Promise.all([
      fetchFundReceipts(treeId, signal),
      fetchFundDisbursements(treeId, signal),
      fetchFundSummary(treeId, signal),
    ]);
    if (signal?.aborted) return;
    const failed = [receipts, expenses, summary].find((result) => !result.ok);
    if (failed || !receipts.data || !expenses.data || !summary.data) {
      setLoadFailed(failed?.message ?? 'Không thể tải sổ quỹ.');
      return;
    }
    setLoadFailed(null);
    replaceTreeFundLocal(treeId, receipts.data, expenses.data);
  };
  useEffect(() => {
    if (!activeTree) return;
    const controller = new AbortController();
    void refreshFund(activeTree.maCayGiaPha, controller.signal);
    return () => controller.abort();
  }, [activeTree?.maCayGiaPha]);

  const quotaOf = (achievementId: string) => {
    const record = treeAchievements.find((a) => a.maGhiNhan === achievementId);
    return db.loaiThanhTich.find((t) => t.maLoaiThanhTich === record?.maLoaiThanhTich)
      ?.dinhMucKhenThuong;
  };

  const chooseAchievement = (id: string) => {
    setMaGhiNhan(id);
    const quota = quotaOf(id);
    if (quota !== undefined) setSoTien(String(quota));
  };

  /** Các phiếu khác, không tính phiếu đang sửa. */
  const otherReceipts = treeReceipts.filter((r) => r.maPhieuThu !== editing?.id);
  const otherExpenses = treeExpenses.filter((e) => e.maPhieuChi !== editing?.id);

  const deathOf = (memberId: string) => treeDeaths.find((k) => k.maThanhVien === memberId);

  /** Điền sẵn phần định mức phúng viếng còn lại; người còn sống là phiếu thăm hỏi nên không ghi chú phúng viếng. */
  const suggestCondolence = (memberId: string) => {
    const death = deathOf(memberId);
    const { total } = condolencePaid(death, otherExpenses, chiReasons);
    const remaining = dinhMucPhungVieng - total;
    setSoTien(remaining > 0 ? String(remaining) : '');
    setGhiChu((note) => {
      if (death) return note || CONDOLENCE_NOTE;
      return note === CONDOLENCE_NOTE ? '' : note;
    });
  };

  const handleReasonChange = (code: string, memberId = maThanhVienGD) => {
    setMaLoaiThuChi(code);
    setMaGhiNhan('');
    const reason = chiReasons.find((l) => l.maLoaiThuChi === code);
    if (reason && isCondolenceReason(reason)) {
      suggestCondolence(memberId);
      return;
    }
    // Số tiền và ghi chú điền sẵn theo định mức không dùng cho lý do khác
    if (isReward || isCondolence) setSoTien('');
    if (ghiChu === CONDOLENCE_NOTE) setGhiChu('');
  };

  const handleMemberChange = (memberId: string) => {
    setMaThanhVienGD(memberId);
    setMaGhiNhan('');
    if (isCondolence) suggestCondolence(memberId);
  };

  // Mở từ màn hình Thành tích hoặc Kết thúc: điền sẵn phiếu chi khen thưởng, phúng viếng
  useEffect(() => {
    if (prefill?.screen !== 'quy-dong-ho') return;
    setVoucherType('chi');
    setMaThanhVienGD(prefill.memberId ?? '');
    const reason = chiReasons.find(prefill.condolence ? isCondolenceReason : isRewardReason);
    if (reason) handleReasonChange(reason.maLoaiThuChi, prefill.memberId ?? '');
    if (prefill.achievementId) chooseAchievement(prefill.achievementId);
    clearPrefill();
  }, [prefill, clearPrefill]);

  // Đổi sang cây khác thì người đã chọn không còn thuộc danh sách
  useEffect(() => {
    if (!maThanhVienGD || treeMembers.some((m) => m.maThanhVien === maThanhVienGD)) return;
    if (editing) cancelEdit();
    else {
      setMaThanhVienGD('');
      setMaGhiNhan('');
    }
  }, [treeMembers, maThanhVienGD]);

  const resetForm = () => {
    setEditing(null);
    setMaThanhVienGD('');
    setMaLoaiThuChi('');
    setMaGhiNhan('');
    setSoTien('');
    setGhiChu('');
    setErrors({});
    unsaved.settle();
  };

  const handleSwitchVoucherType = (next: 'thu' | 'chi') => {
    if (next === voucherType) return;
    guardUnsaved(() => {
      setVoucherType(next);
      resetForm();
      setFeedback(null);
    });
  };

  const startEdit = (row: LedgerRow) => {
    setEditing(row);
    setVoucherType(row.type);
    setMaThanhVienGD(row.memberId);
    setMaLoaiThuChi(row.reasonId);
    setMaGhiNhan(row.achievementId ?? '');
    setNgayGD(row.date);
    setSoTien(String(row.amount));
    setGhiChu(row.note);
    setErrors({});
    setFeedback(null);
    unsaved.settle();
    revealForm(formRef.current);
  };

  const cancelEdit = () => {
    resetForm();
    setNgayGD(todayIso());
  };

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );

  const thuQuyMember = useMemo(() => {
    if (currentUser?.maThanhVien) {
      const m = db.thanhVien.find((t) => t.maThanhVien === currentUser.maThanhVien);
      if (m) return m;
    }
    return undefined;
  }, [currentUser, db.thanhVien, treeMembers]);

  const isThu = voucherType === 'thu';
  const selectedReason = db.loaiThuChi.find((l) => l.maLoaiThuChi === maLoaiThuChi);
  const isReward = Boolean(selectedReason && isRewardReason(selectedReason));
  const isCondolence = Boolean(selectedReason && isCondolenceReason(selectedReason));
  const quota = isReward ? quotaOf(maGhiNhan) : isCondolence ? dinhMucPhungVieng : undefined;
  const death = deathOf(maThanhVienGD);
  const paid =
    isCondolence && death && ngayGD >= death.ngayGioMat.slice(0, 10)
      ? condolencePaid(death, otherExpenses, chiReasons)
      : { total: 0, codes: '' };
  // Định mức mới không áp dụng lại cho phiếu cũ, nên số tiền đang có trên phiếu luôn giữ được
  const keepsQuotaTarget =
    editing?.memberId === maThanhVienGD &&
    editing.reasonId === maLoaiThuChi &&
    (editing.achievementId ?? '') === maGhiNhan;
  const maxAmount =
    quota === undefined
      ? MAX_VOUCHER_AMOUNT
      : Math.max(quota - paid.total, keepsQuotaTarget ? editing.amount : 0, 0);

  const checkAmount = () => {
    if (quota === undefined || maxAmount > 0) {
      return checkInteger(soTien, 'số tiền', { min: 1, max: maxAmount, format: formatVND });
    }
    return quota === 0
      ? 'Định mức hiện là 0 đ nên không chi được.'
      : `Đã chi đủ định mức ${formatVND(quota)} cho người này ở phiếu ${paid.codes}, không chi thêm được.`;
  };

  const amountHint = () => {
    if (paid.total > 0 && quota !== undefined) {
      return `Định mức ${formatVND(quota)}, đã chi ${formatVND(paid.total)} ở phiếu ${paid.codes}, còn được chi ${formatVND(Math.max(0, quota - paid.total))}`;
    }
    if (quota !== undefined) return `Định mức tối đa ${formatVND(quota)}`;
    return isThu ? undefined : `Còn chi được ${formatVND(available)}`;
  };

  /** QĐ8: chỉ thưởng theo thành tích của chính người nhận, mỗi thành tích một lần. */
  const memberAchievements = treeAchievements
    .filter((a) => a.maThanhVien === maThanhVienGD)
    .map((a) => ({
      ...a,
      tenLoai:
        db.loaiThanhTich.find((t) => t.maLoaiThanhTich === a.maLoaiThanhTich)?.tenLoaiThanhTich ??
        'Thành tích',
      phieuDaChi: otherExpenses.find((e) => e.maGhiNhan === a.maGhiNhan)?.maPhieuChi,
    }));

  const available = isValidDateInput(ngayGD)
    ? availableOn(ngayGD, otherReceipts, otherExpenses)
    : fundSummary.balance;
  const overdraftError =
    !isThu && Number(soTien) > available
      ? `Vượt số dư quỹ: ngày ${isValidDateInput(ngayGD) ? formatDateVN(ngayGD) : 'này'} chỉ còn chi được ${formatVND(available)}.`
      : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTree || saving) return;
    const problems = collectErrors({
      memberId: requireChoice(maThanhVienGD, isThu ? 'người đóng góp' : 'người nhận tiền'),
      reasonId: requireChoice(maLoaiThuChi, isThu ? 'nội dung thu' : 'lý do chi'),
      date:
        checkDate(ngayGD, isThu ? 'ngày thu' : 'ngày chi') ??
        (ngayGD > todayIso() ? 'Ngày lập phiếu không được ở tương lai.' : undefined),
      achievementId: isReward ? requireChoice(maGhiNhan, 'thành tích được thưởng') : undefined,
      amount: checkAmount(),
    });
    setErrors(problems);
    setFeedback(null);
    if (Object.keys(problems).length > 0 || overdraftError) return;

    setSaving(true);
    const payload = {
      memberId: maThanhVienGD,
      reasonId: maLoaiThuChi,
      date: ngayGD,
      amount: Number(soTien),
      note: ghiChu,
      achievementId: isReward ? maGhiNhan : undefined,
    };
    const treeId = activeTree.maCayGiaPha;
    const [create, update] = isThu
      ? [createFundReceipt, updateFundReceipt]
      : [createFundDisbursement, updateFundDisbursement];
    const res = await (editing ? update(treeId, editing.id, payload) : create(treeId, payload));
    if (res.ok) {
      await refreshFund(treeId);
      cancelEdit();
      // Phiếu nằm ngoài kỳ đang xem thì mở lại cả sổ để thấy ngay phiếu vừa lưu
      if ((period.from && ngayGD < period.from) || (period.to && ngayGD > period.to)) {
        setPeriod(ALL_TIME);
      }
      focusFirstField(formRef.current);
      setFeedback({ type: 'success', message: res.message });
    } else {
      setErrors(res.fieldErrors ?? {});
      setFeedback({ type: 'error', message: res.message });
    }
    setSaving(false);
  };

  const handleDelete = async (kind: 'thu' | 'chi', id: string) => {
    if (!activeTree) return;
    setFeedback(null);
    const res =
      kind === 'thu'
        ? await deleteFundReceipt(activeTree.maCayGiaPha, id)
        : await deleteFundDisbursement(activeTree.maCayGiaPha, id);
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) {
      if (editing?.id === id) cancelEdit();
      await refreshFund(activeTree.maCayGiaPha);
    }
  };

  const allRows = useMemo<LedgerRow[]>(() => {
    const ins = treeReceipts.map((r) => ({
      id: r.maPhieuThu,
      type: 'thu' as const,
      date: r.ngayThu,
      memberId: r.maThanhVienDong,
      reasonId: r.maLoaiThuChi,
      amount: r.soTienThu,
      thuQuyId: r.maThuQuy,
      note: r.ghiChu,
      achievementId: null,
    }));
    const outs = treeExpenses.map((e) => ({
      id: e.maPhieuChi,
      type: 'chi' as const,
      date: e.ngayChi,
      memberId: e.maThanhVienNhan,
      reasonId: e.maLoaiThuChi,
      amount: e.soTienChi,
      thuQuyId: e.maThuQuy,
      note: e.ghiChu,
      achievementId: e.maGhiNhan,
    }));
    return [...ins, ...outs].sort(
      (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
    );
  }, [treeReceipts, treeExpenses]);

  const periodValid = Object.keys(checkPeriod(period)).length === 0;
  const periodRows = periodValid
    ? allRows.filter(
        (row) => (!period.from || row.date >= period.from) && (!period.to || row.date <= period.to)
      )
    : [];
  const ledgerRows = periodRows.filter(
    (row) => ledgerFilter === 'all' || row.type === ledgerFilter
  );
  const sumOf = (rows: LedgerRow[], type: 'thu' | 'chi') =>
    rows.reduce((sum, row) => (row.type === type ? sum + row.amount : sum), 0);
  /** Tồn quỹ khi hết ngày `day` (hoặc trước ngày đó). */
  const balanceAt = (day: string, inclusive = true) => {
    const rows = allRows.filter((row) => row.date < day || (inclusive && row.date === day));
    return sumOf(rows, 'thu') - sumOf(rows, 'chi');
  };
  const opening = period.from ? balanceAt(period.from, false) : 0;
  const totalIn = sumOf(periodRows, 'thu');
  const totalOut = sumOf(periodRows, 'chi');
  const periodTotals = [
    ['Tồn đầu kỳ', opening],
    ['Tổng thu trong kỳ', totalIn],
    ['Tổng chi trong kỳ', totalOut],
    ['Tồn cuối kỳ', opening + totalIn - totalOut],
  ] as const;
  const criteria = [
    periodLabel(period),
    ledgerFilter !== 'all' && `Chỉ liệt kê ${ledgerFilter === 'thu' ? 'phiếu thu' : 'phiếu chi'}`,
  ]
    .filter(Boolean)
    .join('. ');

  const firstDay = allRows[allRows.length - 1]?.date ?? todayIso();
  const chartGroups = useMemo(() => {
    if (!periodValid || allRows.length === 0) return [];
    const today = todayIso();
    const from = period.from > firstDay ? period.from : firstDay;
    const to = period.to && period.to < today ? period.to : today;
    return from > to ? [] : timeGroups(from, to);
  }, [allRows, period.from, period.to, periodValid, firstDay]);
  const inMillions = (amount: number) => amount / 1_000_000;
  const charts = chartGroups.length > 0 && (
    <>
      <ColumnChart
        title="Thu và chi theo thời gian"
        unit="triệu đồng"
        series={[
          { name: 'Thu', color: 1 },
          { name: 'Chi', color: 2 },
        ]}
        groups={chartGroups.map((group) => {
          const rows = periodRows.filter((row) => row.date >= group.from && row.date <= group.to);
          return {
            label: group.label,
            values: [inMillions(sumOf(rows, 'thu')), inMillions(sumOf(rows, 'chi'))],
          };
        })}
      />
      <ColumnChart
        title="Tồn quỹ cuối mỗi mốc thời gian"
        unit="triệu đồng"
        series={[{ name: 'Tồn quỹ', color: 3 }]}
        groups={chartGroups.map((group) => ({
          label: group.label,
          values: [inMillions(balanceAt(period.to && period.to < group.to ? period.to : group.to))],
        }))}
      />
    </>
  );

  const [voucher, setVoucher] = useState<LedgerRow | null>(null);
  const printVoucher = (row: LedgerRow) => {
    flushSync(() => setVoucher(row));
    window.print();
    setVoucher(null);
  };
  const nameOf = (id: string) => db.thanhVien.find((m) => m.maThanhVien === id)?.hoTen ?? id;
  const achievementNameOf = (id: string | null) => {
    const record = treeAchievements.find((a) => a.maGhiNhan === id);
    return db.loaiThanhTich.find((t) => t.maLoaiThanhTich === record?.maLoaiThanhTich)
      ?.tenLoaiThanhTich;
  };
  const reasonOf = (id: string) => db.loaiThuChi.find((l) => l.maLoaiThuChi === id)?.tenLoaiThuChi;
  const contentOf = (row: LedgerRow) =>
    [reasonOf(row.reasonId), achievementNameOf(row.achievementId), row.note]
      .filter(Boolean)
      .join('. ');

  const handleExport = () =>
    downloadCsv(
      `SoQuy_${activeTree?.maCayGiaPha}${period.from && `_tu_${period.from}`}${period.to && `_den_${period.to}`}.csv`,
      [
        'Mã phiếu',
        'Loại',
        'Ngày lập',
        'Thành viên đóng / nhận',
        'Nội dung',
        'Số tiền (đ)',
        'Thủ quỹ',
      ],
      [
        ...ledgerRows.map((row) => [
          row.id,
          row.type === 'thu' ? 'Thu' : 'Chi',
          formatDateVN(row.date),
          nameOf(row.memberId),
          contentOf(row),
          row.type === 'thu' ? row.amount : -row.amount,
          nameOf(row.thuQuyId),
        ]),
        ...periodTotals.map(([label, amount]) => ['', '', '', '', label, amount, '']),
      ],
      ['Sổ quỹ thu – chi dòng họ', activeTree?.tenCayGiaPha ?? '', criteria]
    );

  return (
    <div>
      {voucher ? (
        <PrintSheet
          title={voucher.type === 'thu' ? 'PHIẾU THU QUỸ DÒNG HỌ' : 'PHIẾU CHI QUỸ DÒNG HỌ'}
          subtitle={activeTree?.tenCayGiaPha}
          criteria={[`Số phiếu: ${voucher.id}`]}
        >
          <table className="print-table">
            <tbody>
              <tr>
                <td>
                  {voucher.type === 'thu' ? 'Người đóng góp' : 'Người nhận'}:{' '}
                  {nameOf(voucher.memberId)}
                </td>
                <td>
                  {voucher.type === 'thu' ? 'Ngày thu' : 'Ngày chi'}: {formatDateVN(voucher.date)}
                </td>
              </tr>
              <tr>
                <td>
                  {voucher.type === 'thu' ? 'Nội dung thu' : 'Lý do chi'}:{' '}
                  {reasonOf(voucher.reasonId)}
                </td>
                <td>
                  {voucher.type === 'thu' ? 'Số tiền thu' : 'Số tiền chi'}:{' '}
                  {formatVND(voucher.amount)}
                </td>
              </tr>
              <tr>
                <td>Thủ quỹ: {nameOf(voucher.thuQuyId)}</td>
                <td>Ghi chú: {voucher.note}</td>
              </tr>
              {voucher.achievementId && (
                <tr>
                  <td colSpan={2}>Thành tích: {achievementNameOf(voucher.achievementId)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </PrintSheet>
      ) : (
        <PrintSheet
          title="SỔ QUỸ THU – CHI DÒNG HỌ"
          subtitle={activeTree?.tenCayGiaPha}
          criteria={[criteria]}
        >
          <table className="print-table print-table-dense">
            <thead>
              <tr>
                <th style={{ width: '9%' }}>Mã phiếu</th>
                <th style={{ width: '9%' }}>Loại</th>
                <th style={{ width: '13%' }}>Ngày lập</th>
                <th style={{ width: '16%' }}>Thành viên đóng / nhận</th>
                <th>Nội dung / Lý do</th>
                <th style={{ width: '15%' }}>Số tiền</th>
                <th style={{ width: '14%' }}>Thủ quỹ</th>
              </tr>
            </thead>
            <tbody>
              {ledgerRows.map((row) => (
                <tr key={row.id}>
                  <td>{row.id}</td>
                  <td>{row.type === 'thu' ? 'Thu' : 'Chi'}</td>
                  <td>{formatDateVN(row.date)}</td>
                  <td>{nameOf(row.memberId)}</td>
                  <td>{contentOf(row)}</td>
                  <td style={{ textAlign: 'right' }}>
                    {row.type === 'thu' ? '+' : '−'}
                    {formatVND(row.amount)}
                  </td>
                  <td>{nameOf(row.thuQuyId)}</td>
                </tr>
              ))}
              {ledgerRows.length === 0 && (
                <tr>
                  <td colSpan={7}>Không có phiếu thu chi nào trong kỳ này.</td>
                </tr>
              )}
              {periodTotals.map(([label, amount]) => (
                <tr key={label} className="print-total">
                  <td colSpan={5}>{label}</td>
                  <td style={{ textAlign: 'right' }}>{formatVND(amount)}</td>
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
          {charts}
          <p className="print-footer">
            {ledgerRows.length} chứng từ. Ngày in: {formatDateVN(todayIso())}
          </p>
        </PrintSheet>
      )}
      <PageHeader
        badge="Tài chính dòng họ"
        title="Thu chi quỹ dòng họ"
        subtitle="Lập phiếu thu, phiếu chi khen thưởng hoặc phúng viếng và xem sổ quỹ theo từng kỳ."
        actions={
          <>
            <ExportCsvButton onClick={handleExport} disabled={!periodValid} />
            <PrintButton onClick={() => window.print()} disabled={!periodValid} />
          </>
        }
      />

      <div className="lacquer-panel relative mb-6 grid grid-cols-1 rounded-[3px] border border-line divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
        <BrassCorner position="tl" />
        <BrassCorner position="br" />

        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between text-sm font-semibold text-muted">
            <span>Tổng thu lũy kế</span>
            <ArrowDownLeft className="h-4 w-4" />
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-strong">
            +{formatVND(fundSummary.totalIn)}
          </div>
          <div className="mt-1 text-sm text-muted">{treeReceipts.length} chứng từ thu</div>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between text-sm font-semibold text-muted">
            <span>Tổng chi lũy kế</span>
            <ArrowUpRight className="h-4 w-4" />
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-strong">
            −{formatVND(fundSummary.totalOut)}
          </div>
          <div className="mt-1 text-sm text-muted">{treeExpenses.length} chứng từ chi</div>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center justify-between text-sm font-semibold text-muted">
            <span>Số dư quỹ hiện tại</span>
            <AncientCoinIcon size={18} />
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-action">
            {formatVND(fundSummary.balance)}
          </div>
          <div className="mt-1 text-sm text-muted">Không cho lập phiếu chi vượt số dư</div>
        </div>
      </div>

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {loadFailed && (
        <FeedbackBanner
          type="error"
          message={loadFailed}
          onRetry={() => activeTree && void refreshFund(activeTree.maCayGiaPha)}
          onClose={() => setLoadFailed(null)}
        />
      )}

      {editable && (
        <div ref={formRef} className="mb-6 scroll-mt-20">
          <HeritageCard
            title={
              editing
                ? `Sửa ${isThu ? 'phiếu thu' : 'phiếu chi'} ${editing.id}`
                : isThu
                  ? 'Lập phiếu thu quỹ dòng họ'
                  : 'Lập phiếu chi quỹ dòng họ'
            }
            headerRight={
              !editing && (
                <SegmentedControl
                  label="Loại phiếu"
                  options={[
                    ['thu', 'Phiếu thu'],
                    ['chi', 'Phiếu chi'],
                  ]}
                  value={voucherType}
                  onChange={handleSwitchVoucherType}
                />
              )
            }
          >
            <HeritageForm
              errors={errors}
              unsaved={unsaved}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div
                className={`grid grid-cols-1 items-start gap-4 md:grid-cols-2 ${editing ? 'lg:grid-cols-[0.45fr_1.2fr_1.5fr_0.9fr_0.9fr]' : 'lg:grid-cols-[1fr_1.4fr_0.8fr_1fr]'}`}
              >
                {editing && (
                  <Field label="Mã phiếu">
                    <input type="text" readOnly value={editing.id} className="heritage-input" />
                  </Field>
                )}
                <Field
                  label={isThu ? 'Người đóng góp' : 'Người nhận tiền'}
                  required
                  error={errors.memberId}
                >
                  <select
                    value={maThanhVienGD}
                    onChange={(e) => handleMemberChange(e.target.value)}
                    className="heritage-input"
                  >
                    <option value="">
                      {treeMembers.length > 0 ? '— Chọn thành viên —' : 'Cây chưa có thành viên'}
                    </option>
                    {treeMembers.map((m) => (
                      <option key={m.maThanhVien} value={m.maThanhVien}>
                        {m.hoTen} (Đời {m.doi})
                      </option>
                    ))}
                  </select>
                </Field>

                <Field
                  label={isThu ? 'Nội dung thu' : 'Lý do chi'}
                  required
                  error={errors.reasonId}
                >
                  <select
                    value={maLoaiThuChi}
                    onChange={(e) => handleReasonChange(e.target.value)}
                    className="heritage-input"
                  >
                    <option value="">— Chọn —</option>
                    {(isThu ? thuReasons : chiReasons).map((l) => (
                      <option key={l.maLoaiThuChi} value={l.maLoaiThuChi}>
                        {l.tenLoaiThuChi}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label={isThu ? 'Ngày thu' : 'Ngày chi'} required error={errors.date}>
                  <DateInput value={ngayGD} onChange={setNgayGD} />
                </Field>

                <Field label="Thủ quỹ lập phiếu">
                  <input
                    type="text"
                    readOnly
                    value={
                      editing
                        ? nameOf(editing.thuQuyId)
                        : (thuQuyMember?.hoTen ?? currentUser?.hoTenHienThi ?? 'Thủ quỹ')
                    }
                    className="heritage-input"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-12">
                {isReward && (
                  <Field
                    className="md:col-span-5"
                    label="Thành tích được thưởng"
                    required
                    error={errors.achievementId}
                    hint={
                      maThanhVienGD && memberAchievements.length === 0
                        ? 'Người nhận chưa có thành tích nào được ghi nhận.'
                        : 'Mỗi thành tích chỉ được thưởng một lần.'
                    }
                  >
                    <select
                      value={maGhiNhan}
                      onChange={(e) => chooseAchievement(e.target.value)}
                      className="heritage-input"
                    >
                      <option value="">
                        {maThanhVienGD ? '— Chọn thành tích —' : 'Hãy chọn người nhận trước'}
                      </option>
                      {memberAchievements.map((a) => (
                        <option
                          key={a.maGhiNhan}
                          value={a.maGhiNhan}
                          disabled={Boolean(a.phieuDaChi)}
                        >
                          {a.tenLoai} ({formatDateVN(a.ngayPhatSinh)})
                          {a.phieuDaChi ? `, đã thưởng ở phiếu ${a.phieuDaChi}` : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}

                <Field
                  className={isReward ? 'md:col-span-3' : 'md:col-span-4'}
                  label={isThu ? 'Số tiền thu (đ)' : 'Số tiền chi (đ)'}
                  required
                  error={errors.amount ?? overdraftError}
                  hint={amountHint()}
                >
                  <MoneyInput value={soTien} onChange={setSoTien} className="font-bold" />
                </Field>

                <Field
                  className={isReward ? 'md:col-span-4' : 'md:col-span-8'}
                  label="Diễn giải / Ghi chú"
                  error={errors.note}
                >
                  <input
                    type="text"
                    maxLength={500}
                    value={ghiChu}
                    onChange={(e) => setGhiChu(e.target.value)}
                    placeholder="Ví dụ: đóng góp tu sửa nhà thờ họ"
                    className="heritage-input"
                  />
                </Field>
              </div>

              <FormActions onCancel={cancelEdit} saving={saving} />
            </HeritageForm>
          </HeritageCard>
        </div>
      )}

      {/* Fund Ledger */}
      <HeritageCard
        title="Sổ quỹ thu chi"
        badge={`${ledgerRows.length} chứng từ`}
        subtitle={periodValid ? criteria : 'Hãy sửa ô ngày đang báo lỗi để xem sổ quỹ.'}
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap items-start gap-3 px-5 py-4">
          <PeriodPicker
            value={period}
            firstYear={Number(firstDay.slice(0, 4))}
            onChange={setPeriod}
          />
          <Field label="Loại phiếu" className="w-24">
            <select
              value={ledgerFilter}
              onChange={(e) => setLedgerFilter(e.target.value as typeof ledgerFilter)}
              className="heritage-input"
            >
              {LEDGER_FILTERS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <ResetFilterButton
            className="ml-auto mt-[1.6rem]"
            onClick={() => {
              setPeriod(ALL_TIME);
              setLedgerFilter('all');
            }}
          />
        </div>
        {periodValid && (
          <dl className="grid grid-cols-2 border-y border-line bg-well md:grid-cols-4">
            {periodTotals.map(([label, amount]) => (
              <div key={label} className="px-5 py-2.5">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="text-base font-bold tabular-nums text-strong">
                  {formatVND(amount)}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {charts && (
          <div className="grid grid-cols-1 gap-x-8 gap-y-6 border-b border-line px-5 py-4 xl:grid-cols-2">
            {charts}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Loại</th>
                <th>Ngày lập</th>
                <th>Người đóng, nhận</th>
                <th>Nội dung</th>
                <th className="text-right">Số tiền</th>
                <th>Thủ quỹ</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {ledgerRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="cell-empty">
                    {allRows.length === 0
                      ? 'Cây gia phả này chưa có phiếu thu chi nào.'
                      : 'Không có phiếu thu chi nào trong kỳ này.'}
                  </td>
                </tr>
              ) : (
                ledgerRows.map((row) => {
                  const person = memberById.get(row.memberId);
                  const thuQuy = db.thanhVien.find((m) => m.maThanhVien === row.thuQuyId);
                  const reason = db.loaiThuChi.find((l) => l.maLoaiThuChi === row.reasonId);
                  return (
                    <tr key={row.id}>
                      <td className="whitespace-nowrap font-bold text-muted">{row.id}</td>
                      <td>
                        <StatusBadge variant={row.type === 'thu' ? 'success' : 'neutral'}>
                          {row.type === 'thu' ? 'Phiếu thu' : 'Phiếu chi'}
                        </StatusBadge>
                      </td>
                      <td className="text-normal">{formatDateVN(row.date)}</td>
                      <td className="cell-text font-semibold text-strong">
                        {person?.hoTen ?? row.memberId}
                      </td>
                      <td className="cell-text">
                        <div className="font-semibold text-strong">
                          {reason?.tenLoaiThuChi ?? '—'}
                        </div>
                        {row.achievementId && (
                          <div className="mt-0.5">{achievementNameOf(row.achievementId)}</div>
                        )}
                        {row.note && <div className="mt-0.5 text-muted">{row.note}</div>}
                      </td>
                      <td className="whitespace-nowrap text-right font-bold text-strong">
                        {row.type === 'thu' ? '+' : '−'}
                        {formatVND(row.amount)}
                      </td>
                      <td className="text-muted">{thuQuy?.hoTen ?? 'Thủ quỹ'}</td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <IconButton
                            icon={Printer}
                            label={`In phiếu ${row.id}`}
                            onClick={() => printVoucher(row)}
                          />
                          {editable && (
                            <>
                              <EditButton
                                iconOnly
                                what={`phiếu ${row.id}`}
                                onClick={() => guardUnsaved(() => startEdit(row))}
                              />
                              <DeleteButton
                                iconOnly
                                what={`phiếu ${row.type} ${row.id}`}
                                consequence={`Phiếu ${formatVND(row.amount)} ngày ${formatDateVN(row.date)} của ${nameOf(row.memberId)} bị xóa khỏi sổ quỹ, không lấy lại được. Số dư quỹ ${row.type === 'thu' ? 'giảm' : 'tăng'} đúng số tiền này.`}
                                onConfirm={() => void handleDelete(row.type, row.id)}
                              />
                            </>
                          )}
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
