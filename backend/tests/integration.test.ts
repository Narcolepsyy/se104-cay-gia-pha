import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;

before(async () => {
  ctx = await createIsolatedTestServer('integration');
});

after(async () => {
  await ctx.close();
});

test('POST /api/auth/refresh issues fresh JWT and enforces active account status', async () => {
  const unauth = await fetch(`${ctx.baseUrl}/api/auth/refresh`, { method: 'POST' });
  assert.equal(unauth.status, 401);

  // Create temporary user to safely test lock revocation
  const { token: adminToken } = await loginForToken(ctx.baseUrl, 'admin', '123456');
  const createRes = await fetch(`${ctx.baseUrl}/api/accounts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      tenDangNhap: 'refresh_user',
      matKhau: 'secret123',
      maThanhVien: 'TV016',
      maNhomQuyen: 'NQ_MEMBER',
    }),
  });
  assert.equal(createRes.status, 201);

  const loginRes = await loginForToken(ctx.baseUrl, 'refresh_user', 'secret123');
  assert.equal(loginRes.status, 200);

  const refreshRes = await fetch(`${ctx.baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${loginRes.token}` },
  });
  assert.equal(refreshRes.status, 200);
  const refreshBody = (await refreshRes.json()) as any;
  assert.equal(refreshBody.ok, true);
  assert.ok(refreshBody.data.token.length > 20);
  assert.equal('matKhauHash' in refreshBody.data.account, false);
  assert.equal(refreshBody.data.account.tenDangNhap, 'refresh_user');
  assert.ok(Array.isArray(refreshBody.data.permissions));

  // Lock account -> refresh must immediately return 403
  await fetch(`${ctx.baseUrl}/api/accounts/refresh_user/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ trangThai: 'Khóa' }),
  });

  const lockedRefresh = await fetch(`${ctx.baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${refreshBody.data.token}` },
  });
  assert.equal(lockedRefresh.status, 403);
});

test('GET /api/bootstrap requires auth, returns sanitized 23-table snapshot, and reflects live DB mutations', async () => {
  const unauth = await fetch(`${ctx.baseUrl}/api/bootstrap`);
  assert.equal(unauth.status, 401);

  const { token: adminToken } = await loginForToken(ctx.baseUrl, 'admin', '123456');
  const res = await fetch(`${ctx.baseUrl}/api/bootstrap`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as any;
  assert.equal(body.ok, true);

  const db = body.data.database;
  assert.equal(Object.keys(db).length, 23);
  assert.equal(db.cayGiaPha.length, 2);
  assert.equal(db.thanhVien.length, 23);
  assert.ok(db.taiKhoan.length >= 5);
  for (const acc of db.taiKhoan) {
    assert.equal(acc.matKhauHash, '');
  }

  const initialEventCount = db.suKien.length;

  // Create a new event and confirm bootstrap reflects it immediately
  const evRes = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      tenSuKien: 'Sự kiện kiểm tra Bootstrap',
      loaiSuKien: 'Sự kiện vui',
      maNhanVatChinh: 'TV009',
      maNguoiChuTri: 'TV012',
      ngayDienRa: '2099-10-01',
    }),
  });
  assert.equal(evRes.status, 201);

  const res2 = await fetch(`${ctx.baseUrl}/api/bootstrap`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const body2 = (await res2.json()) as any;
  assert.equal(body2.data.database.suKien.length, initialEventCount + 1);
  assert.ok(
    body2.data.database.suKien.some((s: any) => s.tenSuKien === 'Sự kiện kiểm tra Bootstrap')
  );
});

test('GET /api/backup/export enforces tai-khoan RBAC and returns complete backup payload', async () => {
  const { token: memberToken } = await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456');
  const memberRes = await fetch(`${ctx.baseUrl}/api/backup/export`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(memberRes.status, 403);

  const { token: adminToken } = await loginForToken(ctx.baseUrl, 'admin', '123456');
  const adminRes = await fetch(`${ctx.baseUrl}/api/backup/export`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminRes.status, 200);
  const body = (await adminRes.json()) as any;
  assert.equal(body.ok, true);
  assert.equal(body.data.schemaVersion, 'giaphaviet-v1');
  assert.ok(body.data.exportedAt);
  assert.equal(body.data.database.cayGiaPha.length, 2);
  assert.equal(body.data.database.thanhVien.length, 23);
  for (const acc of body.data.database.taiKhoan) {
    assert.equal(acc.matKhauHash, '');
  }
});
