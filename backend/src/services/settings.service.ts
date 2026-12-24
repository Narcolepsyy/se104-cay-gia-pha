import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/errors.js';
import { nextCode } from '../utils/codeGen.js';
import { formatVnd, MAX_QUOTA_AMOUNT } from '../utils/money.js';
import { CORE_CHILD_RELATION, CORE_SPOUSE_RELATION, relationKind } from '../utils/relations.js';
import { DEFAULT_MAX_TREES, MAX_TREES_PARAM } from './tree.service.js';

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
  const name = String(input[config.name] ?? '').trim();
  if (!name) throw new AppError('Tên danh mục không được để trống.');
  if (name.length > 200) throw new AppError('Tên danh mục tối đa 200 ký tự.');
  const data: Record<string, unknown> = { [config.name]: name };
  if (catalog === 'loaiThanhTich') {
    const amount = Number(input.dinhMucKhenThuong);
    if (!Number.isSafeInteger(amount) || amount < 0) throw new AppError('Định mức khen thưởng phải là số nguyên không âm.');
    if (amount > MAX_QUOTA_AMOUNT) throw new AppError(`Định mức khen thưởng tối đa ${formatVnd(MAX_QUOTA_AMOUNT)}.`);
    data.dinhMucKhenThuong = amount;
  }
  if (catalog === 'mocTuoiMungTho') {
    const age = Number(input.tuoiMungTho);
    if (!Number.isSafeInteger(age) || age < 1 || age > 150) throw new AppError('Mốc tuổi mừng thọ phải từ 1 đến 150.');
    data.tuoiMungTho = age;
  }
  if (catalog === 'loaiThuChi') {
    if (input.phanLoai !== 'Thu' && input.phanLoai !== 'Chi') throw new AppError('Phân loại phải là Thu hoặc Chi.');
    data.phanLoai = input.phanLoai;
  }
  return data;
}

export async function listSettings() {
  const entries = await Promise.all(Object.entries(catalogConfig).map(async ([key, config]) =>
    [key, await (prisma as unknown as Record<string, Delegate>)[config.model].findMany()] as const
  ));
  return { ...Object.fromEntries(entries), thamSo: await prisma.thamSo.findMany() };
}

const foldName = (value: unknown) =>
  String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

/** Đời, xưng hô và báo cáo đều phụ thuộc loại quan hệ là Con hay Vợ/Chồng, nên bản chất đó phải rõ và không đổi. */
function assertRelationName(id: string, name: string, current?: string) {
  const next = relationKind({ maLoaiQuanHe: id, tenLoaiQuanHe: name });
  if (!next) {
    throw new AppError(
      'Tên loại quan hệ phải cho biết là quan hệ Con hoặc quan hệ Vợ/Chồng (ví dụ "Con nuôi", "Vợ kế").',
      400,
      { code: 'INVALID_RELATION_NAME' }
    );
  }
  if (current !== undefined) {
    const previous = relationKind({ maLoaiQuanHe: id, tenLoaiQuanHe: current });
    if (previous && previous !== next) {
      throw new AppError('Không thể đổi loại quan hệ giữa Con và Vợ/Chồng.', 409, {
        code: 'RELATION_KIND_LOCKED',
      });
    }
  }
}

export async function saveCatalogItem(catalog: string, payload: unknown, id?: string) {
  const { config, delegate } = getCatalog(catalog);
  const data = validatedData(catalog as CatalogKey, payload);
  const name = String(data[config.name]);
  const all = await delegate.findMany();
  const existing = id ? all.find((row) => row[config.id] === id) : undefined;
  if (id && !existing) throw new AppError('Không tìm thấy mục danh mục.', 404);

  if (all.some((row) => row !== existing && foldName(row[config.name]) === foldName(name))) {
    throw new AppError(`"${name}" đã có trong danh mục.`, 409, { code: 'CATALOG_DUPLICATE' });
  }
  if (
    catalog === 'mocTuoiMungTho' &&
    all.some((row) => row !== existing && row.tuoiMungTho === data.tuoiMungTho)
  ) {
    throw new AppError(`Mốc ${data.tuoiMungTho} tuổi đã có trong danh mục.`, 409, {
      code: 'CATALOG_DUPLICATE',
    });
  }

  const code = id ?? nextCode(config.prefix, all.map((row) => String(row[config.id])));
  if (catalog === 'loaiQuanHe') {
    assertRelationName(code, name, existing ? String(existing[config.name]) : undefined);
  }
  if (catalog === 'loaiThuChi' && existing && existing.phanLoai !== data.phanLoai) {
    const [receipts, disbursements] = await Promise.all([
      prisma.phieuThuQuy.count({ where: { maLoaiThuChi: code } }),
      prisma.phieuChiQuy.count({ where: { maLoaiThuChi: code } }),
    ]);
    if (receipts + disbursements > 0) {
      throw new AppError('Loại thu chi đã có phiếu, không thể đổi giữa Thu và Chi.', 409, {
        code: 'CATALOG_IN_USE',
      });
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
      throw new AppError('Không thể xóa danh mục đang được sử dụng bởi dữ liệu khác.', 409, { code: 'CATALOG_IN_USE' });
    }
    throw error;
  }
}

export async function updateParams(payload: unknown) {
  if (!payload || typeof payload !== 'object') throw new AppError('Tham số không hợp lệ.');
  const data = payload as Record<string, unknown>;
  const required = ['SoNgayNhacGioTruoc', 'DinhMucPhungVieng'];
  const known = [...required, MAX_TREES_PARAM];
  if (required.some((key) => !(key in data)) || Object.keys(data).some((key) => !known.includes(key))) {
    throw new AppError('Cần cung cấp đầy đủ số ngày nhắc giỗ và định mức phúng viếng.');
  }
  const days = Number(data.SoNgayNhacGioTruoc);
  const amount = Number(data.DinhMucPhungVieng);
  if (!Number.isSafeInteger(days) || days < 0 || days > 365) {
    throw new AppError('Số ngày nhắc giỗ phải là số nguyên từ 0 đến 365.');
  }
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > MAX_QUOTA_AMOUNT) {
    throw new AppError(`Định mức phúng viếng phải là số nguyên từ 0 đến ${formatVnd(MAX_QUOTA_AMOUNT)}.`);
  }
  const values: Record<string, number> = { SoNgayNhacGioTruoc: days, DinhMucPhungVieng: amount };
  if (MAX_TREES_PARAM in data) {
    const maxTrees = Number(data[MAX_TREES_PARAM]);
    if (!Number.isSafeInteger(maxTrees) || maxTrees < 1 || maxTrees > 1000) {
      throw new AppError('Số cây gia phả tối đa mỗi tài khoản phải từ 1 đến 1000.');
    }
    values[MAX_TREES_PARAM] = maxTrees;
  }
  return prisma.$transaction(
    Object.entries(values).map(([tenThamSo, giaTri]) =>
      prisma.thamSo.upsert({
        where: { tenThamSo },
        create: {
          tenThamSo,
          giaTri,
          moTa:
            tenThamSo === MAX_TREES_PARAM
              ? `Số cây gia phả tối đa mỗi tài khoản được tạo (mặc định ${DEFAULT_MAX_TREES})`
              : '',
        },
        update: { giaTri },
      })
    )
  );
}
