import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarHeart,
  ChevronDown,
  Flower2,
  GitCompareArrows,
  Heart,
  Pencil,
  Printer,
  UserPlus,
  X,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { ThanhVien } from '../types/models';
import { formatDateTimeVN, formatDateVN, formatVND, todayIso } from '../utils/format';
import { formatLunarShort } from '../utils/lunar';
import { buildMemberProfile, originLabel, type HistoryEntry } from '../utils/memberHistory';
import { isSpouseRelation } from '../utils/relations';
import { AncestralAvatar } from './ui/ArchivalComponents';
import { PrintSheet } from './ui/PrintSheet';
import { PrimaryButton, SecondaryButton, StatusBadge } from './ui/Primitives';

const SECTION_TITLE = 'mb-2 text-xs font-bold text-[#C9B282]';

const RelativeList: React.FC<{
  label: string;
  people: ThanhVien[];
  emptyText: string;
  onOpen: (id: string) => void;
}> = ({ label, people, emptyText, onOpen }) => (
  <div className="flex justify-between gap-3 px-3.5 py-2.5">
    <span className="shrink-0 text-[#9E907C]">{label}:</span>
    {people.length === 0 ? (
      <span className="text-right font-semibold text-[#FAF4E6]">{emptyText}</span>
    ) : (
      <span className="flex min-w-0 flex-wrap justify-end gap-x-3 gap-y-1">
        {people.map((person) => (
          <button
            key={person.maThanhVien}
            type="button"
            title={`Mở hồ sơ ${person.hoTen}`}
            onClick={() => onOpen(person.maThanhVien)}
            className="text-right font-semibold text-[#7BD4C2] underline underline-offset-2 [overflow-wrap:anywhere] hover:no-underline"
          >
            {person.hoTen}
          </button>
        ))}
      </span>
    )}
  </div>
);

