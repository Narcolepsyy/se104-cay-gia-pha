import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/errors.js';
import { nextCode } from '../utils/codeGen.js';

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
  const data: Record<string, unknown> = { [config.name]: name };
  if (catalog === 'loaiThanhTich') {
    const amount = Number(input.dinhMucKhenThuong);
    if (!Number.isSafeInteger(amount) || amount < 0) throw new AppError('Định mức khen thưởng phải là số nguyên không âm.');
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

export async function saveCatalogItem(catalog: string, payload: unknown, id?: string) {
  const { config, delegate } = getCatalog(catalog);
  const data = validatedData(catalog as CatalogKey, payload);
  if (id) {
    if (!await delegate.findUnique({ where: { [config.id]: id } })) throw new AppError('Không tìm thấy mục danh mục.', 404);
    return delegate.update({ where: { [config.id]: id }, data });
  }
  const all = await delegate.findMany({ select: { [config.id]: true } });
  const code = nextCode(config.prefix, all.map(row => String(row[config.id])));
  return delegate.create({ data: { [config.id]: code, ...data } });
}

export async function deleteCatalogItem(catalog: string, id: string) {
  const { config, delegate } = getCatalog(catalog);
  if (!await delegate.findUnique({ where: { [config.id]: id } })) throw new AppError('Không tìm thấy mục danh mục.', 404);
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
  const allowed = ['SoNgayNhacGioTruoc', 'DinhMucPhungVieng'] as const;
  if (Object.keys(data).length !== allowed.length || allowed.some(key => !(key in data))) throw new AppError('Cần cung cấp đầy đủ hai tham số hệ thống.');
  const days = Number(data.SoNgayNhacGioTruoc);
  const amount = Number(data.DinhMucPhungVieng);
  if (!Number.isSafeInteger(days) || days < 0 || days > 365 || !Number.isSafeInteger(amount) || amount < 0) throw new AppError('Giá trị tham số không hợp lệ.');
  return prisma.$transaction([
    prisma.thamSo.upsert({ where: { tenThamSo: allowed[0] }, create: { tenThamSo: allowed[0], giaTri: days }, update: { giaTri: days } }),
    prisma.thamSo.upsert({ where: { tenThamSo: allowed[1] }, create: { tenThamSo: allowed[1], giaTri: amount }, update: { giaTri: amount } }),
  ]);
}
