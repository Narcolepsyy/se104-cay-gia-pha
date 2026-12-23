import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;

before(async () => {
  ctx = await createIsolatedTestServer('auth');
});

after(async () => {
  await ctx.close();
});

test('POST /api/auth/login succeeds for valid accounts and strips matKhauHash', async () => {
  const admin = await loginForToken(ctx.baseUrl, 'admin', '123456');
  assert.equal(admin.status, 200);
  assert.equal(admin.body.ok, true);
  assert.ok(admin.token.length > 20);
  assert.equal(admin.body.data.account.tenDangNhap, 'admin');
  assert.equal('matKhauHash' in admin.body.data.account, false);
  assert.ok(admin.body.data.permissions.includes('tai-khoan'));

  const member = await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456');
  assert.equal(member.status, 200);
  assert.equal(member.body.data.account.maNhomQuyen, 'NQ_MEMBER');
  assert.equal('matKhauHash' in member.body.data.account, false);

  const guestRes = await fetch(`${ctx.baseUrl}/api/auth/guest`, { method: 'POST' });
  const guestBody = (await guestRes.json()) as any;
  assert.equal(guestRes.status, 200);
  assert.equal(guestBody.data.account.maNhomQuyen, 'NQ_GUEST');
  assert.equal('matKhauHash' in guestBody.data.account, false);
});

test('POST /api/auth/login rejects wrong password, unknown user, and locked account', async () => {
  const wrongPw = await loginForToken(ctx.baseUrl, 'admin', 'wrongpass');
  assert.equal(wrongPw.status, 401);
  assert.equal(wrongPw.body.ok, false);

  const unknown = await loginForToken(ctx.baseUrl, 'no_such_user', '123456');
  assert.equal(unknown.status, 401);
  assert.equal(unknown.body.ok, false);

  const locked = await loginForToken(ctx.baseUrl, 'baoquoc_locked', '123456');
  assert.equal(locked.status, 403);
  assert.equal(locked.body.ok, false);
  assert.match(locked.body.message, /khóa/i);
});

test('GET /api/auth/me validates bearer JWT strictly', async () => {
  const missing = await fetch(`${ctx.baseUrl}/api/auth/me`);
  assert.equal(missing.status, 401);

  const malformed = await fetch(`${ctx.baseUrl}/api/auth/me`, {
    headers: { Authorization: 'Bearer not-a-valid-jwt' },
  });
  assert.equal(malformed.status, 401);

  const { token } = await loginForToken(ctx.baseUrl, 'admin', '123456');
  const valid = await fetch(`${ctx.baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(valid.status, 200);
  const body = (await valid.json()) as any;
  assert.equal(body.data.account.tenDangNhap, 'admin');
  assert.equal('matKhauHash' in body.data.account, false);
});

test('Accounts CRUD enforces bcrypt hashing, QĐ11 uniqueness, admin protection, and live lock revocation', async () => {
  const { token: adminToken } = await loginForToken(ctx.baseUrl, 'admin', '123456');
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminToken}`,
  };

  // Duplicate username
  const dupUser = await fetch(`${ctx.baseUrl}/api/accounts`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      tenDangNhap: 'admin',
      matKhau: 'abcdef',
      maNhomQuyen: 'NQ_MEMBER',
    }),
  });
  assert.equal(dupUser.status, 409);

  // QĐ11: TV009 is already linked to admin
  const qd11Conflict = await fetch(`${ctx.baseUrl}/api/accounts`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      tenDangNhap: 'new_member_conflict',
      matKhau: 'abcdef',
      maThanhVien: 'TV009',
      maNhomQuyen: 'NQ_MEMBER',
    }),
  });
  assert.equal(qd11Conflict.status, 409);
  const qd11Body = (await qd11Conflict.json()) as any;
  assert.match(qd11Body.message, /TV009/);

  // Create valid account linked to unlinked TV011
  const createRes = await fetch(`${ctx.baseUrl}/api/accounts`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      tenDangNhap: 'binh_test',
      matKhau: 'secret123',
      maThanhVien: 'TV011',
      maNhomQuyen: 'NQ_MEMBER',
      hoTenHienThi: 'Nguyễn Thị Bình',
    }),
  });
  assert.equal(createRes.status, 201);
  const createdBody = (await createRes.json()) as any;
  assert.equal('matKhauHash' in createdBody.data, false);

  // Verify DB stores bcrypt hash, never plaintext
  const dbRow = await ctx.prisma.taiKhoan.findUnique({ where: { tenDangNhap: 'binh_test' } });
  assert.ok(dbRow);
  assert.ok(dbRow.matKhauHash.startsWith('$2'));
  assert.notEqual(dbRow.matKhauHash, 'secret123');

  // Login as new account
  const newLogin = await loginForToken(ctx.baseUrl, 'binh_test', 'secret123');
  assert.equal(newLogin.status, 200);

  // Change password
  const badChange = await fetch(`${ctx.baseUrl}/api/auth/change-password`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${newLogin.token}`,
    },
    body: JSON.stringify({ matKhauCu: 'wrong_old', matKhauMoi: 'newsecret456' }),
  });
  assert.equal(badChange.status, 400);

  const goodChange = await fetch(`${ctx.baseUrl}/api/auth/change-password`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${newLogin.token}`,
    },
    body: JSON.stringify({ matKhauCu: 'secret123', matKhauMoi: 'newsecret456' }),
  });
  assert.equal(goodChange.status, 200);

  const oldPwLogin = await loginForToken(ctx.baseUrl, 'binh_test', 'secret123');
  assert.equal(oldPwLogin.status, 401);
  const newPwLogin = await loginForToken(ctx.baseUrl, 'binh_test', 'newsecret456');
  assert.equal(newPwLogin.status, 200);

  // Lock account immediately revokes active JWT
  const lockRes = await fetch(`${ctx.baseUrl}/api/accounts/binh_test/status`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ trangThai: 'Khóa' }),
  });
  assert.equal(lockRes.status, 200);

  const revokedMe = await fetch(`${ctx.baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${newPwLogin.token}` },
  });
  assert.equal(revokedMe.status, 403);

  const lockedLogin = await loginForToken(ctx.baseUrl, 'binh_test', 'newsecret456');
  assert.equal(lockedLogin.status, 403);

  // Unlock restores login
  const unlockRes = await fetch(`${ctx.baseUrl}/api/accounts/binh_test/status`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ trangThai: 'Kích hoạt' }),
  });
  assert.equal(unlockRes.status, 200);
  const restored = await loginForToken(ctx.baseUrl, 'binh_test', 'newsecret456');
  assert.equal(restored.status, 200);

  // Admin account protected from locking or deleting
  const lockAdmin = await fetch(`${ctx.baseUrl}/api/accounts/admin/status`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ trangThai: 'Khóa' }),
  });
  assert.equal(lockAdmin.status, 400);

  const delAdmin = await fetch(`${ctx.baseUrl}/api/accounts/admin`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  assert.equal(delAdmin.status, 400);

  // Update display name & delete newly created account
  const updateRes = await fetch(`${ctx.baseUrl}/api/accounts/binh_test`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ hoTenHienThi: 'Nguyễn Thị Bình (Đã cập nhật)' }),
  });
  assert.equal(updateRes.status, 200);
  assert.equal(((await updateRes.json()) as any).data.hoTenHienThi, 'Nguyễn Thị Bình (Đã cập nhật)');

  const deleteRes = await fetch(`${ctx.baseUrl}/api/accounts/binh_test`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  assert.equal(deleteRes.status, 200);
});