const HistoryItem: React.FC<{ entry: HistoryEntry; onOpenMember: (id: string) => void }> = ({
  entry,
  onOpenMember,
}) => {
  const [open, setOpen] = useState(false);
  return (
    <li className="relative border-l border-[#C9A45C]/45 pb-3 pl-4 last:pb-0">
      <span className="absolute -left-[4.5px] top-[0.8rem] h-2 w-2 rotate-45 bg-[#B3232A]" />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-start justify-between gap-2 rounded-[2px] px-2 py-1.5 text-left hover:bg-[#C9A45C]/12"
      >
        <span className="min-w-0">
          <span className="block text-[#9E907C]">
            {formatDateVN(entry.date)}
            {entry.date.slice(0, 10) > todayIso() && ' (sắp tới)'}
          </span>
          <span className="block font-semibold text-[#FAF4E6] [overflow-wrap:anywhere]">
            {entry.title}
          </span>
        </span>
        <ChevronDown
          className={`mt-1 h-3.5 w-3.5 shrink-0 text-[#D4B16A] transition ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <dl className="mx-2 mt-1 space-y-1 rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B]/80 p-3">
          {entry.details.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="shrink-0 text-[#9E907C]">{label}</dt>
              <dd className="text-right font-semibold text-[#FAF4E6] [overflow-wrap:anywhere]">
                {value}
              </dd>
            </div>
          ))}
          {entry.relativeId && (
            <button
              type="button"
              onClick={() => onOpenMember(entry.relativeId!)}
              className="font-semibold text-[#7BD4C2] underline underline-offset-2 hover:no-underline"
            >
              Mở hồ sơ người này
            </button>
          )}
        </dl>
      )}
    </li>
  );
};

/** Ngăn hồ sơ của một thành viên, dùng chung cho Phả đồ và Tra cứu. */
export const MemberProfileDrawer: React.FC<{
  memberId: string;
  onClose: () => void;
  onOpenMember: (id: string) => void;
}> = ({ memberId, onClose, onOpenMember }) => {
  const { db, activeTree, theme, navigate, canAccess, canWrite } = useGenealogy();
  const isLight = theme === 'light';
  const showFund = canAccess('quy-dong-ho') && Boolean(activeTree?.thuocQuanLy);
  const member = db.thanhVien.find((m) => m.maThanhVien === memberId);
  const profile = useMemo(
    () => (member ? buildMemberProfile(db, member, showFund) : null),
    [db, member, showFund]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!member || !profile) return null;

  const { parents, spouses, children, history, totalContributed, totalReceived } = profile;
  const occupation = db.ngheNghiep.find(
    (n) => n.maNgheNghiep === member.maNgheNghiep
  )?.tenNgheNghiep;
  const hometown = db.queQuan.find((q) => q.maQueQuan === member.maQueQuan)?.tenQueQuan;
  const marriedIn = db.loaiQuanHe.some(
    (r) => r.maLoaiQuanHe === member.maLoaiQuanHe && isSpouseRelation(r)
  );
  const origin = originLabel(member, marriedIn);
  const death = db.ketThuc.find((k) => k.maThanhVien === memberId);
  const anniversary = db.suKien.find(
    (e) => e.loaiSuKien === 'Giỗ' && e.maNhanVatChinh === memberId
  );
  const facts: Array<[string, string]> = [
    ['Ngày giờ sinh', formatDateTimeVN(member.ngayGioSinh)],
    ['Quê quán', hometown ?? '—'],
    ['Nghề nghiệp', occupation ?? '—'],
    ['Địa chỉ', member.diaChi || 'Chưa cập nhật'],
  ];
  const deathFacts: Array<[string, string]> = death
    ? [
        ['Ngày giờ mất', formatDateTimeVN(death.ngayGioMat)],
        [
          'Nguyên nhân',
          db.nguyenNhanMat.find((n) => n.maNguyenNhan === death.maNguyenNhan)?.tenNguyenNhan ?? '—',
        ],
        [
          'Nơi an táng',
          db.diaDiemMaiTang.find((d) => d.maDiaDiem === death.maDiaDiem)?.tenDiaDiem ?? '—',
        ],
        [
          'Ngày giỗ',
          anniversary ? formatLunarShort(anniversary.ngayAmLich, anniversary.thangAmLich) : '—',
        ],
      ]
    : [];
  const names = (people: ThanhVien[], emptyText: string) =>
    people.map((p) => p.hoTen).join(', ') || emptyText;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <aside
        key={memberId}
        role="dialog"
        aria-modal="true"
        aria-label={`Hồ sơ thành viên ${member.hoTen}`}
        className="lacquer-panel relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#C9A45C]/40 shadow-2xl"
      >
        <div
          className={`flex items-start justify-between gap-3 border-b px-6 py-4 ${
            isLight ? 'border-[#DCD0B8] bg-[#F2EADA]' : 'border-[#C9A45C]/22 bg-[#110E0C]'
          }`}
        >
          <div className="flex min-w-0 items-start gap-3.5">
            <AncestralAvatar
              hoTen={member.hoTen}
              gioiTinh={member.gioiTinh}
              trangThai={member.trangThai}
              doi={member.doi}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge variant="crimson">Đời {member.doi}</StatusBadge>
                <StatusBadge variant={member.trangThai === 'Còn sống' ? 'living' : 'deceased'}>
                  {member.trangThai}
                </StatusBadge>
                <span className="text-xs text-[#9E907C]">{member.maThanhVien}</span>
              </div>
              <h3 className="font-heritage mt-1.5 text-xl font-bold text-[#FCF7EA] [overflow-wrap:anywhere]">
                {member.hoTen}
              </h3>
              <p className="text-xs text-[#B5A894]">
                {member.gioiTinh} · {occupation}
              </p>
            </div>
          </div>
          <button
            type="button"
            autoFocus
            aria-label="Đóng hồ sơ thành viên"
            onClick={onClose}
            className="p-1 text-[#A89B87] hover:text-[#FAF4E6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
          <dl className="grid grid-cols-2 gap-3 rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B]/80 p-4">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[#9A8C78]">{label}</dt>
                <dd className="mt-0.5 font-semibold text-[#FAF4E6] [overflow-wrap:anywhere]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {death && (
            <div className="rounded-[2px] border border-l-2 border-[#B3232A]/45 border-l-[#E05259] bg-[#261214]/85 p-4">
              <div className="mb-2 flex items-center gap-1.5 font-heritage font-bold text-[#FAF4E6]">
                <Flower2 className="h-3.5 w-3.5 text-[#E05259]" /> Hồ sơ qua đời &amp; ngày giỗ
              </div>
              <dl className="space-y-1.5">
                {deathFacts.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3 text-[#E8D8D8]">
                    <dt className="shrink-0">{label}</dt>
                    <dd className="text-right font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div>
            <h4 className={SECTION_TITLE}>Quan hệ huyết thống &amp; hôn nhân</h4>
            <div className="divide-y divide-[#C9A45C]/15 rounded-[2px] border border-[#C9A45C]/25 bg-[#100E0C]/85">
              <RelativeList
                label="Cha / Mẹ"
                people={parents}
                emptyText={origin}
                onOpen={onOpenMember}
              />
              <RelativeList
                label="Vợ / Chồng"
                people={spouses}
                emptyText="Chưa ghi nhận"
                onOpen={onOpenMember}
              />
              <RelativeList
                label={`Con cái (${children.length})`}
                people={children}
                emptyText="Chưa có"
                onOpen={onOpenMember}
              />
            </div>
          </div>

          {showFund && (
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Tổng đã đóng quỹ', totalContributed],
                ['Tổng đã nhận từ quỹ', totalReceived],
              ].map(([label, amount]) => (
                <div
                  key={label}
                  className="rounded-[2px] border border-[#C9A45C]/25 bg-[#161310] p-3"
                >
                  <div className="text-[#9E907C]">{label}</div>
                  <div className="font-heritage mt-0.5 text-base font-bold text-[#EBD197]">
                    {formatVND(Number(amount))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div>
            <h4 className={SECTION_TITLE}>Quá trình hoạt động ({history.length} mục)</h4>
            <p className="field-hint mb-2 !mt-0">Bấm vào từng mục để xem chi tiết.</p>
            <ol className="ml-1">
              {history.map((entry) => (
                <HistoryItem key={entry.key} entry={entry} onOpenMember={onOpenMember} />
              ))}
            </ol>
          </div>
        </div>

        <div
          className={`grid grid-cols-2 gap-2 border-t p-4 ${
            isLight ? 'border-[#DCD0B8] bg-[#F2EADA]' : 'border-[#C9A45C]/22 bg-[#110E0C]'
          }`}
        >
          <PrimaryButton
            className="text-xs"
            icon={<Printer className="h-3.5 w-3.5" />}
            onClick={() => window.print()}
          >
            In hồ sơ
          </PrimaryButton>
          {canAccess('xung-ho') && (
            <SecondaryButton
              className="text-xs"
              icon={<GitCompareArrows className="h-3.5 w-3.5" />}
              onClick={() => navigate('xung-ho', { screen: 'xung-ho', memberId })}
            >
              Xưng hô
            </SecondaryButton>
          )}
          {canWrite('tiep-nhan') && (
            <>
              <SecondaryButton
                className="text-xs"
                icon={<UserPlus className="h-3.5 w-3.5" />}
                onClick={() =>
                  navigate('tiep-nhan', { screen: 'tiep-nhan', memberId, relationCode: 'LQH01' })
                }
              >
                Thêm con
              </SecondaryButton>
              <SecondaryButton
                className="text-xs"
                icon={<Heart className="h-3.5 w-3.5" />}
                onClick={() =>
                  navigate('tiep-nhan', { screen: 'tiep-nhan', memberId, relationCode: 'LQH02' })
                }
              >
                Thêm vợ/chồng
              </SecondaryButton>
            </>
          )}
          {canWrite('thanh-tich') && (
            <SecondaryButton
              className="text-xs"
              icon={<Award className="h-3.5 w-3.5" />}
              onClick={() => navigate('thanh-tich', { screen: 'thanh-tich', memberId })}
            >
              Ghi thành tích
            </SecondaryButton>
          )}
          {canWrite('ket-thuc') && (
            <SecondaryButton
              className="text-xs"
              icon={
                death ? (
                  <Pencil className="h-3.5 w-3.5" />
                ) : (
                  <CalendarHeart className="h-3.5 w-3.5" />
                )
              }
              onClick={() => navigate('ket-thuc', { screen: 'ket-thuc', memberId })}
            >
              {death ? 'Sửa kết thúc' : 'Ghi kết thúc'}
            </SecondaryButton>
          )}
        </div>
      </aside>

      <PrintSheet>
        <h1 className="print-title">HỒ SƠ THÀNH VIÊN</h1>
        <p className="print-subtitle">{activeTree?.tenCayGiaPha}</p>
        <table className="print-table">
          <tbody>
            <tr>
              <td>
                Họ tên: <strong>{member.hoTen}</strong>
              </td>
              <td>Mã thành viên: {member.maThanhVien}</td>
            </tr>
            <tr>
              <td>Giới tính: {member.gioiTinh}</td>
              <td>
                Đời {member.doi}, {member.trangThai.toLocaleLowerCase('vi')}
              </td>
            </tr>
            {facts.map(([label, value]) => (
              <tr key={label}>
                <td colSpan={2}>
                  {label}: {value}
                </td>
              </tr>
            ))}
            {deathFacts.map(([label, value]) => (
              <tr key={label}>
                <td colSpan={2}>
                  {label}: {value}
                </td>
              </tr>
            ))}
            <tr>
              <td colSpan={2}>Cha / Mẹ: {names(parents, origin)}</td>
            </tr>
            <tr>
              <td colSpan={2}>Vợ / Chồng: {names(spouses, 'Chưa ghi nhận')}</td>
            </tr>
            <tr>
              <td colSpan={2}>Con cái: {names(children, 'Chưa có')}</td>
            </tr>
            {showFund && (
              <tr>
                <td>Tổng đã đóng quỹ: {formatVND(totalContributed)}</td>
                <td>Tổng đã nhận từ quỹ: {formatVND(totalReceived)}</td>
              </tr>
            )}
          </tbody>
        </table>
        <h2 className="print-heading">Quá trình hoạt động</h2>
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '8%' }}>STT</th>
              <th style={{ width: '18%' }}>Ngày</th>
              <th>Nội dung</th>
            </tr>
          </thead>
          <tbody>
            {history.map((entry, index) => (
              <tr key={entry.key}>
                <td style={{ textAlign: 'center' }}>{index + 1}</td>
                <td>{formatDateVN(entry.date)}</td>
                <td>{entry.title}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="print-footer">Ngày in: {formatDateVN(todayIso())}</p>
      </PrintSheet>
    </div>
  );
};
