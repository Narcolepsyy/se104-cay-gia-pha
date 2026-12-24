import { prisma } from '../db/prisma.js';
import { AppError, fieldError } from '../utils/errors.js';
import { nextCode } from '../utils/codeGen.js';
import { isCondolenceReason, isRewardReason } from '../utils/fundReasons.js';
import { writeLock } from '../utils/lock.js';
import { formatVnd, MAX_QUOTA_AMOUNT } from '../utils/money.js';
import { CORE_CHILD_RELATION, CORE_SPOUSE_RELATION, relationKind } from '../utils/relations.js';
import { titleText } from '../utils/text.js';
import { listParams } from './params.service.js';

const catalogConfig = {
  loaiQuanHe: { model: 'loaiQuanHe', id: 'maLoaiQuanHe', name: 'tenLoaiQuanHe', prefix: 'LQH' },
  queQuan: { model: 'queQuan', id: 'maQueQuan', name: 'tenQueQuan', prefix: 'QQ' },
  ngheNghiep: { model: 'ngheNghiep', id: 'maNgheNghiep', name: 'tenNgheNghiep', prefix: 'NN' },
  loaiThanhTich: { model: 'loaiThanhTich', id: 'maLoaiThanhTich', name: 'tenLoaiThanhTich', prefix: 'LTT' },
  nguyenNhanMat: { model: 'nguyenNhanMat', id: 'maNguyenNhan', name: 'tenNguyenNhan', prefix: 'NNM' },
  diaDiemMaiTang: { model: 'diaDiemMaiTang', id: 'maDiaDiem', name: 'tenDiaDiem', prefix: 'DD' },
  mocTuoiMungTho: { model: 'mocTuoiMungTho', id: 'maMocTuoi', name: 'danhHieuMungTho', prefix: 'MT' },
  loaiThuChi: { model: 'loaiThuChi', id: 'maLoaiThuChi', name: 'tenLoaiThuChi', prefix: 'LTC' },
} as const;
const MAX_CATALOG_NAME = 100;
export type CatalogKey = keyof typeof catalogConfig;
type Delegate = {
  findMany(args?: Record<string, unknown>): Promise<Record<string, unknown>[]>;
  findUnique(args: Record<string, unknown>): Promise<Record<string, unknown> | null>;
  create(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  update(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  delete(args: Record<string, unknown>): Promise<Record<string, unknown>>;
};

function getCatalog(catalog: string) {
  const config = catalogConfig[catalog as CatalogKey];
  if (!config) throw new AppError('Danh mục không hợp lệ.', 404, { code: 'CATALOG_NOT_FOUND' });
  const delegate = (prisma as unknown as Record<string, Delegate>)[config.model];
  return { config, delegate };
}

function validatedData(catalog: CatalogKey, payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new AppError('Dữ liệu danh mục không hợp lệ.');
  const input = payload as Record<string, unknown>;
  const config = catalogConfig[catalog];
  const name = titleText('Tên', MAX_CATALOG_NAME).safeParse(input[config.name] ?? '');
  if (!name.success) throw fieldError(config.name, name.error.issues[0].message);
  const data: Record<string, unknown> = { [config.name]: name.data };
  if (catalog === 'loaiThanhTich') {
    const amount = input.dinhMucKhenThuong;
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0 || amount > MAX_QUOTA_AMOUNT) {
      throw fieldError(
        'dinhMucKhenThuong',
        `Định mức thưởng phải là số nguyên từ 0 đến ${formatVnd(MAX_QUOTA_AMOUNT)}.`
      );
    }
    data.dinhMucKhenThuong = amount;
  }
  if (catalog === 'mocTuoiMungTho') {
    const age = input.tuoiMungTho;
    if (typeof age !== 'number' || !Number.isSafeInteger(age) || age < 1 || age > 150) {
      throw fieldError('tuoiMungTho', 'Mốc tuổi mừng thọ phải là số nguyên từ 1 đến 150.');
    }
    data.tuoiMungTho = age;
  }
  if (catalog === 'loaiThuChi') {
    if (input.phanLoai !== 'Thu' && input.phanLoai !== 'Chi') throw fieldError('phanLoai', 'Vui lòng chọn Thu hoặc Chi.');
    data.phanLoai = input.phanLoai;
  }
  return data;
}

export async function listSettings() {
  const entries = await Promise.all(Object.entries(catalogConfig).map(async ([key, config]) =>
    [key, await (prisma as unknown as Record<string, Delegate>)[config.model].findMany()] as const
  ));
  return { ...Object.fromEntries(entries), thamSo: await listParams() };
}

const foldName = (value: unknown) =>
  String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

/** Đời, xưng hô và báo cáo đều phụ thuộc loại quan hệ là Con hay Vợ/Chồng, nên bản chất đó phải rõ và không đổi. */
function assertRelationName(id: string, name: string, current?: string) {
  const next = relationKind({ maLoaiQuanHe: id, tenLoaiQuanHe: name });
  if (!next) {
    throw fieldError(
      'tenLoaiQuanHe',
      'Tên loại quan hệ phải cho biết là quan hệ Con hoặc quan hệ Vợ/Chồng (ví dụ "Con nuôi", "Vợ kế").',
      'INVALID_RELATION_NAME'
    );
  }
  if (current !== undefined) {
    const previous = relationKind({ maLoaiQuanHe: id, tenLoaiQuanHe: current });
    if (previous && previous !== next) {
      throw fieldError(
        'tenLoaiQuanHe',
        'Không thể đổi loại quan hệ giữa Con và Vợ/Chồng.',
        'RELATION_KIND_LOCKED',
        409
      );
    }
  }
}

/** Khoản chi có định mức được nhận biết theo tên, nên đổi tên không được làm mất định mức. */
function assertFundReasonName(name: string, current: string) {
  for (const [matches, phrase] of [
    [isRewardReason, 'khen thưởng'],
    [isCondolenceReason, 'phúng viếng'],
  ] as const) {
    const before = matches({ maLoaiThuChi: '', tenLoaiThuChi: current });
    if (before && !matches({ maLoaiThuChi: '', tenLoaiThuChi: name })) {
      throw fieldError(
        'tenLoaiThuChi',
        `Khoản chi này có định mức riêng nên tên phải giữ cụm từ "${phrase}".`,
        'FUND_REASON_LOCKED',
        409
      );
    }
  }
}

export function saveCatalogItem(catalog: string, payload: unknown, id?: string) {
  return writeLock(() => writeCatalogItem(catalog, payload, id));
}

async function writeCatalogItem(catalog: string, payload: unknown, id?: string) {
  const { config, delegate } = getCatalog(catalog);
  const data = validatedData(catalog as CatalogKey, payload);
  const name = String(data[config.name]);
  const all = await delegate.findMany();
  const existing = id ? all.find((row) => row[config.id] === id) : undefined;
  if (id && !existing) throw new AppError('Không tìm thấy mục danh mục.', 404);

  if (all.some((row) => row !== existing && foldName(row[config.name]) === foldName(name))) {
    throw fieldError(config.name, `"${name}" đã có trong danh mục.`, 'CATALOG_DUPLICATE', 409);
  }
  if (
    catalog === 'mocTuoiMungTho' &&
    all.some((row) => row !== existing && row.tuoiMungTho === data.tuoiMungTho)
  ) {
    throw fieldError(
      'tuoiMungTho',
      `Mốc ${data.tuoiMungTho} tuổi đã có trong danh mục.`,
      'CATALOG_DUPLICATE',
      409
    );
  }

  const code = id ?? nextCode(config.prefix, all.map((row) => String(row[config.id])));
  if (catalog === 'loaiQuanHe') {
    assertRelationName(code, name, existing ? String(existing[config.name]) : undefined);
  }
  if (catalog === 'loaiThuChi' && existing) {
    assertFundReasonName(name, String(existing[config.name]));
  }
  if (catalog === 'loaiThuChi' && existing && existing.phanLoai !== data.phanLoai) {
    const [receipts, disbursements] = await Promise.all([
      prisma.phieuThuQuy.count({ where: { maLoaiThuChi: code } }),
      prisma.phieuChiQuy.count({ where: { maLoaiThuChi: code } }),
    ]);
    if (receipts + disbursements > 0) {
      throw fieldError(
        'phanLoai',
        'Loại thu chi đã có phiếu, không thể đổi giữa Thu và Chi.',
        'CATALOG_IN_USE',
        409
      );
    }
  }

  if (existing) return delegate.update({ where: { [config.id]: code }, data });
  return delegate.create({ data: { [config.id]: code, ...data } });
}

export async function deleteCatalogItem(catalog: string, id: string) {
  const { config, delegate } = getCatalog(catalog);
  if (!await delegate.findUnique({ where: { [config.id]: id } })) throw new AppError('Không tìm thấy mục danh mục.', 404);
  if (catalog === 'loaiQuanHe' && (id === CORE_CHILD_RELATION || id === CORE_SPOUSE_RELATION)) {
    throw new AppError('Đây là loại quan hệ gốc của hệ thống, không thể xóa.', 409, {
      code: 'CATALOG_CORE_ITEM',
    });
  }
  try {
    return await delegate.delete({ where: { [config.id]: id } });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2003') {
      throw new AppError('Không thể xóa mục này vì đang được dùng trong hồ sơ hoặc phiếu.', 409, { code: 'CATALOG_IN_USE' });
    }
    throw error;
  }
}
