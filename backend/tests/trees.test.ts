import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test, { after, before } from 'node:test';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { deleteTreeCascade } from '../src/services/tree.service.js';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;
const createdTrees: string[] = []; // để dọn dẹp dù test thất bại giữa chừng

interface ApiBody<T = any> { ok: boolean; message: string; data?: T }

async function api<T = any>(path: string, init?: RequestInit) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  return { status: res.status, body: (await res.json()) as ApiBody<T> };
}

const validTree = { tenCayGiaPha: 'Cây thử nghiệm', loaiCay: 'Chi nhánh', moTaLoiBat: 'Dùng cho test tự động' };

before(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      resolve();
    });
  });
});

after(async () => {
  for (const id of createdTrees) {
    if (await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: id } })) await deleteTreeCascade(id);
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
});

test('GET /api/trees liệt kê cây kèm số thành viên, tổng khớp với DB', async () => {
  const { status, body } = await api<Array<{ maCayGiaPha: string; soThanhVien: number }>>('/api/trees');
  assert.equal(status, 200);
  assert.ok(body.data!.length >= 2);
  assert.equal(body.data!.reduce((s, t) => s + t.soThanhVien, 0), await prisma.thanhVien.count());
});

test('Cách ly dữ liệu: số liệu từng cây cộng lại bằng toàn DB (không lẫn cây)', async () => {
  const trees = (await api<Array<{ maCayGiaPha: string }>>('/api/trees')).body.data!;
  let tv = 0, sk = 0, thu = 0;
  for (const t of trees) {
    const s = (await api(`/api/trees/${t.maCayGiaPha}/summary`)).body.data;
    tv += s.soThanhVien; sk += s.soSuKien; thu += s.soPhieuThu;
  }
  assert.equal(tv, await prisma.thanhVien.count());
  assert.equal(sk, await prisma.suKien.count());
  assert.equal(thu, await prisma.phieuThuQuy.count());
});

test('Cây không tồn tại -> 404; dữ liệu sai -> 400', async () => {
  assert.equal((await api('/api/trees/CGP99')).status, 404);
  assert.equal((await api('/api/trees', { method: 'POST', body: JSON.stringify({ ...validTree, tenCayGiaPha: '   ' }) })).status, 400);
  assert.equal((await api('/api/trees', { method: 'POST', body: JSON.stringify({ ...validTree, loaiCay: 'Không có' }) })).status, 400);
});

test('Vòng đời cây: tạo -> xem -> sửa -> tổng quan -> xuất -> xóa', async () => {
  const created = await api('/api/trees', { method: 'POST', body: JSON.stringify(validTree) });
  assert.equal(created.status, 201);
  const id: string = created.body.data.maCayGiaPha;
  createdTrees.push(id);
  assert.match(id, /^CGP\d{2,}$/);

  assert.equal((await api(`/api/trees/${id}`)).body.data.tenCayGiaPha, 'Cây thử nghiệm');

  const upd = await api(`/api/trees/${id}`, { method: 'PUT', body: JSON.stringify({ ...validTree, tenCayGiaPha: 'Đã đổi tên' }) });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.data.tenCayGiaPha, 'Đã đổi tên');

  const sum = (await api(`/api/trees/${id}/summary`)).body.data;
  assert.equal(sum.soThanhVien, 0);
  assert.equal(sum.tonQuy, 0);

  const exp = (await api(`/api/trees/${id}/export`)).body.data;
  assert.equal(exp.schemaVersion, 'giaphaviet-tree-v1');
  assert.equal(exp.cayGiaPha.maCayGiaPha, id);
  assert.equal('taiKhoan' in exp, false); // không được lộ tài khoản/mật khẩu băm

  assert.equal((await api(`/api/trees/${id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await api(`/api/trees/${id}`)).status, 404);
});

test('Xóa cây còn dữ liệu: 409 nếu thiếu ?force=true, xóa sạch nếu có force', async () => {
  const id: string = (await api('/api/trees', { method: 'POST', body: JSON.stringify(validTree) })).body.data.maCayGiaPha;
  createdTrees.push(id);
  const base = { maCayGiaPha: id, ngayPhatSinh: '2000-01-01', gioiTinh: 'Nam', ngayGioSinh: '2000-01-01T06:00', maQueQuan: 'QQ01', maNgheNghiep: 'NN01' };
  await prisma.thanhVien.create({ data: { ...base, maThanhVien: `${id}-A`, hoTen: 'Test A' } });
  await prisma.thanhVien.create({ data: { ...base, maThanhVien: `${id}-B`, hoTen: 'Test B', maCha: `${id}-A` } });
  await prisma.suKien.create({
    data: { maSuKien: `${id}-SK`, maCayGiaPha: id, maNhanVatChinh: `${id}-A`, maNguoiChuTri: `${id}-B`,
            tenSuKien: 'Giỗ thử', loaiSuKien: 'Giỗ', ngayDienRa: '2026-12-01' },
  });

  assert.equal((await api(`/api/trees/${id}`, { method: 'DELETE' })).status, 409);
  assert.equal(await prisma.thanhVien.count({ where: { maCayGiaPha: id } }), 2);

  assert.equal((await api(`/api/trees/${id}?force=true`, { method: 'DELETE' })).status, 200);
  assert.equal(await prisma.thanhVien.count({ where: { maCayGiaPha: id } }), 0);
  assert.equal(await prisma.suKien.count({ where: { maCayGiaPha: id } }), 0);
});