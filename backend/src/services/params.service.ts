import type { Prisma, ThamSo } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { getVietnamTodayIso } from '../utils/codeGen.js';
import { AppError } from '../utils/errors.js';
import { writeLock } from '../utils/lock.js';
import { formatVnd, MAX_QUOTA_AMOUNT } from '../utils/money.js';

/** Khi CSDL chưa có dòng tham số (bản sao lưu cũ) thì dùng giá trị mặc định ở đây. */
const PARAMS = {
  SoNgayNhacGioTruoc: { nhan: 'Số ngày nhắc trước sự kiện', donVi: 'ngày', toiThieu: 1, toiDa: 90, macDinh: 7 },
  DinhMucPhungVieng: { nhan: 'Định mức chi phúng viếng', donVi: 'đ', toiThieu: 0, toiDa: MAX_QUOTA_AMOUNT, macDinh: 2_000_000 },
  SoCayGiaPhaToiDa: { nhan: 'Số cây gia phả tối đa mỗi tài khoản', donVi: 'cây', toiThieu: 1, toiDa: 1000, macDinh: 20 },
  TuoiLamChaMeToiThieu: { nhan: 'Tuổi tối thiểu làm cha, mẹ', donVi: 'tuổi', toiThieu: 10, toiDa: 40, macDinh: 16 },
  TuoiKetHonToiThieu: { nhan: 'Tuổi tối thiểu kết hôn', donVi: 'tuổi', toiThieu: 10, toiDa: 40, macDinh: 16 },
} as const;

export type ParamKey = keyof typeof PARAMS;
type Db = Prisma.TransactionClient;

const PARAM_KEYS = Object.keys(PARAMS) as ParamKey[];
const DEFAULT_EFFECTIVE_DATE = '2025-01-01';

export async function getParam(db: Db, key: ParamKey): Promise<number> {
  const row = await db.thamSo.findUnique({ where: { tenThamSo: key } });
  return row?.giaTri ?? PARAMS[key].macDinh;
}

/** Mỗi tham số kèm nhãn, đơn vị và giới hạn để giao diện dùng chung với máy chủ. */
export async function listParams() {
  const rows = new Map((await prisma.thamSo.findMany()).map((row) => [row.tenThamSo, row]));
  return PARAM_KEYS.map((key) => {
    const { nhan, donVi, toiThieu, toiDa, macDinh } = PARAMS[key];
    const row: ThamSo = rows.get(key) ?? {
      tenThamSo: key,
      giaTri: macDinh,
      moTa: '',
      ngayApDung: DEFAULT_EFFECTIVE_DATE,
      giaTriCu: null,
      nguoiCapNhat: null,
    };
    return { ...row, nhan, donVi, toiThieu, toiDa };
  });
}

function describeRange(key: ParamKey): string {
  const { donVi, toiThieu, toiDa } = PARAMS[key];
  if (donVi === 'đ') return `từ ${formatVnd(toiThieu)} đến ${formatVnd(toiDa)}`;
  return `từ ${toiThieu} đến ${toiDa} ${donVi}`;
}

/** Chỉ các tham số thật sự đổi giá trị mới đổi ngày áp dụng. Phiếu và hồ sơ cũ không bị tính lại. */
export async function updateParams(payload: unknown, nguoiCapNhat: string) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Dữ liệu tham số không hợp lệ.');
  }
  const entries = Object.entries(payload as Record<string, unknown>);
  if (entries.length === 0) throw new AppError('Vui lòng nhập giá trị mới cho ít nhất một tham số.');

  const fieldErrors: Record<string, string[]> = {};
  const values = new Map<ParamKey, number>();
  for (const [name, value] of entries) {
    if (!(name in PARAMS)) throw new AppError('Có tham số không tồn tại trong hệ thống.');
    const key = name as ParamKey;
    const { nhan, toiThieu, toiDa } = PARAMS[key];
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < toiThieu || value > toiDa) {
      fieldErrors[key] = [`${nhan} phải là số nguyên ${describeRange(key)}.`];
    } else {
      values.set(key, value);
    }
  }
  const [firstError] = Object.values(fieldErrors).flat();
  if (firstError) throw new AppError(firstError, 400, { code: 'INVALID_PARAM', fieldErrors });

  await writeLock(async () => {
    const current = new Map((await listParams()).map((row) => [row.tenThamSo, row]));
    const ngayApDung = getVietnamTodayIso();
    await prisma.$transaction(
      [...values]
        .filter(([key, giaTri]) => current.get(key)!.giaTri !== giaTri)
        .map(([tenThamSo, giaTri]) => {
          const change = { giaTri, ngayApDung, giaTriCu: current.get(tenThamSo)!.giaTri, nguoiCapNhat };
          return prisma.thamSo.upsert({
            where: { tenThamSo },
            create: { tenThamSo, moTa: PARAMS[tenThamSo].nhan, ...change },
            update: change,
          });
        })
    );
  });
  return listParams();
}
