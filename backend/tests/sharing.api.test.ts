import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;
let admin = '';
let guest = '';
let mai = '';
let nam = '';
let treeId = '';
let livingId = '';

type Reply = { status: number; ok: boolean; message: string; data: any };

async function call(method: string, url: string, token = '', body?: unknown): Promise<Reply> {
  const res = await fetch(`${ctx.baseUrl}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, ...((await res.json()) as Omit<Reply, 'status'>) };
}

const register = (tenDangNhap: string, hoTenHienThi: string) =>
  call('POST', '/auth/register', '', { tenDangNhap, matKhau: 'secret123', hoTenHienThi });
const boot = async (token: string, query = '') =>
  (await call('GET', `/bootstrap${query}`, token)).data;
const treeIds = async (token: string, query = '') =>
  (await boot(token, query)).database.cayGiaPha.map((t: any) => t.maCayGiaPha);

/** Mọi đường đọc dữ liệu của một cây; thêm đường mới thì phải thêm vào đây. */
const READS = [
  '', '/summary', '/members', '/members/all', '/graph', '/deaths', '/achievements', '/events',
  '/events/upcoming', '/fund/receipts', '/fund/disbursements', '/fund/summary',
  '/reports/demographics?fromYear=2020&toYear=2024', '/reports/achievements?fromYear=2020&toYear=2024',
];

before(async () => {
  ctx = await createIsolatedTestServer('sharing');
  admin = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  guest = (await loginForToken(ctx.baseUrl, 'khach_xem', '123456')).token;
});

after(async () => {
  await ctx.close();
});

test('Tự đăng ký: vào được ngay, chưa thấy cây nào; tên trùng và mật khẩu ngắn bị từ chối', async () => {
  const created = await register('mai_nguyen', 'Nguyễn Thị Mai');
  assert.equal(created.status, 201);
  assert.equal(created.data.role.maNhomQuyen, 'NQ_MEMBER');
  assert.equal(created.data.account.matKhauHash, undefined);
  mai = created.data.token;
  nam = (await register('nam_tran', 'Trần Nam')).data.token;
  assert.deepEqual(await treeIds(mai), []);

  assert.equal((await register('MAI_nguyen', 'Người khác')).status, 409);
  assert.equal((await call('POST', '/auth/register', '', { tenDangNhap: 'ngan', matKhau: '123', hoTenHienThi: 'A' })).status, 400);
  const sneaky = await call('POST', '/auth/register', '', {
    tenDangNhap: 'muon_quyen', matKhau: 'secret123', hoTenHienThi: 'Tham', maNhomQuyen: 'NQ_ADMIN', maThanhVien: 'TV001',
  });
  assert.equal(sneaky.data.role.maNhomQuyen, 'NQ_MEMBER');
  assert.equal(sneaky.data.account.maThanhVien, null);
});

test('Cây mới là riêng tư: người lạ, khách và cả quản trị hệ thống đều không xem được', async () => {
  const tree = await call('POST', '/trees', mai, { tenCayGiaPha: 'Họ Nguyễn nhà Mai', loaiCay: 'Họ Nội' });
  assert.equal(tree.status, 201);
  treeId = tree.data.maCayGiaPha;
  const { queQuan, ngheNghiep } = (await boot(mai)).database;
  const person = await call('POST', `/trees/${treeId}/members`, mai, {
    hoTen: 'Nguyễn Văn Tổ', gioiTinh: 'Nam', ngayGioSinh: '1950-01-02T08:00', ngayPhatSinh: '1950-01-02',
    diaChi: 'Số 1 đường riêng tư', maQueQuan: queQuan[0].maQueQuan, maNgheNghiep: ngheNghiep[0].maNgheNghiep,
  });
  assert.equal(person.status, 201, person.message);
  livingId = person.data.maThanhVien ?? person.data.member?.maThanhVien;
  assert.ok(livingId);

  for (const [who, token] of [['người lạ', nam], ['quản trị', admin], ['khách', guest]]) {
    for (const path of READS) {
      assert.equal((await call('GET', `/trees/${treeId}${path}`, token)).status, 403, `${who} ${path}`);
    }
    const kinship = { memberAId: livingId, memberBId: livingId };
    assert.equal((await call('POST', `/trees/${treeId}/kinship/resolve`, token, kinship)).status, 403);
    assert.ok(!(await treeIds(token, `?tree=${treeId}`)).includes(treeId), who);
    assert.ok(!JSON.stringify(await boot(token)).includes('Số 1 đường riêng tư'), who);
  }
  assert.equal((await call('PUT', `/members/${livingId}`, admin, { diaChi: 'x' })).status, 403);
  assert.equal((await call('DELETE', `/trees/${treeId}`, admin)).status, 403);
  assert.equal((await call('GET', `/trees/public?q=nha%20mai`, nam)).data.length, 0);
  for (const path of READS) {
    assert.equal((await call('GET', `/trees/${treeId}${path}`, mai)).status, 200, path);
  }
});

test('Mời, chờ đồng ý, rồi cả hai thấy cùng một cây; quyền Xem không sửa được, quyền Sửa thì được', async () => {
  const shares = `/trees/${treeId}/shares`;
  const invite = await call('POST', shares, mai, { tenDangNhap: 'NAM_TRAN', quyen: 'Xem' });
  assert.equal(invite.status, 201);
  assert.equal((await call('POST', shares, mai, { tenDangNhap: 'nam_tran', quyen: 'Xem' })).status, 409);
  assert.equal((await call('POST', shares, mai, { tenDangNhap: 'mai_nguyen', quyen: 'Xem' })).status, 400);
  for (const tenDangNhap of ['khong_co_ai', 'khach_xem', 'baoquoc_locked']) {
    assert.equal((await call('POST', shares, mai, { tenDangNhap, quyen: 'Xem' })).status, 404, tenDangNhap);
  }
  assert.equal((await call('POST', shares, nam, { tenDangNhap: 'admin', quyen: 'Sửa' })).status, 403);

  assert.equal((await call('GET', `/trees/${treeId}/graph`, nam)).status, 403);
  const pending = await boot(nam);
  assert.deepEqual(pending.database.cayGiaPha, []);
  assert.equal(pending.loiMoi[0].nguoiMoi, 'Nguyễn Thị Mai');

  assert.equal((await call('POST', `/invitations/${treeId}/accept`, admin)).status, 404);
  assert.equal((await call('POST', `/invitations/${treeId}/accept`, nam)).status, 200);
  const accepted = await boot(nam);
  assert.deepEqual(accepted.loiMoi, []);
  assert.equal(accepted.database.cayGiaPha[0].quyen, 'Chỉ xem');
  // Người ngoài họ chỉ xem: không thấy địa chỉ, ngày sinh, tuổi của người còn sống
  assert.equal(accepted.database.cayGiaPha[0].anThongTin, true);
  const leak = /Số 1 đường riêng tư|1950-01-02|Mừng thọ/;
  const candidates = async (token: string) =>
    (await call('GET', `/trees/${treeId}/events/upcoming?year=2030`, token)).data.longevityCandidates.length;
  assert.equal((await call('POST', `/trees/${treeId}/events/scan-longevity`, mai, { year: 2030 })).status, 200);
  assert.equal(await candidates(mai), 1);
  assert.equal(await candidates(nam), 0);
  const ownerEvents = await call('GET', `/trees/${treeId}/events?year=2030`, mai);
  assert.match(JSON.stringify(ownerEvents.data), /Mừng thọ/);
  for (const path of ['/members', '/members/all', '/graph', '/deaths', '/events?year=2030']) {
    const reply = await call('GET', `/trees/${treeId}${path}`, nam);
    assert.equal(reply.status, 200, path);
    assert.doesNotMatch(JSON.stringify(reply.data), leak, path);
  }
  const relation = { memberAId: livingId, memberBId: livingId };
  assert.doesNotMatch(JSON.stringify(await call('POST', `/trees/${treeId}/kinship/resolve`, nam, relation)), leak);
  const seen = (await boot(nam)).database;
  assert.doesNotMatch(JSON.stringify([seen.thanhVien, seen.suKien]), leak);

  assert.equal((await call('GET', `/trees/${treeId}/fund/receipts`, nam)).status, 403, 'người ngoài họ chỉ xem thì không thấy quỹ');
  const edit = () => call('PUT', `/members/${livingId}`, nam, { diaChi: 'Nam vừa sửa' });
  assert.equal((await edit()).status, 403);
  // Gắn với một ô trong cây là người trong họ: xem được quỹ nhưng vẫn không sửa được
  await call('PUT', `${shares}/nam_tran`, mai, { maThanhVien: livingId });
  assert.equal((await call('GET', `/trees/${treeId}/fund/receipts`, nam)).status, 200);
  assert.equal((await boot(nam)).database.thanhVien[0].diaChi, 'Số 1 đường riêng tư');
  assert.equal(await candidates(nam), 1);
  assert.equal((await edit()).status, 403);
  await call('PUT', `${shares}/nam_tran`, mai, { maThanhVien: null });
  assert.equal((await call('PUT', `${shares}/nam_tran`, nam, { quyen: 'Sửa' })).status, 403);
  assert.equal((await call('PUT', `${shares}/nam_tran`, mai, { quyen: 'Sửa' })).status, 200);
  assert.equal((await edit()).status, 200);
  assert.equal((await boot(mai)).database.thanhVien[0].diaChi, 'Nam vừa sửa');

  assert.equal((await call('DELETE', `/trees/${treeId}`, nam)).status, 403);
  assert.equal((await call('DELETE', `${shares}/nam_tran`, mai)).status, 200);
  assert.deepEqual(await treeIds(nam), []);
  assert.equal((await edit()).status, 403);
});

test('Từ chối và tự rời cây đều gỡ quyền xem; chủ cây không tự rời cây của mình', async () => {
  const invite = () => call('POST', `/trees/${treeId}/shares`, mai, { tenDangNhap: 'nam_tran', quyen: 'Xem' });
  await invite();
  assert.equal((await call('DELETE', `/invitations/${treeId}`, nam)).status, 200);
  assert.equal((await call('POST', `/invitations/${treeId}/accept`, nam)).status, 404);
  assert.equal((await invite()).status, 201);
  await call('POST', `/invitations/${treeId}/accept`, nam);
  assert.deepEqual(await treeIds(nam), [treeId]);
  assert.equal((await call('DELETE', `/invitations/${treeId}`, nam)).status, 200);
  assert.deepEqual(await treeIds(nam), []);
  assert.equal((await call('DELETE', `/invitations/${treeId}`, mai)).status, 404);
});

test('Chọn mình là ai trong cây thì chủ cây mới lập được phiếu quỹ; mỗi người chỉ gắn một tài khoản', async () => {
  const receipt = { memberId: livingId, reasonId: 'LTC01', date: '2024-05-05', amount: 100_000 };
  assert.equal((await call('POST', `/trees/${treeId}/fund/receipts`, mai, receipt)).status, 403);
  assert.equal((await call('PUT', `/trees/${treeId}/me`, mai, { maThanhVien: 'TV001' })).status, 400);
  assert.equal((await call('PUT', `/trees/${treeId}/me`, mai, { maThanhVien: livingId })).status, 200);
  const created = await call('POST', `/trees/${treeId}/fund/receipts`, mai, receipt);
  assert.equal(created.status, 201, created.message);
  assert.equal(created.data.maThuQuy, livingId);

  const taken = { tenDangNhap: 'nam_tran', quyen: 'Xem', maThanhVien: livingId };
  assert.equal((await call('POST', `/trees/${treeId}/shares`, mai, taken)).status, 409);
  assert.deepEqual((await call('GET', `/trees/${treeId}/shares`, mai)).data, []);
});

test('Quản trị hệ thống không gắn được tài khoản vào cây riêng tư của người khác', async () => {
  const body = { tenDangNhap: 'chen_vao', matKhau: 'secret123', maNhomQuyen: 'NQ_ADMIN', maThanhVien: livingId };
  assert.equal((await call('POST', '/accounts', admin, body)).status, 400);
  assert.equal((await call('PUT', '/accounts/nam_tran', admin, { maThanhVien: livingId })).status, 400);
  assert.equal((await call('PUT', '/accounts/nam_tran', admin, { hoTenHienThi: 'Trần Hoài Nam' })).status, 200);
});

test('Cây công khai: khách xem được phả đồ nhưng không thấy địa chỉ, ngày sinh người còn sống, quỹ, sự kiện', async () => {
  const publish = (congKhai: boolean) =>
    call('PUT', `/trees/${treeId}`, mai, { tenCayGiaPha: 'Họ Nguyễn nhà Mai', loaiCay: 'Họ Nội', congKhai });
  assert.equal((await publish(true)).status, 200);
  assert.equal((await call('GET', `/trees/public?q=nguyen%20nha%20mai`, guest)).data[0].maCayGiaPha, treeId);
  assert.ok(!(await treeIds(nam)).includes(treeId), 'cây công khai của người lạ không tự hiện ra');

  for (const token of [guest, nam]) {
    const { database } = await boot(token, `?tree=${treeId}`);
    const tree = database.cayGiaPha.find((t: any) => t.maCayGiaPha === treeId);
    assert.equal(tree.quyen, 'Công khai');
    assert.equal(tree.thuocQuanLy, false);
    const person = database.thanhVien.find((m: any) => m.maThanhVien === livingId);
    assert.deepEqual([person.diaChi, person.ngayGioSinh, person.ngayPhatSinh], ['', '', '']);
    assert.ok(!database.phieuThuQuy.some((p: any) => p.maCayGiaPha === treeId));
    for (const path of ['/members', '/members/all', '/graph', '/deaths', '/summary']) {
      const reply = await call('GET', `/trees/${treeId}${path}`, token);
      if (reply.status === 403) continue;
      assert.equal(reply.status, 200, path);
      assert.doesNotMatch(JSON.stringify(reply.data), /Nam vừa sửa|1950-01-02|tonQuy/, path);
    }
    for (const path of ['/fund/receipts', '/events', '/events/upcoming', '/reports/demographics']) {
      assert.equal((await call('GET', `/trees/${treeId}${path}`, token)).status, 403, path);
    }
    assert.equal((await call('GET', `/trees/${treeId}/members?namSinhTu=1950&namSinhDen=1950`, token)).data.items.length, 0);
    assert.equal((await call('PUT', `/members/${livingId}`, token, { diaChi: 'x' })).status, 403);
  }
  assert.equal((await publish(false)).status, 200);
  assert.equal((await call('GET', `/trees/${treeId}/graph`, guest)).status, 403);
});

test('Sao lưu giữ lời mời và trạng thái công khai; file cũ chưa có bảng chia sẻ vẫn khôi phục được', async () => {
  const file = (await call('GET', '/backup/export', admin)).data;
  assert.ok(file.database.chiaSeCay.some((row: any) => row.tenDangNhap === 'thanhvien_hung'));
  await ctx.prisma.chiaSeCay.deleteMany();
  await ctx.prisma.cayGiaPha.updateMany({ data: { congKhai: false } });
  assert.equal((await call('POST', '/backup/restore', admin, file)).status, 200);
  assert.ok((await ctx.prisma.chiaSeCay.count()) > 0);
  assert.equal((await ctx.prisma.cayGiaPha.findUniqueOrThrow({ where: { maCayGiaPha: 'CGP01' } })).congKhai, true);

  const { chiaSeCay: _none, ...old } = file.database;
  old.cayGiaPha = old.cayGiaPha.map(({ congKhai: _flag, ...tree }: any) => tree);
  assert.equal((await call('POST', '/backup/restore', admin, { ...file, database: old })).status, 200);
  assert.equal((await ctx.prisma.cayGiaPha.findUniqueOrThrow({ where: { maCayGiaPha: 'CGP01' } })).congKhai, false);
});
