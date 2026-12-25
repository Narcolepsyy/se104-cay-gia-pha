import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { getVietnamTodayIso } from '../utils/codeGen.js';
import { AppError, fieldError } from '../utils/errors.js';
import { writeLock } from '../utils/lock.js';
import type { AuthContext } from '../middleware/auth.middleware.js';
import { canEditTree, INPUT_FUNCTIONS, listFunctions, listTreeAccess } from './access.service.js';
import { assertMemberFree } from './share.service.js';

export interface SafeAccount {
  tenDangNhap: string;
  maThanhVien: string | null;
  maNhomQuyen: string;
  ngayTao: string;
  trangThai: string;
  hoTenHienThi: string | null;
  thanhVien?: {
    maThanhVien: string;
    hoTen: string;
    doi: number;
    maCayGiaPha: string;
  } | null;
  nhomNguoiDung?: {
    maNhomQuyen: string;
    tenNhomQuyen: string;
    moTa?: string;
  };
}

function sanitizeAccount<T extends { matKhauHash: string }>(account: T): Omit<T, 'matKhauHash'> {
  const { matKhauHash: _removed, ...safe } = account;
  return safe;
}

function signAuthToken(tenDangNhap: string, maNhomQuyen: string): string {
  return jwt.sign({ sub: tenDangNhap, maNhomQuyen }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

async function fetchAccountWithPermissions(tenDangNhap: string) {
  return prisma.taiKhoan.findUnique({
    where: { tenDangNhap },
    include: {
      thanhVien: {
        select: { maThanhVien: true, hoTen: true, doi: true, maCayGiaPha: true },
      },
      nhomNguoiDung: {
        include: {
          phanQuyen: true,
        },
      },
    },
  });
}

export async function login(tenDangNhap: string, matKhau: string) {
  const cleanUser = tenDangNhap.trim();
  let account = await fetchAccountWithPermissions(cleanUser);

  if (!account) {
    const all = await prisma.taiKhoan.findMany({
      include: {
        thanhVien: {
          select: { maThanhVien: true, hoTen: true, doi: true, maCayGiaPha: true },
        },
        nhomNguoiDung: {
          include: {
            phanQuyen: true,
          },
        },
      },
    });
    account = all.find((t) => t.tenDangNhap.toLowerCase() === cleanUser.toLowerCase()) ?? null;
  }

  if (!account) {
    throw new AppError('Tên đăng nhập không tồn tại trong hệ thống.', 401);
  }

  if (account.trangThai === 'Khóa') {
    throw new AppError(
      'Tài khoản này đang bị tạm khóa. Vui lòng liên hệ Quản trị hệ thống để được mở lại.',
      403
    );
  }

  const matched = await bcrypt.compare(matKhau, account.matKhauHash);
  if (!matched) {
    throw new AppError('Mật khẩu xác thực không chính xác.', 401);
  }

  const token = signAuthToken(account.tenDangNhap, account.maNhomQuyen);
  const permissions = account.nhomNguoiDung.phanQuyen.map((p) => p.maChucNang);
  const role = {
    maNhomQuyen: account.nhomNguoiDung.maNhomQuyen,
    tenNhomQuyen: account.nhomNguoiDung.tenNhomQuyen,
    moTa: account.nhomNguoiDung.moTa,
  };

  const { phanQuyen: _pq, ...roleSummary } = account.nhomNguoiDung;

  return {
    token,
    account: sanitizeAccount({ ...account, nhomNguoiDung: roleSummary }),
    role,
    permissions,
  };
}

export async function loginAsGuest() {
  const guests = await prisma.taiKhoan.findMany({
    where: {
      maNhomQuyen: 'NQ_GUEST',
      trangThai: 'Kích hoạt',
    },
    include: {
      thanhVien: {
        select: { maThanhVien: true, hoTen: true, doi: true, maCayGiaPha: true },
      },
      nhomNguoiDung: {
        include: {
          phanQuyen: true,
        },
      },
    },
  });

  const guest = guests.find((g) => g.tenDangNhap === 'khach_xem') ?? guests[0];
  if (!guest) {
    throw new AppError('Tài khoản khách tra cứu hiện đang bị khóa.', 403);
  }

  const token = signAuthToken(guest.tenDangNhap, guest.maNhomQuyen);
  const permissions = guest.nhomNguoiDung.phanQuyen.map((p) => p.maChucNang);
  const role = {
    maNhomQuyen: guest.nhomNguoiDung.maNhomQuyen,
    tenNhomQuyen: guest.nhomNguoiDung.tenNhomQuyen,
    moTa: guest.nhomNguoiDung.moTa,
  };
  const { phanQuyen: _pq, ...roleSummary } = guest.nhomNguoiDung;

  return {
    token,
    account: sanitizeAccount({ ...guest, nhomNguoiDung: roleSummary }),
    role,
    permissions,
  };
}

export async function getMe(tenDangNhap: string) {
  const account = await fetchAccountWithPermissions(tenDangNhap);
  if (!account) {
    throw new AppError('Tài khoản không tồn tại.', 404);
  }
  if (account.trangThai !== 'Kích hoạt') {
    throw new AppError('Tài khoản đang bị khóa hoặc không còn hoạt động.', 403);
  }

  const permissions = account.nhomNguoiDung.phanQuyen.map((p) => p.maChucNang);
  const role = {
    maNhomQuyen: account.nhomNguoiDung.maNhomQuyen,
    tenNhomQuyen: account.nhomNguoiDung.tenNhomQuyen,
    moTa: account.nhomNguoiDung.moTa,
  };
  const { phanQuyen: _pq, ...roleSummary } = account.nhomNguoiDung;

  return {
    account: sanitizeAccount({ ...account, nhomNguoiDung: roleSummary }),
    role,
    permissions,
  };
}

export async function refreshSession(tenDangNhap: string) {
  const account = await fetchAccountWithPermissions(tenDangNhap);
  if (!account) {
    throw new AppError('Tài khoản không tồn tại.', 404);
  }
  if (account.trangThai !== 'Kích hoạt') {
    throw new AppError('Tài khoản đang bị khóa hoặc không còn hoạt động.', 403);
  }

  const token = signAuthToken(account.tenDangNhap, account.maNhomQuyen);
  const permissions = account.nhomNguoiDung.phanQuyen.map((p) => p.maChucNang);
  const role = {
    maNhomQuyen: account.nhomNguoiDung.maNhomQuyen,
    tenNhomQuyen: account.nhomNguoiDung.tenNhomQuyen,
    moTa: account.nhomNguoiDung.moTa,
  };
  const { phanQuyen: _pq, ...roleSummary } = account.nhomNguoiDung;

  return {
    token,
    account: sanitizeAccount({ ...account, nhomNguoiDung: roleSummary }),
    role,
    permissions,
  };
}

export async function changePassword(tenDangNhap: string, matKhauCu: string, matKhauMoi: string) {
  const account = await prisma.taiKhoan.findUnique({ where: { tenDangNhap } });
  if (!account) {
    throw new AppError('Không tìm thấy tài khoản.', 404);
  }

  const isCurrentValid = await bcrypt.compare(matKhauCu, account.matKhauHash);
  if (!isCurrentValid) {
    throw fieldError('matKhauCu', 'Mật khẩu hiện tại không chính xác.');
  }

  if (matKhauCu === matKhauMoi) {
    throw fieldError('matKhauMoi', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
  }

  const nextHash = await bcrypt.hash(matKhauMoi, 10);
  await prisma.taiKhoan.update({
    where: { tenDangNhap },
    data: { matKhauHash: nextHash },
  });

  return { tenDangNhap };
}

export async function listAccounts(filters?: {
  search?: string;
  maNhomQuyen?: string;
  trangThai?: string;
}) {
  const accounts = await prisma.taiKhoan.findMany({
    where: {
      ...(filters?.maNhomQuyen ? { maNhomQuyen: filters.maNhomQuyen } : {}),
      ...(filters?.trangThai ? { trangThai: filters.trangThai } : {}),
    },
    include: {
      thanhVien: {
        select: { maThanhVien: true, hoTen: true, doi: true, maCayGiaPha: true },
      },
      nhomNguoiDung: {
        select: { maNhomQuyen: true, tenNhomQuyen: true },
      },
    },
    orderBy: [{ ngayTao: 'desc' }, { tenDangNhap: 'asc' }],
  });

  const q = filters?.search?.trim().toLowerCase();
  const filtered = q
    ? accounts.filter(
        (acc) =>
          acc.tenDangNhap.toLowerCase().includes(q) ||
          (acc.hoTenHienThi ?? '').toLowerCase().includes(q) ||
          (acc.thanhVien?.hoTen ?? '').toLowerCase().includes(q) ||
          (acc.maThanhVien ?? '').toLowerCase().includes(q)
      )
    : accounts;

  return filtered.map(sanitizeAccount);
}

export async function getAccountByUsername(username: string) {
  const account = await prisma.taiKhoan.findUnique({
    where: { tenDangNhap: username },
    include: {
      thanhVien: {
        select: { maThanhVien: true, hoTen: true, doi: true, maCayGiaPha: true },
      },
      nhomNguoiDung: {
        select: { maNhomQuyen: true, tenNhomQuyen: true },
      },
    },
  });
  if (!account) {
    throw new AppError(`Không tìm thấy tài khoản "${username}".`, 404);
  }
  return sanitizeAccount(account);
}

function assertMemberLinked(maNhomQuyen: string, maThanhVien: string | null) {
  if (maNhomQuyen === 'NQ_MEMBER' && !maThanhVien) {
    throw fieldError(
      'maThanhVien',
      'Tài khoản nhóm Thành viên phải liên kết với một thành viên trong phả hệ.',
      'MEMBER_LINK_REQUIRED'
    );
  }
}

function assertGuestReadOnly(maNhomQuyen: string, permissions: string[]) {
  if (maNhomQuyen === 'NQ_GUEST' && permissions.some((code) => INPUT_FUNCTIONS.has(code))) {
    throw new AppError(
      'Nhóm Khách chỉ được xem, không thể cấp chức năng nhập liệu hoặc quản trị.',
      400,
      { code: 'GUEST_READ_ONLY' }
    );
  }
}

async function assertUsernameFree(tenDangNhap: string) {
  const accounts = await prisma.taiKhoan.findMany({ select: { tenDangNhap: true } });
  if (accounts.some((a) => a.tenDangNhap.toLowerCase() === tenDangNhap.toLowerCase())) {
    throw fieldError(
      'tenDangNhap',
      `Tên đăng nhập "${tenDangNhap}" đã tồn tại.`,
      'USERNAME_EXISTS',
      409
    );
  }
}

/** YC11: người dùng tự đăng ký, vào nhóm Thành viên và chưa gắn với ai trong cây nào. */
export async function register(input: {
  tenDangNhap: string;
  matKhau: string;
  hoTenHienThi: string;
}) {
  const matKhauHash = await bcrypt.hash(input.matKhau, 10);
  await writeLock(async () => {
    await assertUsernameFree(input.tenDangNhap);
    await prisma.taiKhoan.create({
      data: {
        tenDangNhap: input.tenDangNhap,
        matKhauHash,
        maNhomQuyen: 'NQ_MEMBER',
        ngayTao: getVietnamTodayIso(),
        trangThai: 'Kích hoạt',
        hoTenHienThi: input.hoTenHienThi,
      },
    });
  });
  return refreshSession(input.tenDangNhap);
}

/**
 * Gắn tài khoản với một thành viên là cho xem cây của người đó, nên người gắn phải có quyền sửa cây;
 * nếu không, quản trị hệ thống sẽ mở được cây riêng tư của người khác.
 */
async function assertLinkable(maThanhVien: string, tenDangNhap: string, actor: AuthContext) {
  const member = await prisma.thanhVien.findUnique({ where: { maThanhVien } });
  if (!member || !canEditTree((await listTreeAccess(actor)).get(member.maCayGiaPha))) {
    throw fieldError(
      'maThanhVien',
      `Không tìm thấy thành viên "${maThanhVien}" trong các cây bạn được sửa.`
    );
  }
  await assertMemberFree(maThanhVien, tenDangNhap);
  return member.hoTen;
}

export async function createAccount(input: {
  tenDangNhap: string;
  matKhau: string;
  maThanhVien?: string | null;
  maNhomQuyen: string;
  trangThai: 'Kích hoạt' | 'Khóa';
  hoTenHienThi?: string;
}, actor: AuthContext) {
  const cleanUser = input.tenDangNhap.trim();
  await assertUsernameFree(cleanUser);

  const role = await prisma.nhomNguoiDung.findUnique({
    where: { maNhomQuyen: input.maNhomQuyen },
  });
  if (!role) {
    throw new AppError(`Nhóm quyền "${input.maNhomQuyen}" không tồn tại.`, 400);
  }

  let linkedMemberName: string | undefined;
  const maThanhVien = input.maThanhVien ?? null;
  assertMemberLinked(input.maNhomQuyen, maThanhVien);
  if (maThanhVien) linkedMemberName = await assertLinkable(maThanhVien, cleanUser, actor);

  const matKhauHash = await bcrypt.hash(input.matKhau, 10);
  const created = await prisma.taiKhoan.create({
    data: {
      tenDangNhap: cleanUser,
      matKhauHash,
      maThanhVien,
      maNhomQuyen: input.maNhomQuyen,
      ngayTao: getVietnamTodayIso(),
      trangThai: input.trangThai,
      hoTenHienThi: input.hoTenHienThi?.trim() || linkedMemberName || cleanUser,
    },
    include: {
      thanhVien: {
        select: { maThanhVien: true, hoTen: true, doi: true, maCayGiaPha: true },
      },
      nhomNguoiDung: {
        select: { maNhomQuyen: true, tenNhomQuyen: true },
      },
    },
  });

  return sanitizeAccount(created);
}

export async function updateAccount(
  username: string,
  input: {
    matKhau?: string;
    maThanhVien?: string | null;
    maNhomQuyen?: string;
    trangThai?: 'Kích hoạt' | 'Khóa';
    hoTenHienThi?: string;
  },
  actor: AuthContext
) {
  const actorUsername = actor.tenDangNhap;
  const existing = await prisma.taiKhoan.findUnique({ where: { tenDangNhap: username } });
  if (!existing) {
    throw new AppError(`Không tìm thấy tài khoản "${username}".`, 404);
  }

  if (username === 'admin' && input.trangThai === 'Khóa') {
    throw new AppError('Không thể khóa tài khoản quản trị gốc "admin".', 400);
  }
  if (username === 'admin' && input.maNhomQuyen && input.maNhomQuyen !== 'NQ_ADMIN') {
    throw new AppError('Không thể hạ quyền tài khoản quản trị gốc "admin".', 400);
  }
  if (username === actorUsername && input.trangThai === 'Khóa') {
    throw new AppError('Không thể tự khóa chính tài khoản đang đăng nhập.', 400);
  }

  if (input.maNhomQuyen) {
    const role = await prisma.nhomNguoiDung.findUnique({
      where: { maNhomQuyen: input.maNhomQuyen },
    });
    if (!role) {
      throw new AppError(`Nhóm quyền "${input.maNhomQuyen}" không tồn tại.`, 400);
    }
  }

  // Tài khoản tự đăng ký vốn chưa gắn với ai, nên không bắt gắn khi chỉ sửa thông tin khác
  const selfRegistered = existing.maNhomQuyen === 'NQ_MEMBER' && !existing.maThanhVien;
  if (!selfRegistered && (input.maNhomQuyen !== undefined || input.maThanhVien !== undefined)) {
    assertMemberLinked(
      input.maNhomQuyen ?? existing.maNhomQuyen,
      input.maThanhVien === undefined ? existing.maThanhVien : input.maThanhVien
    );
  }

  let linkedMemberName: string | undefined;
  if (input.maThanhVien && input.maThanhVien !== existing.maThanhVien) {
    linkedMemberName = await assertLinkable(input.maThanhVien, username, actor);
  }

  const data: {
    matKhauHash?: string;
    maThanhVien?: string | null;
    maNhomQuyen?: string;
    trangThai?: string;
    hoTenHienThi?: string | null;
  } = {};

  if (input.matKhau && input.matKhau.trim().length > 0) {
    data.matKhauHash = await bcrypt.hash(input.matKhau, 10);
  }
  if (input.maThanhVien !== undefined) {
    data.maThanhVien = input.maThanhVien;
  }
  if (input.maNhomQuyen !== undefined) {
    data.maNhomQuyen = input.maNhomQuyen;
  }
  if (input.trangThai !== undefined) {
    data.trangThai = input.trangThai;
  }
  if (input.hoTenHienThi !== undefined) {
    data.hoTenHienThi =
      input.hoTenHienThi.trim() || linkedMemberName || existing.hoTenHienThi || username;
  }

  const updated = await prisma.taiKhoan.update({
    where: { tenDangNhap: username },
    data,
    include: {
      thanhVien: {
        select: { maThanhVien: true, hoTen: true, doi: true, maCayGiaPha: true },
      },
      nhomNguoiDung: {
        select: { maNhomQuyen: true, tenNhomQuyen: true },
      },
    },
  });

  return sanitizeAccount(updated);
}

export async function updateAccountStatus(
  username: string,
  trangThai: 'Kích hoạt' | 'Khóa',
  actor: AuthContext
) {
  return updateAccount(username, { trangThai }, actor);
}

export async function deleteAccount(username: string, actorUsername: string) {
  const existing = await prisma.taiKhoan.findUnique({ where: { tenDangNhap: username } });
  if (!existing) {
    throw new AppError(`Không tìm thấy tài khoản "${username}".`, 404);
  }
  if (username === 'admin') {
    throw new AppError('Không thể xóa tài khoản quản trị gốc "admin".', 400);
  }
  if (username === actorUsername) {
    throw new AppError('Không thể tự xóa chính tài khoản đang đăng nhập.', 400);
  }

  const treeCount = await prisma.cayGiaPha.count({ where: { nguoiTao: username } });
  if (treeCount > 0) {
    throw new AppError(
      'Không thể xóa tài khoản đang là người tạo cây gia phả; hãy khóa tài khoản thay thế.',
      409
    );
  }

  await prisma.taiKhoan.delete({ where: { tenDangNhap: username } });
  return { tenDangNhap: username };
}

export async function listRolesMatrix() {
  const [roles, functions, permissions] = await Promise.all([
    prisma.nhomNguoiDung.findMany({ orderBy: { maNhomQuyen: 'asc' } }),
    listFunctions(),
    prisma.phanQuyen.findMany(),
  ]);

  const roleOrder = ['NQ_ADMIN', 'NQ_MEMBER', 'NQ_GUEST'];
  const sortedRoles = [...roles].sort((a, b) => {
    const ia = roleOrder.indexOf(a.maNhomQuyen);
    const ib = roleOrder.indexOf(b.maNhomQuyen);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.maNhomQuyen.localeCompare(b.maNhomQuyen);
  });

  const rolesWithPermissions = sortedRoles.map((r) => ({
    ...r,
    permissions: permissions
      .filter((p) => p.maNhomQuyen === r.maNhomQuyen)
      .map((p) => p.maChucNang),
  }));

  return {
    roles: rolesWithPermissions,
    functions,
    permissions,
  };
}

export async function createRole(input: {
  maNhomQuyen: string;
  tenNhomQuyen: string;
  moTa: string;
  permissions: string[];
}) {
  const code = input.maNhomQuyen.trim().toUpperCase();
  const [dupCode, dupName] = await Promise.all([
    prisma.nhomNguoiDung.findUnique({ where: { maNhomQuyen: code } }),
    prisma.nhomNguoiDung.findUnique({ where: { tenNhomQuyen: input.tenNhomQuyen.trim() } }),
  ]);
  if (dupCode) {
    throw new AppError(`Mã nhóm quyền "${code}" đã tồn tại.`, 409);
  }
  if (dupName) {
    throw new AppError(`Tên nhóm quyền "${input.tenNhomQuyen.trim()}" đã tồn tại.`, 409);
  }

  const uniquePermissions = Array.from(new Set(input.permissions));
  if (uniquePermissions.length > 0) {
    const validFns = await prisma.chucNang.findMany({
      where: { maChucNang: { in: uniquePermissions } },
      select: { maChucNang: true },
    });
    const validSet = new Set(validFns.map((f) => f.maChucNang));
    const invalid = uniquePermissions.filter((p) => !validSet.has(p));
    if (invalid.length > 0) {
      throw new AppError(`Mã chức năng không hợp lệ: ${invalid.join(', ')}`, 400);
    }
  }

  const role = await prisma.$transaction(async (tx) => {
    const created = await tx.nhomNguoiDung.create({
      data: {
        maNhomQuyen: code,
        tenNhomQuyen: input.tenNhomQuyen.trim(),
        moTa: input.moTa.trim(),
      },
    });
    if (uniquePermissions.length > 0) {
      await tx.phanQuyen.createMany({
        data: uniquePermissions.map((maChucNang) => ({
          maNhomQuyen: code,
          maChucNang,
        })),
      });
    }
    return created;
  });

  return {
    role,
    permissions: uniquePermissions,
  };
}

export async function getRolePermissions(roleId: string) {
  const role = await prisma.nhomNguoiDung.findUnique({ where: { maNhomQuyen: roleId } });
  if (!role) {
    throw new AppError(`Không tìm thấy nhóm quyền "${roleId}".`, 404);
  }
  const [assigned, allFunctions] = await Promise.all([
    prisma.phanQuyen.findMany({ where: { maNhomQuyen: roleId } }),
    listFunctions(),
  ]);

  return {
    role,
    permissions: assigned.map((p) => p.maChucNang),
    allFunctions,
  };
}

export async function updateRolePermissions(roleId: string, permissions: string[]) {
  const role = await prisma.nhomNguoiDung.findUnique({ where: { maNhomQuyen: roleId } });
  if (!role) {
    throw new AppError(`Không tìm thấy nhóm quyền "${roleId}".`, 404);
  }

  const uniquePermissions = Array.from(new Set(permissions));
  assertGuestReadOnly(roleId, uniquePermissions);

  if (uniquePermissions.length > 0) {
    const validFns = await prisma.chucNang.findMany({
      where: { maChucNang: { in: uniquePermissions } },
      select: { maChucNang: true },
    });
    const validSet = new Set(validFns.map((f) => f.maChucNang));
    const invalid = uniquePermissions.filter((p) => !validSet.has(p));
    if (invalid.length > 0) {
      throw new AppError(`Mã chức năng không hợp lệ: ${invalid.join(', ')}`, 400);
    }
  }

  if (
    roleId === 'NQ_ADMIN' &&
    (!uniquePermissions.includes('dashboard') || !uniquePermissions.includes('tai-khoan'))
  ) {
    throw new AppError(
      'Không thể thu hồi quyền truy cập Phả đồ hoặc Quản lý phân quyền của Quản trị hệ thống.',
      400
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.phanQuyen.deleteMany({ where: { maNhomQuyen: roleId } });
    if (uniquePermissions.length > 0) {
      await tx.phanQuyen.createMany({
        data: uniquePermissions.map((maChucNang) => ({
          maNhomQuyen: roleId,
          maChucNang,
        })),
      });
    }
  });

  return {
    role,
    permissions: uniquePermissions,
  };
}