test('Dynamic RBAC enforces role matrix updates and custom roles immediately', async () => {
  const { token: adminToken } = await loginForToken(ctx.baseUrl, 'admin', '123456');
  const { token: memberToken } = await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456');
  const guestRes = await fetch(`${ctx.baseUrl}/api/auth/guest`, { method: 'POST' });
  const guestToken = ((await guestRes.json()) as any).data.token as string;

  // Member and Guest forbidden on /accounts and /roles
  assert.equal(
    (await fetch(`${ctx.baseUrl}/api/accounts`, { headers: { Authorization: `Bearer ${memberToken}` } })).status,
    403
  );
  assert.equal(
    (await fetch(`${ctx.baseUrl}/api/roles`, { headers: { Authorization: `Bearer ${guestToken}` } })).status,
    403
  );

  // Cannot revoke core admin screens
  const badAdminUpdate = await fetch(`${ctx.baseUrl}/api/roles/NQ_ADMIN/permissions`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ permissions: ['dashboard'] }),
  });
  assert.equal(badAdminUpdate.status, 400);

  // Guest initially blocked from su-kien
  const blockedEvents = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events`, {
    headers: { Authorization: `Bearer ${guestToken}` },
  });
  assert.equal(blockedEvents.status, 403);

  // Grant su-kien dynamically to NQ_GUEST
  const grantRes = await fetch(`${ctx.baseUrl}/api/roles/NQ_GUEST/permissions`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      permissions: ['dashboard', 'da-pha-he', 'tra-cuu', 'xung-ho', 'su-kien'],
    }),
  });
  assert.equal(grantRes.status, 200);

  const allowedEvents = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events`, {
    headers: { Authorization: `Bearer ${guestToken}` },
  });
  assert.equal(allowedEvents.status, 200);

  // Revoke su-kien dynamically from NQ_GUEST
  const revokeRes = await fetch(`${ctx.baseUrl}/api/roles/NQ_GUEST/permissions`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      permissions: ['dashboard', 'da-pha-he', 'tra-cuu', 'xung-ho'],
    }),
  });
  assert.equal(revokeRes.status, 200);
  assert.equal(
    (
      await fetch(`${ctx.baseUrl}/api/trees/CGP01/events`, {
        headers: { Authorization: `Bearer ${guestToken}` },
      })
    ).status,
    403
  );

  // Create custom role "Thư ký" with su-kien permission and verify write access works dynamically
  const createRoleRes = await fetch(`${ctx.baseUrl}/api/roles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      maNhomQuyen: 'NQ_SECRETARY',
      tenNhomQuyen: 'Thư ký dòng họ',
      moTa: 'Quản lý sự kiện và ghi chép gia phả',
      permissions: ['dashboard', 'su-kien'],
    }),
  });
  assert.equal(createRoleRes.status, 201);

  const createSecAcc = await fetch(`${ctx.baseUrl}/api/accounts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      tenDangNhap: 'thuky_test',
      matKhau: '123456',
      maNhomQuyen: 'NQ_SECRETARY',
    }),
  });
  assert.equal(createSecAcc.status, 201);

  const secLogin = await loginForToken(ctx.baseUrl, 'thuky_test', '123456');
  assert.equal(secLogin.status, 200);
  assert.equal(
    (
      await fetch(`${ctx.baseUrl}/api/trees/CGP01/events`, {
        headers: { Authorization: `Bearer ${secLogin.token}` },
      })
    ).status,
    200
  );
  // Secretary does NOT have tai-khoan permission
  assert.equal(
    (
      await fetch(`${ctx.baseUrl}/api/accounts`, {
        headers: { Authorization: `Bearer ${secLogin.token}` },
      })
    ).status,
    403
  );
});
