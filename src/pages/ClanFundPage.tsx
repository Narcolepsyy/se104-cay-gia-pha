import React, { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Printer,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { formatDateVN, formatVND, todayIso } from '../utils/format';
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
import { AncientCoinIcon } from '../components/ui/ArchivalIcons';
import { BrassCorner } from '../components/ui/HeritageArt';
import { createFundDisbursement, createFundReceipt, deleteFundDisbursement, deleteFundReceipt, fetchFundDisbursements, fetchFundReceipts, fetchFundSummary } from '../services/fundApi';

export const ClanFundPage: React.FC = () => {
  const {
    db,
    activeTree,
    currentUser,
    treeMembers,
    treeReceipts,
    treeExpenses,
    treeAchievements,
    fundSummary,
    dinhMucPhungVieng,
    prefill,
    clearPrefill,
    canWrite,
    replaceTreeFundLocal,
  } = useGenealogy();

  const editable = canWrite('quy-dong-ho');
  const [voucherType, setVoucherType] = useState<'thu' | 'chi'>('thu');
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'thu' | 'chi'>('all');

  const thuReasons = useMemo(
    () => db.loaiThuChi.filter((l) => l.phanLoai === 'Thu'),
    [db.loaiThuChi]
  );
  const chiReasons = useMemo(
    () => db.loaiThuChi.filter((l) => l.phanLoai === 'Chi'),
    [db.loaiThuChi]
  );

  const defaultMemberId = useMemo(
    () =>
      treeMembers.find((m) => m.trangThai === 'Còn sống')?.maThanhVien ??
      treeMembers[0]?.maThanhVien ??
      '',
    [treeMembers]
  );

  const [maThanhVienGD, setMaThanhVienGD] = useState(defaultMemberId);
  const [ngayGD, setNgayGD] = useState(todayIso());
  const [maLoaiThuChi, setMaLoaiThuChi] = useState(thuReasons[0]?.maLoaiThuChi ?? '');
  const [soTien, setSoTien] = useState('2000000');
  const [ghiChu, setGhiChu] = useState('');
  const [selectedAwardType, setSelectedAwardType] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const refreshFund = async (treeId: string, signal?: AbortSignal) => {
    const [receipts, expenses, summary] = await Promise.all([
      fetchFundReceipts(treeId, signal), fetchFundDisbursements(treeId, signal), fetchFundSummary(treeId, signal),
    ]);
    if (signal?.aborted) return;
    const failed = [receipts, expenses, summary].find(result => !result.ok);
    if (failed || !receipts.data || !expenses.data || !summary.data) {
      setFeedback({ type: 'error', message: failed?.message ?? 'Không thể tải sổ quỹ.' });
      return;
    }
    replaceTreeFundLocal(treeId, receipts.data, expenses.data);
  };
  useEffect(() => {
    if (!activeTree) return;
    const controller = new AbortController();
    void refreshFund(activeTree.maCayGiaPha, controller.signal);
    return () => controller.abort();
  }, [activeTree?.maCayGiaPha]);

  useEffect(() => {
    if (prefill?.screen === 'quy-dong-ho') {
      if (prefill.fundTab) setVoucherType(prefill.fundTab);
      if (prefill.memberId) setMaThanhVienGD(prefill.memberId);
      if (prefill.fundReasonCode) setMaLoaiThuChi(prefill.fundReasonCode);
      if (prefill.fundAmount) setSoTien(String(prefill.fundAmount));
      if (prefill.fundNote) setGhiChu(prefill.fundNote);
      if (prefill.fundAwardType) setSelectedAwardType(prefill.fundAwardType);
      clearPrefill();
    }
  }, [prefill, clearPrefill]);

  useEffect(() => {
    if (treeMembers.length > 0 && !treeMembers.some((m) => m.maThanhVien === maThanhVienGD)) {
      setMaThanhVienGD(defaultMemberId);
    }
  }, [treeMembers, maThanhVienGD, defaultMemberId]);

  const handleSwitchVoucherType = (next: 'thu' | 'chi') => {
    setVoucherType(next);
    const list = next === 'thu' ? thuReasons : chiReasons;
    if (list[0]) setMaLoaiThuChi(list[0].maLoaiThuChi);
    setSelectedAwardType('');
    setFeedback(null);
  };

  const handleReasonChange = (code: string) => {
    setMaLoaiThuChi(code);
    const found = db.loaiThuChi.find((l) => l.maLoaiThuChi === code);
    if (voucherType === 'chi' && found?.tenLoaiThuChi.toLowerCase().includes('phúng viếng')) {
      setSoTien(String(dinhMucPhungVieng));
      setGhiChu('Chi phúng viếng theo định mức dòng họ');
    }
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

  const numericAmount = Number(soTien) || 0;
  const isReward =
    voucherType === 'chi' &&
    (maLoaiThuChi === 'LTC04' ||
      Boolean(
        chiReasons
          .find((l) => l.maLoaiThuChi === maLoaiThuChi)
          ?.tenLoaiThuChi.toLowerCase()
          .includes('khen thưởng')
      ));
  /** QĐ8: chỉ thưởng theo thành tích đã ghi nhận của chính người nhận. */
  const awardOptions = useMemo(() => {
    const earned = new Set(
      treeAchievements.filter((a) => a.maThanhVien === maThanhVienGD).map((a) => a.maLoaiThanhTich)
    );
    return db.loaiThanhTich.filter((t) => earned.has(t.maLoaiThanhTich));
  }, [treeAchievements, maThanhVienGD, db.loaiThanhTich]);
  const awardType = awardOptions.find((t) => t.maLoaiThanhTich === selectedAwardType);
  const wouldOverdraft = voucherType === 'chi' && numericAmount > fundSummary.balance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTree) return;
    const payload = { memberId: maThanhVienGD, reasonId: maLoaiThuChi, date: ngayGD, amount: numericAmount, note: ghiChu, achievementTypeId: isReward ? awardType?.maLoaiThanhTich : undefined };
    if (voucherType === 'thu') {
      const res = await createFundReceipt(activeTree.maCayGiaPha, payload);
      setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
      if (res.ok) { setGhiChu(''); await refreshFund(activeTree.maCayGiaPha); }
    } else {
      const res = await createFundDisbursement(activeTree.maCayGiaPha, payload);
      setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
      if (res.ok) { setGhiChu(''); await refreshFund(activeTree.maCayGiaPha); }
    }
  };

  const handleDelete = async (kind: 'thu' | 'chi', id: string) => {
    if (!activeTree) return;
    const res = kind === 'thu' ? await deleteFundReceipt(activeTree.maCayGiaPha, id) : await deleteFundDisbursement(activeTree.maCayGiaPha, id);
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) await refreshFund(activeTree.maCayGiaPha);
  };

  const ledgerRows = useMemo(() => {
    const ins = treeReceipts.map((r) => ({
      id: r.maPhieuThu,
      type: 'thu' as const,
      date: r.ngayThu,
      memberId: r.maThanhVienDong,
      reasonId: r.maLoaiThuChi,
      amount: r.soTienThu,
      thuQuyId: r.maThuQuy,
      note: r.ghiChu,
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
    }));
    return [...ins, ...outs]
      .filter((row) => ledgerFilter === 'all' || row.type === ledgerFilter)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [treeReceipts, treeExpenses, ledgerFilter]);

  type LedgerRow = (typeof ledgerRows)[number];
  const [voucher, setVoucher] = useState<LedgerRow | null>(null);
  const printVoucher = (row: LedgerRow) => {
    flushSync(() => setVoucher(row));
    window.print();
    setVoucher(null);
  };
  const nameOf = (id: string) => db.thanhVien.find((m) => m.maThanhVien === id)?.hoTen ?? id;

  return (
    <div>
      {voucher && (
        <section className="print-sheet hidden print:block">
          <h1 className="print-title">
            {voucher.type === 'thu' ? 'PHIẾU THU QUỸ DÒNG HỌ' : 'PHIẾU CHI QUỸ DÒNG HỌ'}
          </h1>
          <p className="print-subtitle">{activeTree?.tenCayGiaPha}</p>
          <p className="print-criteria">Số phiếu: {voucher.id}</p>
          <table className="print-table">
            <tbody>
              <tr>
                <td>
                  {voucher.type === 'thu' ? 'Người đóng góp' : 'Người nhận'}: {nameOf(voucher.memberId)}
                </td>
                <td>
                  {voucher.type === 'thu' ? 'Ngày thu' : 'Ngày chi'}: {formatDateVN(voucher.date)}
                </td>
              </tr>
              <tr>
                <td>
                  {voucher.type === 'thu' ? 'Nội dung thu' : 'Lý do chi'}:{' '}
                  {db.loaiThuChi.find((l) => l.maLoaiThuChi === voucher.reasonId)?.tenLoaiThuChi}
                </td>
                <td>
                  {voucher.type === 'thu' ? 'Số tiền thu' : 'Số tiền chi'}: {formatVND(voucher.amount)}
                </td>
              </tr>
              <tr>
                <td>Thủ quỹ: {nameOf(voucher.thuQuyId)}</td>
                <td>Ghi chú: {voucher.note}</td>
              </tr>
            </tbody>
          </table>
        </section>
      )}
      <div className={voucher ? 'print:hidden' : undefined}>
      <PageHeader
        badge="Tài chính dòng họ"
        title="Quản Lý Thu Chi Quỹ Dòng Họ"
        subtitle="Lập phiếu thu đóng góp, phiếu chi khen thưởng hoặc phúng viếng và kiểm soát cân đối tồn quỹ tức thời."
        actions={
          <SecondaryButton icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            In Sổ Quỹ
          </SecondaryButton>
        }
      />

      {/* Obsidian-Brass Financial Telemetry Strip */}
      <div className="lacquer-panel relative mb-6 grid grid-cols-1 rounded-[3px] border border-[#C9A45C]/30 divide-y divide-[#C9A45C]/20 md:grid-cols-3 md:divide-x md:divide-y-0">
        <BrassCorner position="tl" className="opacity-50" />
        <BrassCorner position="br" className="opacity-50" />

        <div className="p-5">
          <div className="flex items-center justify-between font-mono text-[10.5px] font-semibold uppercase tracking-[0.15em] text-[#A89B87]">
            <span>01. Tổng thu lũy kế</span>
            <ArrowDownLeft className="h-3.5 w-3.5 text-[#52AC9C]" />
          </div>
          <div className="font-heritage mt-2 text-2xl font-bold text-[#7BD4C2]">
            +{formatVND(fundSummary.totalIn)}
          </div>
          <div className="mt-1 text-xs text-[#9E907C]">{treeReceipts.length} chứng từ thu</div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between font-mono text-[10.5px] font-semibold uppercase tracking-[0.15em] text-[#A89B87]">
            <span>02. Tổng chi lũy kế</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#E05259]" />
          </div>
          <div className="font-heritage mt-2 text-2xl font-bold text-[#F2969B]">
            −{formatVND(fundSummary.totalOut)}
          </div>
          <div className="mt-1 text-xs text-[#9E907C]">{treeExpenses.length} chứng từ chi</div>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-[#231B11]/85 to-[#16120D] p-5">
          <img
            src="/art/clan-scroll-emblem.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -bottom-2 h-24 w-40 object-contain opacity-15 invert mix-blend-screen select-none"
          />
          <div className="relative z-10 flex items-center justify-between font-mono text-[10.5px] font-semibold uppercase tracking-[0.15em] text-[#D9B467]">
            <span>03. Số dư quỹ hiện tại</span>
            <AncientCoinIcon size={18} className="text-[#E5C682]" />
          </div>
          <div className="relative z-10 font-heritage mt-2 text-2xl font-bold text-[#FCF7EA]">
            {formatVND(fundSummary.balance)}
          </div>
          <div className="relative z-10 mt-1 flex items-center gap-1.5 text-xs text-[#D9B467]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Tự động kiểm soát chống chi vượt tồn quỹ</span>
          </div>
        </div>
      </div>

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Voucher Form (Admin / Thủ quỹ only) */}
      {editable && (
        <HeritageCard
          className="no-print mb-6"
          title={
            voucherType === 'thu'
              ? 'Lập Phiếu Thu Quỹ Dòng Họ'
              : 'Lập Phiếu Chi Quỹ Dòng Họ'
          }
          headerRight={
            <div className="inline-flex rounded-[2px] border border-[#C9A45C]/30 bg-[#0D0B09] p-0.5">
              <button
                type="button"
                onClick={() => handleSwitchVoucherType('thu')}
                className={`whitespace-nowrap rounded-[2px] px-3.5 py-1.5 text-xs font-semibold transition ${
                  voucherType === 'thu'
                    ? 'btn-solid-jade bg-[#1D4A42] text-[#C8F5EB] border border-[#52AC9C]/60'
                    : 'text-[#A89B87] hover:text-[#FAF4E6]'
                }`}
              >
                + Phiếu Thu
              </button>
              <button
                type="button"
                onClick={() => handleSwitchVoucherType('chi')}
                className={`whitespace-nowrap rounded-[2px] px-3.5 py-1.5 text-xs font-semibold transition ${
                  voucherType === 'chi'
                    ? 'btn-solid-crimson bg-[#8F191E] text-[#FFF8EB] border border-[#E5C682]/45'
                    : 'text-[#A89B87] hover:text-[#FAF4E6]'
                }`}
              >
                − Phiếu Chi
              </button>
            </div>
          }
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="heritage-label">
                  {voucherType === 'thu' ? 'Người đóng góp *' : 'Người nhận tiền *'}
                </label>
                <select
                  value={maThanhVienGD}
                  onChange={(e) => setMaThanhVienGD(e.target.value)}
                  className="heritage-input"
                >
                  {treeMembers.map((m) => (
                    <option key={m.maThanhVien} value={m.maThanhVien}>
                      {m.hoTen} (Đời {m.doi})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="heritage-label">
                  {voucherType === 'thu' ? 'Nội dung thu *' : 'Lý do chi *'}
                </label>
                <select
                  value={maLoaiThuChi}
                  onChange={(e) => handleReasonChange(e.target.value)}
                  className="heritage-input"
                >
                  {(voucherType === 'thu' ? thuReasons : chiReasons).map((l) => (
                    <option key={l.maLoaiThuChi} value={l.maLoaiThuChi}>
                      {l.tenLoaiThuChi}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="heritage-label">
                  {voucherType === 'thu' ? 'Ngày thu *' : 'Ngày chi *'}
                </label>
                <input
                  type="date"
                  required
                  value={ngayGD}
                  onChange={(e) => setNgayGD(e.target.value)}
                  className="heritage-input"
                />
              </div>

              <div>
                <label className="heritage-label">Thủ quỹ lập phiếu</label>
                <input
                  type="text"
                  readOnly
              value={thuQuyMember?.hoTen ?? currentUser?.hoTenHienThi ?? 'Thủ quỹ'}
                  className="heritage-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
              {isReward && (
                <div className="md:col-span-4">
                  <label className="heritage-label">Thành tích được thưởng *</label>
                  <select
                    required
                    value={awardType?.maLoaiThanhTich ?? ''}
                    onChange={(e) => {
                      const code = e.target.value;
                      setSelectedAwardType(code);
                      const found = db.loaiThanhTich.find((t) => t.maLoaiThanhTich === code);
                      if (found) {
                        setSoTien(String(found.dinhMucKhenThuong));
                      }
                    }}
                    className="heritage-input"
                  >
                    <option value="">{awardOptions.length > 0 ? '— Chọn thành tích —' : 'Người nhận chưa có thành tích'}</option>
                    {awardOptions.map((t) => (
                      <option key={t.maLoaiThanhTich} value={t.maLoaiThanhTich}>
                        {t.tenLoaiThanhTich} ({formatVND(t.dinhMucKhenThuong)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={isReward ? 'md:col-span-3' : 'md:col-span-4'}>
                <label className="heritage-label">
                  {voucherType === 'thu' ? 'Số tiền thu (VND) *' : 'Số tiền chi (VND) *'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={isReward ? awardType?.dinhMucKhenThuong : 999_999_999_999}
                  step={1}
                  required
                  value={soTien}
                  onChange={(e) => setSoTien(e.target.value)}
                  className={`heritage-input font-bold ${
                    wouldOverdraft ? '!border-[#E05259] !bg-[#361215]/90 !text-[#FFD8DA]' : ''
                  }`}
                />
              </div>

              <div className={isReward ? 'md:col-span-5' : 'md:col-span-8'}>
                <label className="heritage-label">Diễn giải / Ghi chú chứng từ</label>
                <input
                  type="text"
                  value={ghiChu}
                  onChange={(e) => setGhiChu(e.target.value)}
                  placeholder="Nhập diễn giải chi tiết khoản thu/chi..."
                  className="heritage-input"
                />
              </div>
            </div>

            {wouldOverdraft && (
              <div className="flex items-center gap-2.5 rounded-[2px] border border-[#E05259]/55 border-l-2 border-l-[#E05259] bg-[#361215]/90 px-3.5 py-2.5 text-xs font-semibold text-[#FFD8DA]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#F28E93]" />
                <span>
                  Cảnh báo vượt số dư: Số tiền chi ({formatVND(numericAmount)}) vượt quá số dư quỹ
                  hiện tại ({formatVND(fundSummary.balance)}). Hệ thống sẽ không lưu phiếu chi này.
                </span>
              </div>
            )}

            <div className="flex justify-end">
              <PrimaryButton type="submit" icon={<Wallet className="h-4 w-4" />}>
                {voucherType === 'thu'
                  ? 'Lưu Phiếu Thu & Cộng Quỹ'
                  : 'Lưu Phiếu Chi & Trừ Quỹ'}
              </PrimaryButton>
            </div>
          </form>
        </HeritageCard>
      )}

      {/* Fund Ledger */}
      <HeritageCard
        className="print-container"
        title="Sổ Quỹ Thu – Chi Dòng Họ"
        badge={`${ledgerRows.length} chứng từ`}
        headerRight={
          <div className="inline-flex rounded-[2px] border border-[#C9A45C]/30 bg-[#0D0B09] p-0.5 text-xs">
            {(
              [
                ['all', 'Tất cả'],
                ['thu', 'Phiếu Thu'],
                ['chi', 'Phiếu Chi'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setLedgerFilter(val)}
                className={`whitespace-nowrap rounded-[2px] px-2.5 py-1 font-semibold transition ${
                  ledgerFilter === val
                    ? 'btn-solid-crimson bg-[#9B1F24] text-[#FFF8EB]'
                    : 'text-[#A89B87] hover:text-[#FAF4E6]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3">Mã phiếu</th>
                <th className="px-4 py-3">Loại</th>
                <th className="px-4 py-3">Ngày lập</th>
                <th className="px-4 py-3">Thành viên đóng / nhận</th>
                <th className="px-4 py-3">Nội dung / Lý do</th>
                <th className="px-4 py-3 text-right">Số tiền (VND)</th>
                <th className="px-4 py-3">Thủ quỹ</th>
                <th className="no-print px-4 py-3">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {ledgerRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#918473]">
                    Chưa có giao dịch thu chi quỹ nào cho cây gia phả này.
                  </td>
                </tr>
              ) : (
                ledgerRows.map((row) => {
                  const person = memberById.get(row.memberId);
                  const thuQuy = db.thanhVien.find((m) => m.maThanhVien === row.thuQuyId);
                  const reason = db.loaiThuChi.find((l) => l.maLoaiThuChi === row.reasonId);
                  return (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-[#E5C682]">
                        {row.id}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={row.type === 'thu' ? 'living' : 'crimson'}>
                          {row.type === 'thu' ? 'Phiếu thu' : 'Phiếu chi'}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8]">{formatDateVN(row.date)}</td>
                      <td className="px-4 py-3 font-semibold text-[#FAF4E6]">
                        {person?.hoTen ?? row.memberId}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-[#E8DCC8]">
                          {reason?.tenLoaiThuChi ?? '—'}
                        </div>
                        {row.note && <div className="mt-0.5 text-[#9E907C]">{row.note}</div>}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          row.type === 'thu' ? 'text-[#7BD4C2]' : 'text-[#F2969B]'
                        }`}
                      >
                        {row.type === 'thu' ? '+' : '−'}
                        {formatVND(row.amount)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#A89B87]">
                        {thuQuy?.hoTen ?? 'Thủ quỹ'}
                      </td>
                      <td className="no-print px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <IconButton
                            type="button"
                            variant="neutral"
                            title={row.type === 'thu' ? 'In phiếu thu (BM8.1)' : 'In phiếu chi (BM8.2)'}
                            aria-label={`In phiếu ${row.id}`}
                            onClick={() => printVoucher(row)}
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </IconButton>
                          {editable && (
                            <InlineDeleteConfirm
                              title={`Xóa ${row.id}`}
                              onConfirm={() => handleDelete(row.type, row.id)}
                            />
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
    </div>
  );
};
