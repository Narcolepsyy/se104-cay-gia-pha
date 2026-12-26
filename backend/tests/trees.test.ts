import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;
let adminToken = '';
let memberToken = '';

interface ApiBody<T = any> { ok: boolean; message: string; data?: T }

async function api<T = any>(path: string, init?: RequestInit, token: string | null = adminToken) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${ctx.baseUrl}${path}`, {
    ...init,
    headers,
  });
  return { status: res.status, body: (await res.json()) as ApiBody<T> };
}

const validTree = { tenCayGiaPha: 'Cây thử nghiệm', loaiCay: 'Chi nhánh', moTaLoiBat: 'Dùng cho test tự động' };

before(async () => {
  ctx = await createIsolatedTestServer('trees');
  adminToken = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  memberToken = (await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456')).token;
  assert.ok(adminToken, 'Expected admin token');
  assert.ok(memberToken, 'Expected member token');
});

after(async () => {
  await ctx.close();
});

test('Chưa đăng nhập trả 401; NQ_MEMBER tự tạo được cây, không xóa được cây người khác', async () => {
  assert.equal((await api('/api/trees', undefined, null)).status, 401);
  const own = await api('/api/trees', { method: 'POST', body: JSON.stringify(validTree) }, memberToken);
  assert.equal(own.status, 201);
  assert.equal((await api(`/api/trees/${own.body.data.maCayGiaPha}`, { method: 'DELETE' }, memberToken)).status, 200);
  assert.equal((await api('/api/trees/CGP01', { method: 'DELETE' }, memberToken)).status, 403);
});

test('GET /api/trees liệt kê cây kèm số thành viên, tổng khớp với DB', async () => {
  const { status, body } = await api<Array<{ maCayGiaPha: string; soThanhVien: number }>>('/api/trees');
  assert.equal(status, 200);
  assert.ok(body.data!.length >= 2);
  assert.equal(body.data!.reduce((s, t) => s + t.soThanhVien, 0), await ctx.prisma.thanhVien.count());
});

test('Cách ly dữ liệu: số liệu từng cây cộng lại bằng toàn DB (không lẫn cây)', async () => {
  const trees = (await api<Array<{ maCayGiaPha: string }>>('/api/trees')).body.data!;
  let tv = 0, sk = 0, thu = 0;
  for (const t of trees) {
    const s = (await api(`/api/trees/${t.maCayGiaPha}/summary`)).body.data;
    tv += s.soThanhVien; sk += s.soSuKien; thu += s.soPhieuThu;
  }
  assert.equal(tv, await ctx.prisma.thanhVien.count());
  assert.equal(sk, await ctx.prisma.suKien.count());
  assert.equal(thu, await ctx.prisma.phieuThuQuy.count());
});

test('Cây không tồn tại -> 404; dữ liệu sai -> 400', async () => {
  assert.equal((await api('/api/trees/CGP99')).status, 404);
  assert.equal((await api('/api/trees', { method: 'POST', body: JSON.stringify({ ...validTree, tenCayGiaPha: '   ' }) })).status, 400);
  assert.equal((await api('/api/trees', { method: 'POST', body: JSON.stringify({ ...validTree, loaiCay: 'Không có' }) })).status, 400);
});

test('Vòng đời cây: tạo -> xem -> sửa -> tổng quan -> xuất -> xóa', async () => {
  const created = await api('/api/trees', { method: 'POST', body: JSON.stringify(validTree) });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.nguoiTao, 'admin');
  const id: string = created.body.data.maCayGiaPha;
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

test('Xóa cây còn dữ liệu bị chặn kèm số liệu; dọn hết thì xóa được', async () => {
  const id: string = (await api('/api/trees', { method: 'POST', body: JSON.stringify(validTree) })).body.data.maCayGiaPha;
  const base = { maCayGiaPha: id, ngayPhatSinh: '2000-01-01', gioiTinh: 'Nam', ngayGioSinh: '2000-01-01T06:00', maQueQuan: 'QQ01', maNgheNghiep: 'NN01' };
  await ctx.prisma.thanhVien.create({ data: { ...base, maThanhVien: `${id}-A`, hoTen: 'Test A' } });
  await ctx.prisma.thanhVien.create({ data: { ...base, maThanhVien: `${id}-B`, hoTen: 'Test B', maCha: `${id}-A` } });
  await ctx.prisma.suKien.create({
    data: { maSuKien: `${id}-SK`, maCayGiaPha: id, maNhanVatChinh: `${id}-A`, maNguoiChuTri: `${id}-B`,
            tenSuKien: 'Giỗ thử', loaiSuKien: 'Giỗ', ngayDienRa: '2026-12-01' },
  });

  for (const url of [`/api/trees/${id}`, `/api/trees/${id}?force=true`]) {
    const blocked = await api(url, { method: 'DELETE' });
    assert.equal(blocked.status, 409);
    assert.match(blocked.body.message, /2 thành viên, 1 sự kiện, 0 phiếu/);
  }
  assert.equal(await ctx.prisma.thanhVien.count({ where: { maCayGiaPha: id } }), 2);

  await ctx.prisma.suKien.deleteMany({ where: { maCayGiaPha: id } });
  await ctx.prisma.thanhVien.delete({ where: { maThanhVien: `${id}-B` } });
  await ctx.prisma.thanhVien.delete({ where: { maThanhVien: `${id}-A` } });
  assert.equal((await api(`/api/trees/${id}`, { method: 'DELETE' })).status, 200);
});