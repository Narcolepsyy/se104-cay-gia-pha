import fs from 'node:fs/promises';
import path from 'node:path';
import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/errors.js';
import { writeLock } from '../utils/lock.js';

export const BACKUP_SCHEMA_VERSION = 'giaphaviet-v1';
export type BackupKind = 'auto' | 'manual' | 'pre-restore';

type Row = Record<string, unknown>;
type Snapshot = Record<string, Row[]>;
type TableDelegate = {
  findMany(): Promise<Row[]>;
  deleteMany(): Promise<unknown>;
  createMany(args: { data: Row[] }): Promise<unknown>;
};

/** Thứ tự nạp lại: bảng được tham chiếu đứng trước. Khi xóa thì đi ngược lại. */
const TABLES = [
  'loaiQuanHe',
  'queQuan',
  'ngheNghiep',
  'loaiThanhTich',
  'nguyenNhanMat',
  'diaDiemMaiTang',
  'mocTuoiMungTho',
  'loaiThuChi',
  'thamSo',
  'quyTacXungHo',
  'nhomNguoiDung',
  'chucNang',
  'phanQuyen',
  'taiKhoan',
  'cayGiaPha',
  'thanhVien',
  'chiaSeCay',
  'ghiNhanThanhTich',
  'ketThuc',
  'baoCaoTangGiam',
  'baoCaoThanhTich',
  'suKien',
  'phieuThuQuy',
  'phieuChiQuy',
] as const;

/** Bảng thêm sau này: file sao lưu cũ không có thì coi như rỗng. */
const OPTIONAL_TABLES = new Set<string>(['chiaSeCay']);

const KEEP: Record<BackupKind, number> = { auto: 14, manual: 30, 'pre-restore': 10 };
const FILE_PATTERN = /^giaphaviet-(\d{8}T\d{9}Z)-(auto|manual|pre-restore)\.json$/;

const modelByKey = new Map(
  Prisma.dmmf.datamodel.models.map((model) => [
    model.name[0].toLowerCase() + model.name.slice(1),
    model,
  ])
);

function delegate(db: unknown, table: string): TableDelegate {
  return (db as Record<string, TableDelegate>)[table];
}

function invalidBackup(message: string): AppError {
  return new AppError(`File sao lưu không hợp lệ: ${message}`, 400, { code: 'INVALID_BACKUP' });
}

/**
 * File tạo trước khi phiếu thưởng tham chiếu thành tích: nối lại theo đúng quy tắc của migration
 * param_dates_and_reward_link, chỉ khi phiếu và thành tích khớp một-một.
 */
function linkOldRewards(snapshot: Snapshot): Snapshot {
  const quotaOf = new Map(
    snapshot.loaiThanhTich.map((row) => [row.maLoaiThanhTich, Number(row.dinhMucKhenThuong)])
  );
  const pairs = snapshot.phieuChiQuy
    .filter((voucher) => voucher.maLoaiThuChi === 'LTC04')
    .flatMap((voucher) =>
      snapshot.ghiNhanThanhTich
        .filter(
          (item) =>
            item.maThanhVien === voucher.maThanhVienNhan &&
            String(item.ngayPhatSinh) <= String(voucher.ngayChi) &&
            quotaOf.get(item.maLoaiThanhTich) === Number(voucher.soTienChi)
        )
        .map((item) => ({ voucher: voucher.maPhieuChi, achievement: item.maGhiNhan }))
    );
  const linkOf = new Map(
    pairs
      .filter(
        (pair) =>
          pairs.filter((p) => p.voucher === pair.voucher || p.achievement === pair.achievement)
            .length === 1
      )
      .map((pair) => [pair.voucher, pair.achievement])
  );
  return {
    ...snapshot,
    phieuChiQuy: snapshot.phieuChiQuy.map((row) => ({
      ...row,
      maGhiNhan: linkOf.get(row.maPhieuChi) ?? null,
    })),
  };
}

