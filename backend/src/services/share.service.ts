import { prisma } from '../db/prisma.js';
import type { ShareInput, ShareUpdate } from '../schemas/share.schema.js';
import { getVietnamTodayIso } from '../utils/codeGen.js';
import { AppError, fieldError } from '../utils/errors.js';
import { writeLock } from '../utils/lock.js';
import { normalizeText } from './memberSearch.service.js';

const PUBLIC_SEARCH_LIMIT = 20;

type TreeRef = { maCayGiaPha: string; nguoiTao: string };

const displayName = (account: { tenDangNhap: string; hoTenHienThi: string | null }) =>
  account.hoTenHienThi ?? account.tenDangNhap;

/** Người trong danh sách chia sẻ của cây, không kể dòng "Tôi là" của chính chủ cây. */
export async function listShares(tree: TreeRef) {
  const rows = await prisma.chiaSeCay.findMany({
    where: { maCayGiaPha: tree.maCayGiaPha, tenDangNhap: { not: tree.nguoiTao } },
    include: {
      taiKhoan: { select: { tenDangNhap: true, hoTenHienThi: true } },
      thanhVien: { select: { hoTen: true } },
    },
    orderBy: [{ ngayMoi: 'desc' }, { tenDangNhap: 'asc' }],
  });
  return rows.map(({ taiKhoan, thanhVien, ...share }) => ({
    ...share,
    hoTenHienThi: displayName(taiKhoan),
    tenThanhVien: thanhVien?.hoTen ?? null,
  }));
}

/** Mỗi thành viên ứng với một tài khoản, tính cả liên kết trong hồ sơ tài khoản lẫn trong lời mời. */
export async function assertMemberFree(maThanhVien: string, tenDangNhap: string) {
  const other = { maThanhVien, NOT: { tenDangNhap } };
  const taken =
    (await prisma.taiKhoan.findFirst({ where: other, select: { tenDangNhap: true } })) ??
    (await prisma.chiaSeCay.findFirst({ where: other, select: { tenDangNhap: true } }));
  if (taken) {
    throw fieldError(
      'maThanhVien',
      `Thành viên ${maThanhVien} đã được liên kết với tài khoản "${taken.tenDangNhap}". Mỗi thành viên chỉ gắn tối đa 1 tài khoản.`,
      'MEMBER_ALREADY_LINKED',
      409
    );
  }
}

async function assertMemberOfTree(maThanhVien: string, tenDangNhap: string, treeId: string) {
  const member = await prisma.thanhVien.findUnique({
    where: { maThanhVien },
    select: { maCayGiaPha: true },
  });
  if (member?.maCayGiaPha !== treeId) {
    throw fieldError('maThanhVien', 'Hãy chọn một thành viên của cây này.');
  }
  await assertMemberFree(maThanhVien, tenDangNhap);
}

export function inviteToTree(tree: TreeRef, input: ShareInput) {
  return writeLock(async () => {
    const wanted = input.tenDangNhap.toLowerCase();
    const accounts = await prisma.taiKhoan.findMany({
      select: { tenDangNhap: true, hoTenHienThi: true, maNhomQuyen: true, trangThai: true },
    });
    const account =
      accounts.find((row) => row.tenDangNhap === input.tenDangNhap) ??
      accounts.find((row) => row.tenDangNhap.toLowerCase() === wanted);
    if (!account || account.maNhomQuyen === 'NQ_GUEST' || account.trangThai !== 'Kích hoạt') {
      throw fieldError(
        'tenDangNhap',
        `Không có tài khoản "${input.tenDangNhap}". Hãy nhờ người đó đăng ký rồi gửi bạn tên đăng nhập.`,
        'ACCOUNT_NOT_FOUND',
        404
      );
    }
    const { tenDangNhap } = account;
    if (tenDangNhap === tree.nguoiTao) {
      throw fieldError('tenDangNhap', 'Đây là tài khoản của chính bạn.');
    }
    const key = { maCayGiaPha: tree.maCayGiaPha, tenDangNhap };
    if (await prisma.chiaSeCay.findUnique({ where: { maCayGiaPha_tenDangNhap: key } })) {
      throw fieldError('tenDangNhap', `Bạn đã mời "${tenDangNhap}" rồi.`, 'ALREADY_INVITED', 409);
    }
    const maThanhVien = input.maThanhVien ?? null;
    if (maThanhVien) await assertMemberOfTree(maThanhVien, tenDangNhap, tree.maCayGiaPha);
    await prisma.chiaSeCay.create({
      data: { ...key, quyen: input.quyen, maThanhVien, ngayMoi: getVietnamTodayIso() },
    });
    return { tenDangNhap, hoTenHienThi: displayName(account) };
  });
}

async function findShare(tree: TreeRef, tenDangNhap: string) {
  const share =
    tenDangNhap === tree.nguoiTao
      ? null
      : await prisma.chiaSeCay.findUnique({
          where: { maCayGiaPha_tenDangNhap: { maCayGiaPha: tree.maCayGiaPha, tenDangNhap } },
        });
  if (!share) {
    throw new AppError(`"${tenDangNhap}" không có trong danh sách chia sẻ của cây này.`, 404);
  }
  return share;
}

