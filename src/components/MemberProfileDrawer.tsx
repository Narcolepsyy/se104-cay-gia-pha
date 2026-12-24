import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  CalendarHeart,
  ChevronDown,
  Flower2,
  GitCompareArrows,
  Heart,
  UserPlus,
} from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useGenealogy } from '../store/GenealogyContext';
import type { ThanhVien } from '../types/models';
import { formatDateTimeVN, formatDateVN, formatVND, todayIso } from '../utils/format';
import { formatLunarShort } from '../utils/lunar';
import { buildMemberProfile, originLabel, type HistoryEntry } from '../utils/memberHistory';
import { isSpouseRelation } from '../utils/relations';
import { AncestralAvatar } from './ui/ArchivalComponents';
import { PrintSheet } from './ui/PrintSheet';
import { StatusBadge } from './ui/Primitives';
import { CloseButton, EditButton, PrintButton, SecondaryButton } from './ui/actions';

const SECTION_TITLE = 'mb-2 text-sm font-bold text-muted';

const RelativeList: React.FC<{
  label: string;
  people: ThanhVien[];
  emptyText: string;
  onOpen: (id: string) => void;
}> = ({ label, people, emptyText, onOpen }) => (
  <div className="flex justify-between gap-3 px-3.5 py-2.5">
    <span className="shrink-0 text-muted">{label}:</span>
    {people.length === 0 ? (
      <span className="text-right font-semibold text-strong">{emptyText}</span>
    ) : (
      <span className="flex min-w-0 flex-wrap justify-end gap-x-3 gap-y-1">
        {people.map((person) => (
          <button
            key={person.maThanhVien}
            type="button"
            title={`Mở hồ sơ ${person.hoTen}`}
            onClick={() => onOpen(person.maThanhVien)}
            className="text-right font-semibold text-success underline underline-offset-2 [overflow-wrap:anywhere] hover:no-underline"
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
    <li className="relative border-l border-line pb-3 pl-4 last:pb-0">
      <span className="absolute -left-[4.5px] top-[0.8rem] h-2 w-2 rotate-45 bg-action-fill" />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-start justify-between gap-2 rounded-[2px] px-2 py-1.5 text-left hover:bg-raised"
      >
        <span className="min-w-0">
          <span className="block text-muted">
            {formatDateVN(entry.date)}
            {entry.date.slice(0, 10) > todayIso() && ' (sắp tới)'}
          </span>
          <span className="block font-semibold text-strong [overflow-wrap:anywhere]">
            {entry.title}
          </span>
        </span>
        <ChevronDown
          className={`mt-1 h-3.5 w-3.5 shrink-0 text-muted transition ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <dl className="mx-2 mt-1 space-y-1 rounded-[2px] border border-line bg-well p-3">
          {entry.details.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="shrink-0 text-muted">{label}</dt>
              <dd className="text-right font-semibold text-strong [overflow-wrap:anywhere]">
                {value}
              </dd>
            </div>
          ))}
          {entry.relativeId && (
            <button
              type="button"
              onClick={() => onOpenMember(entry.relativeId!)}
              className="font-semibold text-success underline underline-offset-2 hover:no-underline"
            >
              Mở hồ sơ người này
            </button>
          )}
        </dl>
      )}
    </li>
  );
};

interface ProfileProps {
  memberId: string;
  onClose: () => void;
  onOpenMember: (id: string) => void;
}

/** Ngăn hồ sơ của một thành viên, dùng chung cho Phả đồ và Tra cứu. */
export const MemberProfileDrawer: React.FC<ProfileProps> = (props) => (
  <ProfilePanel key={props.memberId} {...props} />
);

const ProfilePanel: React.FC<ProfileProps> = ({ memberId, onClose, onOpenMember }) => {
  const { db, activeTree, navigate, canAccess, canWrite } = useGenealogy();
  const showFund = canAccess('quy-dong-ho') && Boolean(activeTree?.thuocQuanLy);
  const member = db.thanhVien.find((m) => m.maThanhVien === memberId);
  const profile = useMemo(
    () => (member ? buildMemberProfile(db, member, showFund) : null),
    [db, member, showFund]
  );

  const panel = useRef<HTMLElement>(null);
  useFocusTrap(panel, onClose);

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
      <div className="fixed inset-0 bg-black/60" onClick={onClose} />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={`Hồ sơ thành viên ${member.hoTen}`}
        className="lacquer-panel relative z-10 flex h-full w-full max-w-lg flex-col border-l border-line"
      >
        <div className="flex items-start justify-between gap-3 border-b px-6 py-4 border-line bg-raised">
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
                <StatusBadge variant="neutral">Đời {member.doi}</StatusBadge>
                <StatusBadge variant={member.trangThai === 'Còn sống' ? 'success' : 'neutral'}>
                  {member.trangThai}
                </StatusBadge>
                <span className="text-sm text-muted">{member.maThanhVien}</span>
              </div>
              <h3 className="mt-1.5 text-xl font-bold text-strong [overflow-wrap:anywhere]">
                {member.hoTen}
              </h3>
              <p className="text-sm text-normal">
                {member.gioiTinh}, {occupation}
              </p>
            </div>
          </div>
          <CloseButton data-autofocus="" onClick={onClose} />
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
          <dl className="grid grid-cols-2 gap-3 rounded-[2px] border border-line bg-well p-4">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted">{label}</dt>
                <dd className="mt-0.5 font-semibold text-strong [overflow-wrap:anywhere]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {death && (
            <div className="rounded-[2px] border border-l-4 border-line border-l-line-strong bg-raised p-4">
              <div className="mb-2 flex items-center gap-1.5 font-bold text-strong">
                <Flower2 className="h-4 w-4 text-muted" /> Hồ sơ qua đời &amp; ngày giỗ
              </div>
              <dl className="space-y-1.5">
                {deathFacts.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt className="shrink-0 text-muted">{label}</dt>
                    <dd className="text-right font-semibold text-strong">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div>
            <h4 className={SECTION_TITLE}>Quan hệ huyết thống &amp; hôn nhân</h4>
            <div className="divide-y divide-line rounded-[2px] border border-line bg-well">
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
                <div key={label} className="rounded-[2px] border border-line bg-panel p-3">
                  <div className="text-muted">{label}</div>
                  <div className="mt-0.5 text-base font-bold text-strong">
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

        <div className="space-y-2 border-t border-line bg-raised p-4">
          <div className="grid grid-cols-2 gap-2 empty:hidden">
            {canAccess('xung-ho') && (
              <SecondaryButton
                icon={<GitCompareArrows className="h-4 w-4" />}
                onClick={() => navigate('xung-ho', { screen: 'xung-ho', memberId })}
              >
                Xưng hô
              </SecondaryButton>
            )}
            {canWrite('tiep-nhan') && (
              <>
                <SecondaryButton
                  icon={<UserPlus className="h-4 w-4" />}
                  onClick={() =>
                    navigate('tiep-nhan', { screen: 'tiep-nhan', memberId, relationCode: 'LQH01' })
                  }
                >
                  Thêm con
                </SecondaryButton>
                <SecondaryButton
                  icon={<Heart className="h-4 w-4" />}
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
                icon={<Award className="h-4 w-4" />}
                onClick={() => navigate('thanh-tich', { screen: 'thanh-tich', memberId })}
              >
                Ghi thành tích
              </SecondaryButton>
            )}
            {canWrite('ket-thuc') &&
              (death ? (
                <EditButton
                  what={`hồ sơ kết thúc của ${member.hoTen}`}
                  onClick={() => navigate('ket-thuc', { screen: 'ket-thuc', memberId })}
                >
                  Sửa kết thúc
                </EditButton>
              ) : (
                <SecondaryButton
                  icon={<CalendarHeart className="h-4 w-4" />}
                  onClick={() => navigate('ket-thuc', { screen: 'ket-thuc', memberId })}
                >
                  Ghi kết thúc
                </SecondaryButton>
              ))}
          </div>
          <div className="flex justify-end gap-2">
            <PrintButton title="In hồ sơ" onClick={() => window.print()} />
            {canWrite('tiep-nhan') && (
              <EditButton
                what={`hồ sơ ${member.hoTen}`}
                onClick={() => navigate('tiep-nhan', { screen: 'tiep-nhan', memberId, edit: true })}
              />
            )}
            <CloseButton onClick={onClose} />
          </div>
        </div>
      </aside>

      <PrintSheet
        title="HỒ SƠ THÀNH VIÊN"
        subtitle={member.hoTen}
        criteria={[`Cây gia phả: ${activeTree?.tenCayGiaPha}`]}
      >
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