/** Chỉ giữ các cột có trong lược đồ và kiểm tra kiểu của từng cột. */
function parseSnapshot(payload: unknown): Snapshot {
  const file = payload as { schemaVersion?: unknown; database?: unknown } | null;
  if (!file || typeof file !== 'object' || file.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw invalidBackup('đây không phải file sao lưu của phần mềm này.');
  }
  const database = file.database as Record<string, unknown> | undefined;
  if (!database || typeof database !== 'object') throw invalidBackup('không có dữ liệu.');

  const snapshot: Snapshot = {};
  for (const table of TABLES) {
    const rows = database[table] ?? (OPTIONAL_TABLES.has(table) ? [] : undefined);
    if (!Array.isArray(rows)) throw invalidBackup(`thiếu phần dữ liệu "${table}".`);
    const fields = modelByKey.get(table)!.fields.filter((field) => field.kind === 'scalar');
    snapshot[table] = rows.map((row, index) => {
      if (!row || typeof row !== 'object') {
        throw invalidBackup(`phần "${table}", dòng ${index + 1} không đúng cấu trúc.`);
      }
      const clean: Row = {};
      for (const field of fields) {
        // Bản sao lưu cũ chưa có các cột thêm sau này: dùng giá trị mặc định của lược đồ
        const fallback = field.isRequired && field.hasDefaultValue ? field.default : null;
        const value = (row as Row)[field.name] ?? fallback;
        const valid =
          value === null
            ? !field.isRequired
            : field.type === 'String'
              ? typeof value === 'string'
              : field.type === 'Boolean'
                ? typeof value === 'boolean'
                : Number.isSafeInteger(value);
        if (!valid) {
          throw invalidBackup(`phần "${table}", dòng ${index + 1}, mục "${field.name}".`);
        }
        clean[field.name] = value;
      }
      return clean;
    });
  }
  const linksRecorded = (database.phieuChiQuy as Row[]).some((row) => 'maGhiNhan' in row);
  return linksRecorded ? snapshot : linkOldRewards(snapshot);
}

async function readDatabase(): Promise<Snapshot> {
  const rows = await prisma.$transaction(
    TABLES.map((table) => delegate(prisma, table).findMany() as Prisma.PrismaPromise<Row[]>)
  );
  return Object.fromEntries(
    TABLES.map((table, index) => [
      table,
      rows[index].map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, value]) => [
            key,
            typeof value === 'bigint' ? Number(value) : value,
          ])
        )
      ),
    ])
  );
}

function describe(fileName: string, size: number) {
  const match = FILE_PATTERN.exec(fileName)!;
  const t = match[1];
  return {
    fileName,
    kind: match[2] as BackupKind,
    createdAt: `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(9, 11)}:${t.slice(11, 13)}:${t.slice(13, 15)}.${t.slice(15, 18)}Z`,
    size,
  };
}

