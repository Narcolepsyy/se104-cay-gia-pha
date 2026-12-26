import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;
let baseUrl = '';
let defaultAdminToken = '';

before(async () => {
  ctx = await createIsolatedTestServer('extended-api');
  baseUrl = `${ctx.baseUrl}/api`;
  defaultAdminToken = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  assert.ok(defaultAdminToken, 'Expected admin token');
});

after(async () => {
  await ctx.close();
});

const json = async (path: string, method = 'GET', body?: object, token?: string) => {
  const response = await fetch(baseUrl + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: response.status,
    body: (await response.json()) as { ok: boolean; data: any; message: string },
  };
};

test('annual reports match source records, require auth, and reject invalid years', async () => {
  assert.equal((await json('/trees/CGP01/reports/demographics?fromYear=2024&toYear=2024')).status, 401);
  assert.equal((await json('/trees/CGP01/reports/achievements?fromYear=2024&toYear=2024')).status, 401);

  const demographics = await json(
    '/trees/CGP01/reports/demographics?fromYear=2024&toYear=2024',
    'GET',
    undefined,
    defaultAdminToken
  );
  assert.equal(demographics.status, 200);
  const expectedBirths = await ctx.prisma.thanhVien.count({
    where: { maCayGiaPha: 'CGP01', ngayGioSinh: { startsWith: '2024' } },
  });
  assert.equal(demographics.body.data[0].soLuongSinh, expectedBirths);
  const stored = await ctx.prisma.baoCaoTangGiam.findUnique({
    where: { maCayGiaPha_nam: { maCayGiaPha: 'CGP01', nam: 2024 } },
  });
  assert.equal(stored?.soLuongSinh, expectedBirths);
  const achievements = await json(
    '/trees/CGP01/reports/achievements?fromYear=2024&toYear=2024',
    'GET',
    undefined,
    defaultAdminToken
  );
  assert.equal(achievements.status, 200);
  const expectedAchievements = await ctx.prisma.ghiNhanThanhTich.count({
    where: { ngayPhatSinh: { startsWith: '2024' }, thanhVien: { maCayGiaPha: 'CGP01' } },
  });
  assert.equal(
    achievements.body.data.reduce((n: number, row: { soLuong: number }) => n + row.soLuong, 0),
    expectedAchievements
  );
  assert.equal(
    (
      await json(
        '/trees/CGP01/reports/demographics?fromYear=2025&toYear=2024',
        'GET',
        undefined,
        defaultAdminToken
      )
    ).status,
    400
  );
  assert.equal(
    (
      await json(
        '/trees/MISSING/reports/demographics?fromYear=2024&toYear=2024',
        'GET',
        undefined,
        defaultAdminToken
      )
    ).status,
    404
  );
});

test('settings and fund writes require role, preserve references, and track the signed-in treasurer', async () => {
  const admin = await json('/auth/login', 'POST', { username: 'admin', password: '123456' });
  const member = await json('/auth/login', 'POST', { username: 'thanhvien_hung', password: '123456' });
  assert.equal(admin.status, 200);
  assert.equal(member.status, 200);
  const adminToken = admin.body.data.token as string;
  const memberToken = member.body.data.token as string;
  const settingsPath = '/settings/catalogs/queQuan';
  assert.equal((await json(settingsPath, 'POST', { tenQueQuan: 'Test unique' })).status, 401);
  assert.equal((await json(settingsPath, 'POST', { tenQueQuan: 'Test unique' }, memberToken)).status, 403);
  assert.equal((await json(`${settingsPath}/QQ01`, 'DELETE', undefined, adminToken)).status, 409);
  const createdCatalog = await json(settingsPath, 'POST', { tenQueQuan: `Test ${Date.now()}` }, adminToken);
  assert.equal(createdCatalog.status, 201);
  const catalogId = createdCatalog.body.data.maQueQuan as string;
  let receiptId = '';
  let expenseId = '';
  try {
    const renamed = await json(`${settingsPath}/${catalogId}`, 'PUT', { tenQueQuan: `Renamed ${Date.now()}` }, adminToken);
    assert.equal(renamed.status, 200);
    const params = await ctx.prisma.thamSo.findMany();
    const days = params.find(row => row.tenThamSo === 'SoNgayNhacGioTruoc')!.giaTri;
    const amount = params.find(row => row.tenThamSo === 'DinhMucPhungVieng')!.giaTri;
    assert.equal((await json('/settings/params', 'PUT', { SoNgayNhacGioTruoc: days, DinhMucPhungVieng: amount }, adminToken)).status, 200);
    assert.equal((await json('/settings/params', 'PUT', { SoNgayNhacGioTruoc: -1, DinhMucPhungVieng: amount }, adminToken)).status, 400);
    const reasons = await ctx.prisma.loaiThuChi.findMany();
    const receiptReason = reasons.find(r => r.phanLoai === 'Thu')!;
    const expenseReason = reasons.find(r => r.maLoaiThuChi === 'LTC06')!;
    const today = new Date().toISOString().slice(0, 10);
    const receiptPayload = { memberId: 'TV015', reasonId: receiptReason.maLoaiThuChi, date: today, amount: 1000000, note: 'Automated test' };
    assert.equal((await json('/trees/CGP01/fund/receipts', 'POST', receiptPayload, memberToken)).status, 403);
    const receipt = await json('/trees/CGP01/fund/receipts', 'POST', receiptPayload, adminToken);
    assert.equal(receipt.status, 201);
    receiptId = receipt.body.data.maPhieuThu;
    assert.equal(receipt.body.data.maThuQuy, 'TV009');
    const summary = await json('/trees/CGP01/fund/summary', 'GET', undefined, adminToken);
    assert.equal(summary.status, 200);
    assert.ok(summary.body.data.balance >= 1000000);
    const expense = await json('/trees/CGP01/fund/disbursements', 'POST', { ...receiptPayload, reasonId: expenseReason.maLoaiThuChi, amount: 500000 }, adminToken);
    assert.equal(expense.status, 201);
    expenseId = expense.body.data.maPhieuChi;
    const updated = await json('/trees/CGP01/fund/summary', 'GET', undefined, adminToken);
    assert.equal(updated.body.data.balance, summary.body.data.balance - 500000);
    assert.equal((await json('/trees/CGP01/fund/disbursements', 'POST', { ...receiptPayload, reasonId: expenseReason.maLoaiThuChi, amount: updated.body.data.balance + 1 }, adminToken)).status, 409);
  } finally {
    if (expenseId) await json(`/trees/CGP01/fund/disbursements/${expenseId}`, 'DELETE', undefined, adminToken);
    if (receiptId) await json(`/trees/CGP01/fund/receipts/${receiptId}`, 'DELETE', undefined, adminToken);
    await json(`${settingsPath}/${catalogId}`, 'DELETE', undefined, adminToken);
  }
});
