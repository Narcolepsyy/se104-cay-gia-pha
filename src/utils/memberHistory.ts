import type { GenealogyDatabase, ThanhVien } from '../types/models';
import { formatDateTimeVN, formatDateVN, formatVND } from './format';
import { formatLunarShort } from './lunar';
import { isSpouseRelation } from './relations';

export interface HistoryEntry {
  key: string;
  date: string;
  title: string;
  /** Các dòng chi tiết hiện ra khi bấm vào mục. */
  details: Array<[label: string, value: string]>;
  /** Người liên quan, mở được hồ sơ riêng. */
  relativeId?: string;
}

export interface MemberProfile {
  parents: ThanhVien[];
  spouses: ThanhVien[];
  children: ThanhVien[];
  history: HistoryEntry[];
  totalContributed: number;
  totalReceived: number;
}

/** Gom quan hệ và quá trình hoạt động của một người từ mọi phân hệ, xếp theo ngày. */
export function buildMemberProfile(
  db: GenealogyDatabase,
  member: ThanhVien,
  includeFund: boolean
): MemberProfile {
  const id = member.maThanhVien;
  const relatives = db.thanhVien.filter((m) => m.maCayGiaPha === member.maCayGiaPha);
  const byId = new Map(relatives.map((m) => [m.maThanhVien, m]));
  const nameOf = (memberId: string) => byId.get(memberId)?.hoTen ?? '—';
  const spouseRelations = new Set(
    db.loaiQuanHe.filter(isSpouseRelation).map((r) => r.maLoaiQuanHe)
  );
  const isMarriedIn = (m: ThanhVien) =>
    m.maLoaiQuanHe !== null && spouseRelations.has(m.maLoaiQuanHe);

  const marriages = relatives
    .filter((m) => isMarriedIn(m) && (m.maThanhVien === id || m.maThanhVienCu === id))
    .map((m) => ({
      date: m.ngayPhatSinh,
      spouse: m.maThanhVien === id ? byId.get(m.maThanhVienCu ?? '') : m,
    }))
    .filter((row): row is { date: string; spouse: ThanhVien } => Boolean(row.spouse));
  const children = relatives
    .filter((m) => m.maCha === id || m.maMe === id)
    .sort((a, b) => a.ngayGioSinh.localeCompare(b.ngayGioSinh));

  const history: HistoryEntry[] = [
    {
      key: 'birth',
      date: member.ngayGioSinh,
      title: 'Ra đời',
      details: [
        ['Ngày giờ sinh', formatDateTimeVN(member.ngayGioSinh)],
        ['Quê quán', db.queQuan.find((q) => q.maQueQuan === member.maQueQuan)?.tenQueQuan ?? '—'],
      ],
    },
    ...marriages.map(({ date, spouse }) => ({
      key: `marriage-${spouse.maThanhVien}`,
      date,
      title: `Kết hôn với ${spouse.hoTen}`,
      details: [
        ['Ngày kết hôn', formatDateVN(date)],
        [spouse.gioiTinh === 'Nữ' ? 'Vợ' : 'Chồng', `${spouse.hoTen} (${spouse.maThanhVien})`],
      ] as HistoryEntry['details'],
      relativeId: spouse.maThanhVien,
    })),
    ...children.map((child) => ({
      key: `child-${child.maThanhVien}`,
      date: child.ngayGioSinh,
      title: `Sinh con ${child.hoTen}`,
      details: [
        ['Ngày giờ sinh', formatDateTimeVN(child.ngayGioSinh)],
        ['Giới tính', child.gioiTinh],
        ['Đời', String(child.doi)],
      ] as HistoryEntry['details'],
      relativeId: child.maThanhVien,
    })),
  ];

  for (const a of db.ghiNhanThanhTich.filter((row) => row.maThanhVien === id)) {
    const type = db.loaiThanhTich.find((t) => t.maLoaiThanhTich === a.maLoaiThanhTich);
    const reward = db.phieuChiQuy.find((row) => row.maGhiNhan === a.maGhiNhan);
    history.push({
      key: a.maGhiNhan,
      date: a.ngayPhatSinh,
      title: `Thành tích ${a.maGhiNhan}: ${type?.tenLoaiThanhTich ?? '—'}`,
      details: [
        ['Ngày phát sinh', formatDateVN(a.ngayPhatSinh)],
        ['Nội dung', a.noiDungThanhTich || 'Không ghi'],
        ...(includeFund
          ? ([
              ['Khen thưởng', reward ? `Đã thưởng ở phiếu ${reward.maPhieuChi}` : 'Chưa thưởng'],
            ] as HistoryEntry['details'])
          : []),
      ],
    });
  }

  for (const e of db.suKien) {
    if (e.maNhanVatChinh !== id && e.maNguoiChuTri !== id) continue;
    history.push({
      key: e.maSuKien,
      date: e.ngayDienRa,
      title: e.maNhanVatChinh === id ? `Sự kiện: ${e.tenSuKien}` : `Chủ trì: ${e.tenSuKien}`,
      details: [
        ['Loại sự kiện', e.loaiSuKien],
        [
          'Ngày diễn ra',
          e.loaiSuKien === 'Giỗ'
            ? `${formatDateVN(e.ngayDienRa)}, hằng năm vào ${formatLunarShort(e.ngayAmLich, e.thangAmLich)}`
            : formatDateVN(e.ngayDienRa),
        ],
        ['Nhân vật chính', nameOf(e.maNhanVatChinh)],
        ['Người chủ trì', nameOf(e.maNguoiChuTri)],
        ['Địa điểm', e.diaDiem || '—'],
        ['Ghi chú', e.ghiChu || '—'],
      ],
    });
  }

  const death = db.ketThuc.find((row) => row.maThanhVien === id);
  if (death) {
    history.push({
      key: death.maKetThuc,
      date: death.ngayGioMat,
      title: 'Qua đời',
      details: [
        ['Ngày giờ mất', formatDateTimeVN(death.ngayGioMat)],
        [
          'Nguyên nhân',
          db.nguyenNhanMat.find((n) => n.maNguyenNhan === death.maNguyenNhan)?.tenNguyenNhan ?? '—',
        ],
        [
          'Nơi an táng',
          db.diaDiemMaiTang.find((d) => d.maDiaDiem === death.maDiaDiem)?.tenDiaDiem ?? '—',
        ],
      ],
    });
  }

  const receipts = includeFund ? db.phieuThuQuy.filter((row) => row.maThanhVienDong === id) : [];
  const expenses = includeFund ? db.phieuChiQuy.filter((row) => row.maThanhVienNhan === id) : [];
  const reasonOf = (code: string) =>
    db.loaiThuChi.find((l) => l.maLoaiThuChi === code)?.tenLoaiThuChi ?? '—';
  const achievementNameOf = (code: string) => {
    const record = db.ghiNhanThanhTich.find((t) => t.maGhiNhan === code);
    return (
      db.loaiThanhTich.find((t) => t.maLoaiThanhTich === record?.maLoaiThanhTich)
        ?.tenLoaiThanhTich ?? code
    );
  };
  for (const row of receipts) {
    history.push({
      key: row.maPhieuThu,
      date: row.ngayThu,
      title: `Đóng quỹ ${formatVND(row.soTienThu)} (phiếu thu ${row.maPhieuThu})`,
      details: [
        ['Ngày thu', formatDateVN(row.ngayThu)],
        ['Nội dung thu', reasonOf(row.maLoaiThuChi)],
        ['Số tiền', formatVND(row.soTienThu)],
        ['Thủ quỹ', nameOf(row.maThuQuy)],
        ['Ghi chú', row.ghiChu || '—'],
      ],
    });
  }
  for (const row of expenses) {
    history.push({
      key: row.maPhieuChi,
      date: row.ngayChi,
      title: `Nhận từ quỹ ${formatVND(row.soTienChi)} (phiếu chi ${row.maPhieuChi})`,
      details: [
        ['Ngày chi', formatDateVN(row.ngayChi)],
        ['Lý do chi', reasonOf(row.maLoaiThuChi)],
        ['Số tiền', formatVND(row.soTienChi)],
        ...(row.maGhiNhan ? ([['Theo thành tích', achievementNameOf(row.maGhiNhan)]] as HistoryEntry['details']) : []),
        ['Thủ quỹ', nameOf(row.maThuQuy)],
        ['Ghi chú', row.ghiChu || '—'],
      ],
    });
  }

  return {
    parents: [member.maCha, member.maMe]
      .map((parentId) => byId.get(parentId ?? ''))
      .filter((m): m is ThanhVien => Boolean(m)),
    spouses: marriages.map((row) => row.spouse),
    children,
    history: history.sort((a, b) => a.date.localeCompare(b.date)),
    totalContributed: receipts.reduce((sum, row) => sum + row.soTienThu, 0),
    totalReceived: expenses.reduce((sum, row) => sum + row.soTienChi, 0),
  };
}

/** Cột Cha/Mẹ (BM3) khi không có cha mẹ trong phả hệ. */
export function originLabel(member: Pick<ThanhVien, 'doi'>, marriedIn: boolean): string {
  return member.doi === 1 && !marriedIn ? '(Thủy tổ chi họ)' : '(Thành viên kết hôn)';
}