export async function listBackups() {
  let names: string[];
  try {
    names = await fs.readdir(env.backupDir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const files = await Promise.all(
    names
      .filter((name) => FILE_PATTERN.test(name))
      .map(async (name) => describe(name, (await fs.stat(path.join(env.backupDir, name))).size))
  );
  return files.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function prune(kind: BackupKind) {
  const old = (await listBackups()).filter((file) => file.kind === kind).slice(KEEP[kind]);
  await Promise.all(old.map((file) => fs.rm(path.join(env.backupDir, file.fileName), { force: true })));
}

/** Bản lưu trên máy chủ giữ cả mật khẩu băm để khôi phục đầy đủ, nên chỉ tiến trình máy chủ đọc được. */
export async function createBackup(kind: BackupKind) {
  const database = await readDatabase();
  await fs.mkdir(env.backupDir, { recursive: true, mode: 0o700 });
  const now = new Date();
  const fileName = `giaphaviet-${now.toISOString().replace(/[-:.]/g, '')}-${kind}.json`;
  const target = path.join(env.backupDir, fileName);
  const content = JSON.stringify({
    exportedAt: now.toISOString(),
    schemaVersion: BACKUP_SCHEMA_VERSION,
    database,
  });
  await fs.writeFile(`${target}.tmp`, content, { mode: 0o600 });
  await fs.rename(`${target}.tmp`, target);
  await prune(kind);
  return describe(fileName, Buffer.byteLength(content));
}

async function readBackupFile(fileName: string): Promise<Record<string, unknown>> {
  if (!FILE_PATTERN.test(fileName)) throw new AppError('Tên bản sao lưu không hợp lệ.', 400);
  let content: string;
  try {
    content = await fs.readFile(path.join(env.backupDir, fileName), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new AppError('Không tìm thấy bản sao lưu.', 404);
    }
    throw err;
  }
  try {
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    throw invalidBackup('nội dung bị hỏng.');
  }
}

/** Bản tải về không kèm mật khẩu băm. */
export async function getBackupForDownload(fileName: string) {
  const file = await readBackupFile(fileName);
  const snapshot = parseSnapshot(file);
  return {
    ...file,
    database: {
      ...snapshot,
      taiKhoan: snapshot.taiKhoan.map((row) => ({ ...row, matKhauHash: '' })),
    },
  };
}

export async function restoreBackup(payload: unknown) {
  const snapshot = parseSnapshot(payload);

  return writeLock(async () => {
    const current = await prisma.taiKhoan.findMany({
      select: { tenDangNhap: true, matKhauHash: true },
    });
    const currentHash = new Map(current.map((row) => [row.tenDangNhap, row.matKhauHash]));
    const lockedAccounts: string[] = [];
    // File tải về không có mật khẩu: tài khoản còn trên hệ thống giữ mật khẩu hiện tại,
    // tài khoản đã bị xóa được tạo lại ở trạng thái khóa cho đến khi quản trị đặt mật khẩu mới.
    const accounts = snapshot.taiKhoan.map((row) => {
      if (row.matKhauHash) return row;
      const hash = currentHash.get(String(row.tenDangNhap));
      if (hash) return { ...row, matKhauHash: hash };
      lockedAccounts.push(String(row.tenDangNhap));
      return { ...row, matKhauHash: '!', trangThai: 'Khóa' };
    });

    const adminKeepsAccess = snapshot.phanQuyen.some(
      (row) => row.maNhomQuyen === 'NQ_ADMIN' && row.maChucNang === 'tai-khoan'
    );
    const hasActiveAdmin = accounts.some(
      (row) => row.maNhomQuyen === 'NQ_ADMIN' && row.trangThai === 'Kích hoạt'
    );
    if (!adminKeepsAccess || !hasActiveAdmin) {
      throw invalidBackup('không còn tài khoản quản trị nào đăng nhập được sau khi khôi phục.');
    }

    const safetyCopy = await createBackup('pre-restore');
    const data: Snapshot = { ...snapshot, taiKhoan: accounts };

    try {
      await prisma.$transaction(
        async (tx) => {
          await tx.$executeRawUnsafe('PRAGMA defer_foreign_keys = ON');
          for (const table of [...TABLES].reverse()) await delegate(tx, table).deleteMany();
          for (const table of TABLES) {
            if (data[table].length > 0) await delegate(tx, table).createMany({ data: data[table] });
          }
          const broken = await tx.$queryRawUnsafe<unknown[]>('PRAGMA foreign_key_check');
          if (broken.length > 0) {
            throw invalidBackup('có hồ sơ liên kết tới dữ liệu không tồn tại.');
          }
        },
        { timeout: 60_000, maxWait: 10_000 }
      );
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (err instanceof Prisma.PrismaClientKnownRequestError || err instanceof Prisma.PrismaClientUnknownRequestError) {
        console.error('[Restore]', err);
        throw invalidBackup('dữ liệu trong file mâu thuẫn nhau. Dữ liệu hiện tại được giữ nguyên.');
      }
      throw err;
    }

    return {
      safetyCopy: safetyCopy.fileName,
      lockedAccounts,
      counts: {
        cayGiaPha: data.cayGiaPha.length,
        thanhVien: data.thanhVien.length,
        suKien: data.suKien.length,
        taiKhoan: data.taiKhoan.length,
      },
    };
  });
}

export async function restoreFromServer(fileName: string) {
  return restoreBackup(await readBackupFile(fileName));
}
