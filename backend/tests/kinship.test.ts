import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { analyzeKinship, type KinshipMember } from '../src/utils/kinship.js';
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

test('POST /api/trees/:treeId/kinship/resolve returns the expected terms and LCA across 20 pairs', async () => {
  const cases: Array<{
    label: string;
    a: string;
    b: string;
    lca: string | null;
    branch: string;
    aCallsB: string;
    bCallsA: string;
    gap: number;
  }> = [
    { label: 'Con trai – Cha', a: 'TV015', b: 'TV009', lca: 'TV009', branch: 'Trực hệ', aCallsB: 'Cha (Bố)', bCallsA: 'Con trai', gap: 1 },
    { label: 'Con trai – Mẹ (married-in biological)', a: 'TV015', b: 'TV010', lca: 'TV010', branch: 'Trực hệ', aCallsB: 'Mẹ', bCallsA: 'Con trai', gap: 1 },
    { label: 'Cháu – Ông nội', a: 'TV015', b: 'TV003', lca: 'TV003', branch: 'Trực hệ', aCallsB: 'Ông nội', bCallsA: 'Cháu trai', gap: 2 },
    { label: 'Cháu – Bà nội', a: 'TV015', b: 'TV004', lca: 'TV004', branch: 'Trực hệ', aCallsB: 'Bà nội', bCallsA: 'Cháu trai', gap: 2 },
    { label: 'Cháu – Ông ngoại', a: 'TV014', b: 'TV001', lca: 'TV001', branch: 'Trực hệ', aCallsB: 'Ông ngoại', bCallsA: 'Cháu trai', gap: 2 },
    { label: 'Chắt – Cụ ông', a: 'TV015', b: 'TV001', lca: 'TV001', branch: 'Trực hệ', aCallsB: 'Cụ ông', bCallsA: 'Chắt', gap: 3 },
    { label: 'Anh trai – Em gái ruột', a: 'TV015', b: 'TV016', lca: 'TV009', branch: 'Ngang hàng Nội', aCallsB: 'Em gái', bCallsA: 'Anh trai', gap: 0 },
    { label: 'Anh họ – Em họ nội', a: 'TV015', b: 'TV017', lca: 'TV001', branch: 'Ngang hàng Nội', aCallsB: 'Em họ', bCallsA: 'Anh họ', gap: 0 },
    { label: 'Cháu – Bác trai', a: 'TV012', b: 'TV003', lca: 'TV001', branch: 'Ngang hàng Nội', aCallsB: 'Bác trai', bCallsA: 'Cháu', gap: 1 },
    { label: 'Bác trai – Cháu (reversed)', a: 'TV003', b: 'TV012', lca: 'TV001', branch: 'Ngang hàng Nội', aCallsB: 'Cháu', bCallsA: 'Bác trai', gap: 1 },
    { label: 'Cháu – Chú', a: 'TV015', b: 'TV012', lca: 'TV001', branch: 'Ngang hàng Nội', aCallsB: 'Chú', bCallsA: 'Cháu', gap: 1 },
    { label: 'Cháu – Cô', a: 'TV015', b: 'TV011', lca: 'TV003', branch: 'Ngang hàng Nội', aCallsB: 'Cô', bCallsA: 'Cháu', gap: 1 },
    { label: 'Cháu – Cậu (nhánh ngoại)', a: 'TV014', b: 'TV003', lca: 'TV001', branch: 'Ngang hàng Ngoại', aCallsB: 'Cậu', bCallsA: 'Cháu', gap: 1 },
    { label: 'Cháu – Dì (nhánh ngoại)', a: 'TV014', b: 'TV901', lca: 'TV001', branch: 'Ngang hàng Ngoại', aCallsB: 'Dì', bCallsA: 'Cháu', gap: 1 },
    { label: 'Chồng – Vợ', a: 'TV009', b: 'TV010', lca: null, branch: 'Vợ/Chồng', aCallsB: 'Vợ', bCallsA: 'Chồng', gap: 0 },
    { label: 'Con dâu – Cha chồng', a: 'TV010', b: 'TV003', lca: 'TV003', branch: 'Dâu/Rể', aCallsB: 'Cha chồng', bCallsA: 'Con dâu', gap: 1 },
    { label: 'Con rể – Cha vợ', a: 'TV008', b: 'TV001', lca: 'TV001', branch: 'Dâu/Rể', aCallsB: 'Cha vợ', bCallsA: 'Con rể', gap: 1 },
    { label: 'Chị dâu – Em dâu', a: 'TV010', b: 'TV013', lca: 'TV001', branch: 'Dâu/Rể', aCallsB: 'Em dâu', bCallsA: 'Chị dâu', gap: 0 },
    { label: 'Cháu – Thím', a: 'TV009', b: 'TV006', lca: 'TV001', branch: 'Dâu/Rể', aCallsB: 'Thím', bCallsA: 'Cháu', gap: 1 },
    { label: 'Cháu – Mợ', a: 'TV014', b: 'TV004', lca: 'TV001', branch: 'Dâu/Rể', aCallsB: 'Mợ', bCallsA: 'Cháu', gap: 1 },
  ];

  for (const c of cases) {
    const { status, body } = await resolveApi('CGP01', c.a, c.b);
    assert.equal(status, 200, `${c.label}: HTTP status`);
    assert.equal(body.ok, true, `${c.label}: ok flag`);
    assert.equal(body.data.relationBranch, c.branch, `${c.label}: relationBranch`);
    assert.equal(body.data.aCallsB, c.aCallsB, `${c.label}: aCallsB`);
    assert.equal(body.data.bCallsA, c.bCallsA, `${c.label}: bCallsA`);
    assert.equal(body.data.generationGap, c.gap, `${c.label}: generationGap`);
    assert.equal(body.data.lca?.maThanhVien ?? null, c.lca, `${c.label}: lca`);
  }
});

