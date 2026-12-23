import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

// Các số liệu dưới đây dựa trên dữ liệu seed hiện tại (CGP01: 18 thành viên, CGP02: 5).
// Nếu sửa prisma/seed.ts thì cập nhật lại cho khớp.

let ctx: TestServerContext;
let adminToken = '';

before(async () => {
  ctx = await createIsolatedTestServer('member-search');
  adminToken = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  assert.ok(adminToken, 'Expected admin token');
});

after(async () => {
  await ctx.close();
});

interface Item {
  stt: number;
  maThanhVien: string;
  hoTen: string;
  gioiTinh: string;
  ngaySinh: string;
  doi: number;
  tenCha: string | null;
  tenMe: string | null;
  maQueQuan: string;
  maNgheNghiep: string;
  trangThai: string;
}
interface Body {
  ok: boolean;
  message: string;
  data?: {
    items: Item[];
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
    totalInTree: number;
  };
}

async function get(path: string, token: string | null = adminToken): Promise<{ status: number; body: Body }> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${ctx.baseUrl}/api${path}`, { headers });
  return { status: res.status, body: (await res.json()) as Body };
}

test('không có token trả 401', async () => {
  const res = await get('/trees/CGP01/members', null);
  assert.equal(res.status, 401);
  assert.equal(res.body.ok, false);
});

const ids = (items: Item[]) => items.map((i) => i.maThanhVien);

test('không có bộ lọc: trả đủ thành viên, sắp xếp Đời tăng dần → Ngày sinh (QĐ3)', async () => {
  const { status, body } = await get('/trees/CGP01/members?pageSize=100');
  assert.equal(status, 200);
  assert.equal(body.ok, true);
  const data = body.data!;
  assert.equal(data.pagination.total, 18);
  assert.equal(data.totalInTree, 18);
  assert.equal(data.items[0].maThanhVien, 'TV001');
  assert.equal(data.items[17].maThanhVien, 'TV018');
  for (let i = 1; i < data.items.length; i++) {
    const a = data.items[i - 1];
    const b = data.items[i];
    assert.ok(a.doi < b.doi || (a.doi === b.doi && a.ngaySinh <= b.ngaySinh), `sai thứ tự tại ${b.maThanhVien}`);
  }
  assert.deepEqual(
    data.items.map((i) => i.stt),
    Array.from({ length: 18 }, (_, i) => i + 1)
  );
});

test('trả đủ cột BM3: họ tên, ngày sinh, đời, tên cha, tên mẹ', async () => {
  const { body } = await get('/trees/CGP01/members?q=tv003');
  const [m] = body.data!.items;
  assert.equal(m.maThanhVien, 'TV003');
  assert.equal(m.hoTen, 'Nguyễn Văn Trưởng');
  assert.equal(m.ngaySinh.slice(0, 10), '1946-03-15');
  assert.equal(m.doi, 2);
  assert.equal(m.tenCha, 'Nguyễn Văn Tổ');
  assert.equal(m.tenMe, 'Phạm Thị Cúc');

  const spouse = (await get('/trees/CGP01/members?q=tv004')).body.data!.items[0];
  assert.equal(spouse.tenCha, null);
  assert.equal(spouse.tenMe, null);
});

test('từ khóa họ tên tìm gần đúng, không phân biệt dấu và hoa thường', async () => {
  const a = await get('/trees/CGP01/members?q=nguyen&pageSize=100');
  assert.equal(a.body.data!.pagination.total, 11);
  const b = await get('/trees/CGP01/members?q=NGUYỄN&pageSize=100');
  assert.equal(b.body.data!.pagination.total, 11);
  const c = await get('/trees/CGP01/members?q=bao');
  assert.deepEqual(ids(c.body.data!.items).sort(), ['TV012', 'TV018']);
});

test('lọc chính xác theo đời, giới tính, trạng thái, quê quán', async () => {
  assert.equal((await get('/trees/CGP01/members?doi=2')).body.data!.pagination.total, 6);
  assert.equal((await get('/trees/CGP01/members?gioiTinh=Nữ')).body.data!.pagination.total, 9);
  assert.equal((await get('/trees/CGP01/members?trangThai=Đã mất')).body.data!.pagination.total, 3);
  const qq = await get('/trees/CGP01/members?maQueQuan=QQ04');
  assert.deepEqual(ids(qq.body.data!.items), ['TV016']);
});

test('lọc theo nghề nghiệp', async () => {
  const all = await get('/trees/CGP01/members?pageSize=100');
  const code = all.body.data!.items[0].maNgheNghiep;
  const expected = all.body.data!.items.filter((i) => i.maNgheNghiep === code).length;
  const res = await get(`/trees/CGP01/members?maNgheNghiep=${code}&pageSize=100`);
  assert.equal(res.body.data!.pagination.total, expected);
  assert.ok(res.body.data!.items.every((i) => i.maNgheNghiep === code));
});

test('lọc theo khoảng năm sinh (bao gồm hai đầu)', async () => {
  const mid = await get('/trees/CGP01/members?namSinhTu=1975&namSinhDen=1985');
  assert.equal(mid.body.data!.pagination.total, 6);
  assert.ok(mid.body.data!.items.every((i) => i.ngaySinh >= '1975' && i.ngaySinh < '1986'));
  const onlyFrom = await get('/trees/CGP01/members?namSinhTu=2000');
  assert.deepEqual(ids(onlyFrom.body.data!.items), ['TV015', 'TV016', 'TV017', 'TV018']);
  const onlyTo = await get('/trees/CGP01/members?namSinhDen=1923');
  assert.deepEqual(ids(onlyTo.body.data!.items), ['TV001', 'TV002']);
});

test('kết hợp nhiều bộ lọc', async () => {
  const res = await get('/trees/CGP01/members?doi=3&gioiTinh=Nam&trangThai=Còn sống');
  assert.deepEqual(ids(res.body.data!.items), ['TV009', 'TV012', 'TV014']);
});

test('phân trang', async () => {
  const p4 = await get('/trees/CGP01/members?pageSize=5&page=4');
  const data = p4.body.data!;
  assert.equal(data.items.length, 3);
  assert.equal(data.items[0].stt, 16);
  assert.deepEqual(data.pagination, { page: 4, pageSize: 5, total: 18, totalPages: 4 });
  const beyond = await get('/trees/CGP01/members?pageSize=5&page=9');
  assert.equal(beyond.body.data!.items.length, 0);
});

test('sắp xếp theo ngày sinh giảm dần và theo họ tên', async () => {
  const desc = await get('/trees/CGP01/members?sortBy=ngaySinh&sortDir=desc&pageSize=3');
  assert.deepEqual(ids(desc.body.data!.items), ['TV018', 'TV017', 'TV016']);
  const byName = await get('/trees/CGP01/members?sortBy=hoTen&pageSize=100');
  const names = byName.body.data!.items.map((i) => i.hoTen);
  assert.deepEqual(names, [...names].sort(new Intl.Collator('vi').compare));
});

test('không có kết quả: ok=true, danh sách rỗng, thông báo không tìm thấy', async () => {
  const res = await get('/trees/CGP01/members?q=khongtontai');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.data!.items.length, 0);
  assert.equal(res.body.data!.pagination.total, 0);
  assert.match(res.body.message, /Không tìm thấy/);
});

test('mỗi cây gia phả tách biệt', async () => {
  const res = await get('/trees/CGP02/members?pageSize=100');
  assert.equal(res.body.data!.pagination.total, 5);
  assert.ok(ids(res.body.data!.items).every((id) => ['TV019', 'TV020', 'TV021', 'TV022', 'TV023'].includes(id)));
});

test('cây không tồn tại trả 404', async () => {
  const res = await get('/trees/KHONGCO/members');
  assert.equal(res.status, 404);
  assert.equal(res.body.ok, false);
});

test('tham số không hợp lệ trả 400', async () => {
  assert.equal((await get('/trees/CGP01/members?trangThai=Khác')).status, 400);
  assert.equal((await get('/trees/CGP01/members?namSinhTu=1990&namSinhDen=1980')).status, 400);
  assert.equal((await get('/trees/CGP01/members?page=0')).status, 400);
  assert.equal((await get('/trees/CGP01/members?doi=abc')).status, 400);
});

test('tham số rỗng được coi là không lọc', async () => {
  const res = await get('/trees/CGP01/members?q=&doi=&gioiTinh=&trangThai=&pageSize=100');
  assert.equal(res.status, 200);
  assert.equal(res.body.data!.pagination.total, 18);
});

test('thời gian phản hồi tra cứu < 2 giây', async () => {
  const start = performance.now();
  const res = await get('/trees/CGP01/members?q=nguyen&gioiTinh=Nam&namSinhTu=1940&namSinhDen=2020');
  const elapsed = performance.now() - start;
  assert.equal(res.status, 200);
  assert.ok(elapsed < 2000, `mất ${Math.round(elapsed)}ms`);
});
