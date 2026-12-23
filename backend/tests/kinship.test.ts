import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { analyzeKinship as frontendAnalyzeKinship } from '../../src/utils/kinship.js';
import type { QuyTacXungHo, ThanhVien } from '../../src/types/models.js';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;
let adminToken = '';
let guestToken = '';

before(async () => {
  ctx = await createIsolatedTestServer('kinship');
  adminToken = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  const guestRes = await fetch(`${ctx.baseUrl}/api/auth/guest`, { method: 'POST' });
  guestToken = ((await guestRes.json()) as any).data.token as string;

  // Add a temporary female sibling of TV007 (born 1954) so we can test maternal aunt ("Dì")
  await ctx.prisma.thanhVien.create({
    data: {
      maThanhVien: 'TV901',
      maCayGiaPha: 'CGP01',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH01',
      maCha: 'TV001',
      maMe: 'TV002',
      ngayPhatSinh: '1957-03-10',
      hoTen: 'Nguyễn Thị Thu (Test Dì)',
      gioiTinh: 'Nữ',
      ngayGioSinh: '1957-03-10T08:00',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN02',
      diaChi: 'Hà Nội',
      doi: 2,
      trangThai: 'Còn sống',
    },
  });
});

after(async () => {
  await ctx.close();
});

async function resolveApi(treeId: string, memberAId: string, memberBId: string, token = guestToken) {
  const res = await fetch(`${ctx.baseUrl}/api/trees/${treeId}/kinship/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ memberAId, memberBId }),
  });
  return { status: res.status, body: (await res.json()) as any };
}

test('POST /api/trees/:treeId/kinship/resolve matches frontend LCA across 20 pairs & symmetry', async () => {
  const treeMembers = (await ctx.prisma.thanhVien.findMany({
    where: { maCayGiaPha: 'CGP01' },
  })) as unknown as ThanhVien[];
  const rules = (await ctx.prisma.quyTacXungHo.findMany({
    orderBy: { maQuyTac: 'asc' },
  })) as unknown as QuyTacXungHo[];
  const byId = new Map(treeMembers.map((m) => [m.maThanhVien, m]));

  const cases: Array<{
    label: string;
    a: string;
    b: string;
    branch: string;
    aCallsB: string;
    bCallsA: string;
    gap: number;
  }> = [
    { label: 'Con trai – Cha', a: 'TV015', b: 'TV009', branch: 'Trực hệ', aCallsB: 'Cha (Bố)', bCallsA: 'Con trai', gap: 1 },
    { label: 'Con trai – Mẹ (married-in biological)', a: 'TV015', b: 'TV010', branch: 'Trực hệ', aCallsB: 'Mẹ', bCallsA: 'Con trai', gap: 1 },
    { label: 'Cháu – Ông nội', a: 'TV015', b: 'TV003', branch: 'Trực hệ', aCallsB: 'Ông nội', bCallsA: 'Cháu trai', gap: 2 },
    { label: 'Cháu – Bà nội', a: 'TV015', b: 'TV004', branch: 'Trực hệ', aCallsB: 'Bà nội', bCallsA: 'Cháu trai', gap: 2 },
    { label: 'Cháu – Ông ngoại', a: 'TV014', b: 'TV001', branch: 'Trực hệ', aCallsB: 'Ông ngoại', bCallsA: 'Cháu trai', gap: 2 },
    { label: 'Chắt – Cụ ông', a: 'TV015', b: 'TV001', branch: 'Trực hệ', aCallsB: 'Cụ ông', bCallsA: 'Chắt', gap: 3 },
    { label: 'Anh trai – Em gái ruột', a: 'TV015', b: 'TV016', branch: 'Ngang hàng Nội', aCallsB: 'Em gái', bCallsA: 'Anh trai', gap: 0 },
    { label: 'Anh họ – Em họ nội', a: 'TV015', b: 'TV017', branch: 'Ngang hàng Nội', aCallsB: 'Em họ', bCallsA: 'Anh họ', gap: 0 },
    { label: 'Cháu – Bác trai', a: 'TV012', b: 'TV003', branch: 'Ngang hàng Nội', aCallsB: 'Bác trai', bCallsA: 'Cháu', gap: 1 },
    { label: 'Bác trai – Cháu (reversed)', a: 'TV003', b: 'TV012', branch: 'Ngang hàng Nội', aCallsB: 'Cháu', bCallsA: 'Bác trai', gap: 1 },
    { label: 'Cháu – Chú', a: 'TV015', b: 'TV012', branch: 'Ngang hàng Nội', aCallsB: 'Chú', bCallsA: 'Cháu', gap: 1 },
    { label: 'Cháu – Cô', a: 'TV015', b: 'TV011', branch: 'Ngang hàng Nội', aCallsB: 'Cô', bCallsA: 'Cháu', gap: 1 },
    { label: 'Cháu – Cậu (nhánh ngoại)', a: 'TV014', b: 'TV003', branch: 'Ngang hàng Ngoại', aCallsB: 'Cậu', bCallsA: 'Cháu', gap: 1 },
    { label: 'Cháu – Dì (nhánh ngoại)', a: 'TV014', b: 'TV901', branch: 'Ngang hàng Ngoại', aCallsB: 'Dì', bCallsA: 'Cháu', gap: 1 },
    { label: 'Chồng – Vợ', a: 'TV009', b: 'TV010', branch: 'Vợ/Chồng', aCallsB: 'Vợ', bCallsA: 'Chồng', gap: 0 },
    { label: 'Con dâu – Cha chồng', a: 'TV010', b: 'TV003', branch: 'Dâu/Rể', aCallsB: 'Cha chồng', bCallsA: 'Con dâu', gap: 1 },
    { label: 'Con rể – Cha vợ', a: 'TV008', b: 'TV001', branch: 'Dâu/Rể', aCallsB: 'Cha vợ', bCallsA: 'Con rể', gap: 1 },
    { label: 'Chị dâu – Em dâu', a: 'TV010', b: 'TV013', branch: 'Dâu/Rể', aCallsB: 'Em dâu', bCallsA: 'Chị dâu', gap: 0 },
    { label: 'Cháu – Thím', a: 'TV009', b: 'TV006', branch: 'Dâu/Rể', aCallsB: 'Thím', bCallsA: 'Cháu', gap: 1 },
    { label: 'Cháu – Mợ', a: 'TV014', b: 'TV004', branch: 'Dâu/Rể', aCallsB: 'Mợ', bCallsA: 'Cháu', gap: 1 },
  ];

  for (const c of cases) {
    const { status, body } = await resolveApi('CGP01', c.a, c.b);
    assert.equal(status, 200, `${c.label}: HTTP status`);
    assert.equal(body.ok, true, `${c.label}: ok flag`);
    assert.equal(body.data.relationBranch, c.branch, `${c.label}: relationBranch`);
    assert.equal(body.data.aCallsB, c.aCallsB, `${c.label}: aCallsB`);
    assert.equal(body.data.bCallsA, c.bCallsA, `${c.label}: bCallsA`);
    assert.equal(body.data.generationGap, c.gap, `${c.label}: generationGap`);

    // Assert parity with frontend analyzeKinship utility
    const feResult = frontendAnalyzeKinship(byId.get(c.a)!, byId.get(c.b)!, treeMembers, rules);
    assert.ok(feResult, `${c.label}: frontend result`);
    assert.equal(body.data.aCallsB, feResult.aCallsB, `${c.label}: FE/BE aCallsB parity`);
    assert.equal(body.data.bCallsA, feResult.bCallsA, `${c.label}: FE/BE bCallsA parity`);
    assert.equal(body.data.relationBranch, feResult.relationBranch, `${c.label}: FE/BE branch parity`);
    assert.equal(body.data.lca?.maThanhVien ?? null, feResult.lca?.maThanhVien ?? null, `${c.label}: FE/BE LCA parity`);
  }
});

test('POST /api/trees/:treeId/kinship/resolve rejects same member, cross-tree pair, and enforces RBAC', async () => {
  const same = await resolveApi('CGP01', 'TV015', 'TV015');
  assert.equal(same.status, 400);
  assert.equal(same.body.ok, false);

  const crossTree = await resolveApi('CGP01', 'TV015', 'TV023');
  assert.equal(crossTree.status, 400);
  assert.equal(crossTree.body.ok, false);
  assert.equal(crossTree.body.data.code, 'DIFFERENT_TREE');

  const rulesRes = await fetch(`${ctx.baseUrl}/api/kinship/rules`, {
    headers: { Authorization: `Bearer ${guestToken}` },
  });
  assert.equal(rulesRes.status, 200);
  assert.equal(((await rulesRes.json()) as any).data.length, 20);

  // Revoking xung-ho from NQ_GUEST immediately blocks access
  const revoke = await fetch(`${ctx.baseUrl}/api/roles/NQ_GUEST/permissions`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ permissions: ['dashboard', 'da-pha-he', 'tra-cuu'] }),
  });
  assert.equal(revoke.status, 200);

  const blocked = await resolveApi('CGP01', 'TV015', 'TV003', guestToken);
  assert.equal(blocked.status, 403);
});