test('G13: bề trên cách 2 đời gọi đúng một danh xưng theo tuổi so với ông bà ruột', async () => {
  const cases: Array<[string, string, string, string]> = [
    ['TV015', 'TV005', 'Ông chú', 'em trai của ông nội'],
    ['TV015', 'TV006', 'Bà thím', 'vợ của em trai ông nội'],
    ['TV015', 'TV007', 'Bà cô', 'em gái của ông nội'],
    ['TV015', 'TV008', 'Ông dượng', 'chồng của em gái ông nội'],
    ['TV017', 'TV003', 'Ông bác', 'anh trai của ông nội'],
    ['TV017', 'TV004', 'Bà bác', 'vợ của anh trai ông nội'],
  ];
  for (const [caller, target, title, label] of cases) {
    assert.equal((await resolveApi('CGP01', caller, target)).body.data.aCallsB, title, label);
  }
});

test('G13: họ bên bà, tuổi không phân định được và người chưa rõ tổ tiên chung', () => {
  const person = (maThanhVien: string, extra: Partial<KinshipMember>): KinshipMember => ({
    maThanhVien,
    maCayGiaPha: 'T',
    maThanhVienCu: null,
    maLoaiQuanHe: null,
    maCha: null,
    maMe: null,
    ngayPhatSinh: '2000-01-01',
    hoTen: maThanhVien,
    gioiTinh: 'Nam',
    ngayGioSinh: '1950-01-01T00:00',
    maQueQuan: '',
    maNgheNghiep: '',
    diaChi: '',
    doi: 1,
    trangThai: 'Còn sống',
    ...extra,
  });
  const child = (id: string, maCha: string, doi: number, extra: Partial<KinshipMember> = {}) =>
    person(id, { maCha, maThanhVienCu: maCha, maLoaiQuanHe: 'LQH01', doi, ...extra });
  const spouse = (id: string, of: string, doi: number, gioiTinh: string) =>
    person(id, { maThanhVienCu: of, maLoaiQuanHe: 'LQH02', doi, gioiTinh });
  const relations = [
    { maLoaiQuanHe: 'LQH01', tenLoaiQuanHe: 'Con' },
    { maLoaiQuanHe: 'LQH02', tenLoaiQuanHe: 'Vợ/Chồng' },
  ];
  const me = child('Tôi', 'Cha', 4);
  const members = [
    person('Cụ', {}),
    child('Bà', 'Cụ', 2, { gioiTinh: 'Nữ' }),
    child('Anh bà', 'Cụ', 2, { ngayGioSinh: '1945-01-01T00:00' }),
    child('Em bà', 'Cụ', 2, { gioiTinh: 'Nữ', ngayGioSinh: '1955-01-01T00:00' }),
    spouse('Vợ anh bà', 'Anh bà', 2, 'Nữ'),
    spouse('Chồng em bà', 'Em bà', 2, 'Nam'),
    person('Cha', { maMe: 'Bà', maThanhVienCu: 'Bà', maLoaiQuanHe: 'LQH01', doi: 3, ngayGioSinh: '1975-01-01T00:00' }),
    me,
    child('Ông', 'Cụ', 2),
    child('Song sinh', 'Cụ', 2),
    child('Con ông', 'Ông', 3),
    child('Cháu ông', 'Con ông', 4),
    person('Người lạ 1', { doi: 3, ngayGioSinh: '1980-01-01T00:00' }),
    person('Người lạ 2', { doi: 2, gioiTinh: 'Nữ' }),
  ];
  const title = (caller: string, target: string) => {
    const find = (id: string) => members.find((m) => m.maThanhVien === id)!;
    return analyzeKinship(find(caller), find(target), members, [], relations)?.aCallsB;
  };
  assert.equal(title('Tôi', 'Anh bà'), 'Ông cậu');
  assert.equal(title('Tôi', 'Em bà'), 'Bà dì');
  assert.equal(title('Tôi', 'Vợ anh bà'), 'Bà mợ');
  assert.equal(title('Tôi', 'Chồng em bà'), 'Ông dượng');
  assert.equal(title('Cháu ông', 'Song sinh'), 'Ông bác / Ông chú');
  assert.equal(title('Tôi', 'Người lạ 1'), 'Chú');
  assert.equal(title('Tôi', 'Người lạ 2'), 'Bà');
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
