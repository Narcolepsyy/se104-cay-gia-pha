import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import type { MemberSearchQuery } from '../schemas/memberSearch.schema.js';

export interface MemberRow {
  stt: number;
  maThanhVien: string;
  hoTen: string;
  gioiTinh: string;
  /** Giữ nguyên định dạng lưu trong CSDL: YYYY-MM-DDTHH:mm */
  ngaySinh: string;
  doi: number;
  maCha: string | null;
  maMe: string | null;
  tenCha: string | null;
  tenMe: string | null;
  maQueQuan: string;
  tenQueQuan: string;
  maNgheNghiep: string;
  tenNgheNghiep: string;
  trangThai: string;
}

export interface MemberSearchResult {
  items: MemberRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  /** Tổng số thành viên của cả phả hệ (không áp dụng bộ lọc) */
  totalInTree: number;
}

/** Bỏ dấu tiếng Việt + về chữ thường để tìm gần đúng ("nguyen" khớp "Nguyễn"). */
export function normalizeText(value: string): string {
  return value
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const viCollator = new Intl.Collator('vi');

type Row = Awaited<ReturnType<typeof fetchRows>>[number];

function fetchRows(where: Prisma.ThanhVienWhereInput) {
  return prisma.thanhVien.findMany({
    where,
    select: {
      maThanhVien: true,
      hoTen: true,
      gioiTinh: true,
      ngayGioSinh: true,
      doi: true,
      trangThai: true,
      maCha: true,
      maMe: true,
      maQueQuan: true,
      maNgheNghiep: true,
      cha: { select: { hoTen: true } },
      me: { select: { hoTen: true } },
      queQuan: { select: { tenQueQuan: true } },
      ngheNghiep: { select: { tenNgheNghiep: true } },
    },
  });
}

function buildComparator(sortBy: MemberSearchQuery['sortBy'], sortDir: MemberSearchQuery['sortDir']) {
  const byDoi = (a: Row, b: Row) => a.doi - b.doi;
  const byBirth = (a: Row, b: Row) => a.ngayGioSinh.localeCompare(b.ngayGioSinh);
  const byName = (a: Row, b: Row) => viCollator.compare(a.hoTen, b.hoTen);
  const byCode = (a: Row, b: Row) => a.maThanhVien.localeCompare(b.maThanhVien);

  const chains: Record<MemberSearchQuery['sortBy'], Array<(a: Row, b: Row) => number>> = {
    // QĐ3: mặc định Đời tăng dần → Ngày sinh
    doi: [byDoi, byBirth, byCode],
    ngaySinh: [byBirth, byDoi, byCode],
    hoTen: [byName, byDoi, byCode],
    maThanhVien: [byCode],
  };
  const chain = chains[sortBy];
  const sign = sortDir === 'desc' ? -1 : 1;

  return (a: Row, b: Row) => {
    for (const cmp of chain) {
      const r = cmp(a, b);
      if (r !== 0) return r * sign;
    }
    return 0;
  };
}

/**
 * Tra cứu thành viên của một phả hệ. Trả về null nếu phả hệ không tồn tại.
 * Các điều kiện lọc chính xác và khoảng năm sinh được đẩy xuống CSDL (có chỉ mục
 * maCayGiaPha, doi); riêng từ khóa họ tên lọc trong bộ nhớ để bỏ dấu tiếng Việt
 * (SQLite LIKE không so khớp không dấu).
 */
export async function searchMembers(
  treeId: string,
  query: MemberSearchQuery,
  /** Người lạ xem cây công khai: không lộ ngày sinh của người còn sống, kể cả qua bộ lọc năm sinh. */
  hideLiving = false
): Promise<MemberSearchResult | null> {
  const tree = await prisma.cayGiaPha.findUnique({
    where: { maCayGiaPha: treeId },
    select: { maCayGiaPha: true },
  });
  if (!tree) return null;

  const where: Prisma.ThanhVienWhereInput = { maCayGiaPha: treeId };
  if (query.doi !== undefined) where.doi = query.doi;
  if (query.gioiTinh) where.gioiTinh = query.gioiTinh;
  if (query.trangThai) where.trangThai = query.trangThai;
  if (query.maQueQuan) where.maQueQuan = query.maQueQuan;
  if (query.maNgheNghiep) where.maNgheNghiep = query.maNgheNghiep;

  // ngayGioSinh là chuỗi "YYYY-MM-DDTHH:mm" nên so sánh theo tiền tố năm.
  if (query.namSinhTu !== undefined || query.namSinhDen !== undefined) {
    const range: { gte?: string; lt?: string } = {};
    if (query.namSinhTu !== undefined) range.gte = String(query.namSinhTu).padStart(4, '0');
    if (query.namSinhDen !== undefined) range.lt = String(query.namSinhDen + 1).padStart(4, '0');
    where.ngayGioSinh = range;
    if (hideLiving) where.AND = { trangThai: 'Đã mất' };
  }

  const [rows, totalInTree] = await Promise.all([
    fetchRows(where),
    prisma.thanhVien.count({ where: { maCayGiaPha: treeId } }),
  ]);

  const keyword = query.q ? normalizeText(query.q) : '';
  const matched = keyword
    ? rows.filter(
        (m) =>
          normalizeText(m.hoTen).includes(keyword) || m.maThanhVien.toLowerCase().includes(keyword)
      )
    : rows;

  matched.sort(buildComparator(query.sortBy, query.sortDir));

  const total = matched.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const offset = (query.page - 1) * query.pageSize;

  const items: MemberRow[] = matched.slice(offset, offset + query.pageSize).map((m, idx) => ({
    stt: offset + idx + 1,
    maThanhVien: m.maThanhVien,
    hoTen: m.hoTen,
    gioiTinh: m.gioiTinh,
    ngaySinh: hideLiving && m.trangThai !== 'Đã mất' ? '' : m.ngayGioSinh,
    doi: m.doi,
    maCha: m.maCha,
    maMe: m.maMe,
    tenCha: m.cha?.hoTen ?? null,
    tenMe: m.me?.hoTen ?? null,
    maQueQuan: m.maQueQuan,
    tenQueQuan: m.queQuan.tenQueQuan,
    maNgheNghiep: m.maNgheNghiep,
    tenNgheNghiep: m.ngheNghiep.tenNgheNghiep,
    trangThai: m.trangThai,
  }));

  return {
    items,
    pagination: { page: query.page, pageSize: query.pageSize, total, totalPages },
    totalInTree,
  };
}
