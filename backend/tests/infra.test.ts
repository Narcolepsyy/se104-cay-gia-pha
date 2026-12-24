import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { createIsolatedTestServer, type TestServerContext } from './helpers/testDb.js';

let ctx: TestServerContext;
let baseUrl = '';

before(async () => {
  ctx = await createIsolatedTestServer('infra');
  baseUrl = ctx.baseUrl;
});

after(() => ctx.close());

test('database has all 23 tables seeded with expected counts', async () => {
  const { prisma } = ctx;
  const counts = await Promise.all([
    prisma.cayGiaPha.count(),
    prisma.thanhVien.count(),
    prisma.loaiQuanHe.count(),
    prisma.queQuan.count(),
    prisma.ngheNghiep.count(),
    prisma.ghiNhanThanhTich.count(),
    prisma.loaiThanhTich.count(),
    prisma.ketThuc.count(),
    prisma.nguyenNhanMat.count(),
    prisma.diaDiemMaiTang.count(),
    prisma.baoCaoTangGiam.count(),
    prisma.baoCaoThanhTich.count(),
    prisma.suKien.count(),
    prisma.mocTuoiMungTho.count(),
    prisma.phieuThuQuy.count(),
    prisma.phieuChiQuy.count(),
    prisma.loaiThuChi.count(),
    prisma.taiKhoan.count(),
    prisma.nhomNguoiDung.count(),
    prisma.chucNang.count(),
    prisma.phanQuyen.count(),
    prisma.thamSo.count(),
    prisma.quyTacXungHo.count(),
  ]);

  assert.equal(counts.length, 23);
  for (const c of counts) {
    assert.ok(c > 0, 'Every seeded table should have at least 1 row');
  }
  assert.equal(counts[0], 2); // CAYGIAPHA
  assert.equal(counts[1], 23); // THANHVIEN
  assert.equal(counts[17], 5); // TAIKHOAN
});

test('GET /api/health returns ActionResult ok=true with DB counts', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    ok: boolean;
    message: string;
    data: { status: string; database: { connected: boolean; tables: number } };
  };
  assert.equal(body.ok, true);
  assert.equal(body.data.status, 'ok');
  assert.equal(body.data.database.connected, true);
  assert.equal(body.data.database.tables, 23);
});

test('GET /api/openapi.json returns OpenAPI 3.0 spec', async () => {
  const res = await fetch(`${baseUrl}/api/openapi.json`);
  assert.equal(res.status, 200);
  const spec = (await res.json()) as { openapi: string };
  assert.equal(spec.openapi, '3.0.3');
});

test('Unknown route returns 404 with ActionResult ok=false', async () => {
  const res = await fetch(`${baseUrl}/api/does-not-exist`);
  assert.equal(res.status, 404);
  const body = (await res.json()) as { ok: boolean; message: string };
  assert.equal(body.ok, false);
  assert.ok(body.message.length > 0);
});