export function updateShare(tree: TreeRef, tenDangNhap: string, input: ShareUpdate) {
  return writeLock(async () => {
    await findShare(tree, tenDangNhap);
    if (input.maThanhVien) {
      await assertMemberOfTree(input.maThanhVien, tenDangNhap, tree.maCayGiaPha);
    }
    return prisma.chiaSeCay.update({
      where: { maCayGiaPha_tenDangNhap: { maCayGiaPha: tree.maCayGiaPha, tenDangNhap } },
      data: input,
    });
  });
}

export async function removeShare(tree: TreeRef, tenDangNhap: string) {
  await findShare(tree, tenDangNhap);
  await prisma.chiaSeCay.delete({
    where: { maCayGiaPha_tenDangNhap: { maCayGiaPha: tree.maCayGiaPha, tenDangNhap } },
  });
}

/** Chủ cây tự chọn mình là ai trong cây; cần để ghi tên thủ quỹ khi lập phiếu. */
export function setOwnerMember(tree: TreeRef, maThanhVien: string | null) {
  return writeLock(async () => {
    const key = { maCayGiaPha: tree.maCayGiaPha, tenDangNhap: tree.nguoiTao };
    if (!maThanhVien) {
      await prisma.chiaSeCay.deleteMany({ where: key });
      return;
    }
    await assertMemberOfTree(maThanhVien, tree.nguoiTao, tree.maCayGiaPha);
    await prisma.chiaSeCay.upsert({
      where: { maCayGiaPha_tenDangNhap: key },
      create: {
        ...key,
        maThanhVien,
        quyen: 'Sửa',
        trangThai: 'Đã đồng ý',
        ngayMoi: getVietnamTodayIso(),
      },
      update: { maThanhVien },
    });
  });
}

/** Lời mời đang chờ người này trả lời. */
export async function listInvitations(tenDangNhap: string) {
  const rows = await prisma.chiaSeCay.findMany({
    where: { tenDangNhap, trangThai: 'Chờ đồng ý' },
    include: {
      cayGiaPha: {
        select: {
          tenCayGiaPha: true,
          taiKhoanTao: { select: { tenDangNhap: true, hoTenHienThi: true } },
        },
      },
      thanhVien: { select: { hoTen: true } },
    },
    orderBy: [{ ngayMoi: 'desc' }, { maCayGiaPha: 'asc' }],
  });
  return rows.map((row) => ({
    maCayGiaPha: row.maCayGiaPha,
    tenCayGiaPha: row.cayGiaPha.tenCayGiaPha,
    nguoiMoi: displayName(row.cayGiaPha.taiKhoanTao),
    quyen: row.quyen,
    tenThanhVien: row.thanhVien?.hoTen ?? null,
    ngayMoi: row.ngayMoi,
  }));
}

export async function acceptInvitation(maCayGiaPha: string, tenDangNhap: string) {
  const { count } = await prisma.chiaSeCay.updateMany({
    where: { maCayGiaPha, tenDangNhap, trangThai: 'Chờ đồng ý' },
    data: { trangThai: 'Đã đồng ý' },
  });
  if (count === 0) throw new AppError('Lời mời này không còn hiệu lực.', 404);
  return prisma.cayGiaPha.findUniqueOrThrow({
    where: { maCayGiaPha },
    select: { maCayGiaPha: true, tenCayGiaPha: true },
  });
}

/** Từ chối lời mời đang chờ, hoặc rời một cây đã nhận. */
export async function dropInvitation(maCayGiaPha: string, tenDangNhap: string) {
  const { count } = await prisma.chiaSeCay.deleteMany({
    where: { maCayGiaPha, tenDangNhap, cayGiaPha: { nguoiTao: { not: tenDangNhap } } },
  });
  if (count === 0) throw new AppError('Lời mời này không còn hiệu lực.', 404);
}

/** Tìm cây công khai theo tên, không phân biệt dấu. */
export async function searchPublicTrees(q: string) {
  const keyword = normalizeText(q);
  const rows = await prisma.cayGiaPha.findMany({
    where: { congKhai: true },
    select: {
      maCayGiaPha: true,
      tenCayGiaPha: true,
      loaiCay: true,
      taiKhoanTao: { select: { tenDangNhap: true, hoTenHienThi: true } },
      _count: { select: { thanhVien: true } },
    },
    orderBy: { maCayGiaPha: 'asc' },
  });
  return rows
    .filter((row) => normalizeText(row.tenCayGiaPha).includes(keyword))
    .slice(0, PUBLIC_SEARCH_LIMIT)
    .map(({ taiKhoanTao, _count, ...tree }) => ({
      ...tree,
      tenChuCay: displayName(taiKhoanTao),
      soThanhVien: _count.thanhVien,
    }));
}
