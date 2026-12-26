import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { after, before } from 'node:test';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;
let prisma: TestServerContext['prisma'];
let baseUrl = '';
let adminToken = '';
let memberToken = '';
const createdIds: string[] = [];

function apiFetch(url: string, init?: RequestInit, token: string | null = adminToken) {
  const headers: Record<string, string> = {
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { ...init, headers });
}

before(async () => {
  ctx = await createIsolatedTestServer('members-api');
  prisma = ctx.prisma;
  baseUrl = ctx.baseUrl;
  adminToken = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  memberToken = (await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456')).token;
  assert.ok(adminToken, 'Expected admin token');
  assert.ok(memberToken, 'Expected member token');
});

after(async () => {
  await ctx.close();
});

test('POST /api/trees/CGP01/members creates child with QĐ1 doi and inferred mother', async () => {
  const res = await apiFetch(`${baseUrl}/api/trees/CGP01/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hoTen: 'Nguyễn Kiểm Thử',
      gioiTinh: 'Nam',
      ngayGioSinh: '2015-05-10T08:30',
      ngayPhatSinh: '2015-05-10',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN13',
      diaChi: 'Hà Nội',
      maThanhVienCu: 'TV009',
      maLoaiQuanHe: 'LQH01',
    }),
  });

  assert.equal(res.status, 201);
  const body = (await res.json()) as {
    ok: boolean;
    data: { maThanhVien: string; doi: number; maCha: string | null; maMe: string | null };
  };
  assert.equal(body.ok, true);
  assert.equal(body.data.doi, 4);
  assert.equal(body.data.maCha, 'TV009');
  assert.equal(body.data.maMe, 'TV010');
  createdIds.push(body.data.maThanhVien);
});

test('POST /api/trees/CGP01/members returns 400 on invalid catalog and future birth date', async () => {
  const badCatalogRes = await apiFetch(`${baseUrl}/api/trees/CGP01/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hoTen: 'Sai Danh Mục',
      gioiTinh: 'Nam',
      ngayGioSinh: '2015-05-10T08:30',
      ngayPhatSinh: '2015-05-10',
      maQueQuan: 'QQ999',
      maNgheNghiep: 'NN13',
      maThanhVienCu: 'TV009',
      maLoaiQuanHe: 'LQH01',
    }),
  });
  assert.equal(badCatalogRes.status, 400);
  const badCatalogBody = (await badCatalogRes.json()) as { ok: boolean };
  assert.equal(badCatalogBody.ok, false);

  const futureRes = await apiFetch(`${baseUrl}/api/trees/CGP01/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hoTen: 'Tương Lai',
      gioiTinh: 'Nữ',
      ngayGioSinh: '2099-01-01T08:00',
      ngayPhatSinh: '2099-01-01',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN13',
      maThanhVienCu: 'TV009',
      maLoaiQuanHe: 'LQH01',
    }),
  });
  assert.equal(futureRes.status, 400);
});

test('POST /api/trees/NO_TREE/members returns 404', async () => {
  const res = await apiFetch(`${baseUrl}/api/trees/NO_TREE/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hoTen: 'Không Tồn Tại',
      gioiTinh: 'Nam',
      ngayGioSinh: '2015-05-10T08:30',
      ngayPhatSinh: '2015-05-10',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN13',
    }),
  });
  assert.equal(res.status, 404);
});

test('PUT and DELETE /api/members/:id update, guard references, and delete leaf member', async () => {
  // Create a temporary leaf member
  const createRes = await apiFetch(`${baseUrl}/api/trees/CGP01/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hoTen: 'Nguyễn Tạm Thời',
      gioiTinh: 'Nữ',
      ngayGioSinh: '2016-03-01T07:00',
      ngayPhatSinh: '2016-03-01',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN13',
      maThanhVienCu: 'TV009',
      maLoaiQuanHe: 'LQH01',
    }),
  });
  assert.equal(createRes.status, 201);
  const created = (await createRes.json()) as { data: { maThanhVien: string } };
  const memberId = created.data.maThanhVien;
  createdIds.push(memberId);

  // Update leaf member
  const putRes = await apiFetch(`${baseUrl}/api/members/${memberId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hoTen: 'Nguyễn Đã Cập Nhật',
      diaChi: 'TP. Thủ Đức',
    }),
  });
  assert.equal(putRes.status, 200);
  const updated = (await putRes.json()) as {
    ok: boolean;
    data: { hoTen: string; diaChi: string; doi: number };
  };
  assert.equal(updated.ok, true);
  assert.equal(updated.data.hoTen, 'Nguyễn Đã Cập Nhật');
  assert.equal(updated.data.diaChi, 'TP. Thủ Đức');
  assert.equal(updated.data.doi, 4);

  // Deleting TV001 (has children & events) must return 409
  const conflictRes = await apiFetch(`${baseUrl}/api/members/TV001`, { method: 'DELETE' });
  assert.equal(conflictRes.status, 409);

  // Deleting leaf member succeeds
  const delRes = await apiFetch(`${baseUrl}/api/members/${memberId}`, { method: 'DELETE' });
  assert.equal(delRes.status, 200);
  const idx = createdIds.indexOf(memberId);
  if (idx >= 0) createdIds.splice(idx, 1);

  // Deleting again returns 404
  const notFoundRes = await apiFetch(`${baseUrl}/api/members/${memberId}`, { method: 'DELETE' });
  assert.equal(notFoundRes.status, 404);
});

test('GET graph is tree-scoped and exposes valid links and stats', async () => {
  const res = await apiFetch(`${baseUrl}/api/trees/CGP01/graph`);
  assert.equal(res.status, 200);
  const body = await res.json() as { ok: boolean; data: { members: { maThanhVien: string; maCayGiaPha: string }[]; links: { source: string; target: string; type: string }[]; stats: { total: number } } };
  assert.equal(body.ok, true);
  const { members, links, stats } = body.data;
  const ids = new Set(members.map(m => m.maThanhVien));
  assert.equal(stats.total, await prisma.thanhVien.count({ where: { maCayGiaPha: 'CGP01' } }));
  assert.ok(members.every(m => m.maCayGiaPha === 'CGP01'));
  assert.ok(links.every(l => ids.has(l.source) && ids.has(l.target) && l.source !== l.target));
  assert.ok(links.some(l => l.type === 'parent-child' && l.source === 'TV001' && l.target === 'TV003'));
  assert.ok(links.some(l => l.type === 'spouse' && l.source === 'TV001' && l.target === 'TV002'));
});

test('GET graph rejects an unknown tree', async () => {
  const res = await apiFetch(`${baseUrl}/api/trees/NO_TREE/graph`);
  assert.equal(res.status, 404);
});

test('GET graph stays isolated across trees and reflects POST/PUT/DELETE mutations', async () => {
  // Confirm CGP02 does not include CGP01 members
  const cgp02Res = await apiFetch(`${baseUrl}/api/trees/CGP02/graph`);
  assert.equal(cgp02Res.status, 200);
  const cgp02Body = (await cgp02Res.json()) as {
    ok: boolean;
    data: { members: { maThanhVien: string; maCayGiaPha: string }[]; stats: { total: number } };
  };
  assert.ok(cgp02Body.data.members.every((m) => m.maCayGiaPha === 'CGP02'));
  assert.ok(!cgp02Body.data.members.some((m) => m.maThanhVien === 'TV001'));

  // Create -> verify in graph -> update -> verify -> delete -> verify removed
  const createRes = await apiFetch(`${baseUrl}/api/trees/CGP02/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hoTen: 'Trần Graph Test',
      gioiTinh: 'Nam',
      ngayGioSinh: '2014-06-15T09:00',
      ngayPhatSinh: '2014-06-15',
      maQueQuan: 'QQ02',
      maNgheNghiep: 'NN13',
      maThanhVienCu: 'TV021',
      maLoaiQuanHe: 'LQH01',
    }),
  });
  assert.equal(createRes.status, 201);
  const created = (await createRes.json()) as { data: { maThanhVien: string } };
  const memberId = created.data.maThanhVien;
  createdIds.push(memberId);

  const afterCreateRes = await apiFetch(`${baseUrl}/api/trees/CGP02/graph`);
  const afterCreate = (await afterCreateRes.json()) as {
    data: {
      members: { maThanhVien: string; hoTen: string }[];
      links: { source: string; target: string; type: string }[];
      stats: { total: number };
    };
  };
  assert.equal(afterCreate.data.stats.total, cgp02Body.data.stats.total + 1);
  assert.ok(afterCreate.data.members.some((m) => m.maThanhVien === memberId));
  assert.ok(
    afterCreate.data.links.some(
      (l) => l.type === 'parent-child' && l.source === 'TV021' && l.target === memberId
    )
  );

  // Update member name and verify reflected in graph
  const putRes = await apiFetch(`${baseUrl}/api/members/${memberId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hoTen: 'Trần Graph Updated' }),
  });
  assert.equal(putRes.status, 200);

  const afterPutRes = await apiFetch(`${baseUrl}/api/trees/CGP02/graph`);
  const afterPut = (await afterPutRes.json()) as {
    data: { members: { maThanhVien: string; hoTen: string }[] };
  };
  assert.equal(
    afterPut.data.members.find((m) => m.maThanhVien === memberId)?.hoTen,
    'Trần Graph Updated'
  );

  // Delete member and verify removed from graph & links
  const delRes = await apiFetch(`${baseUrl}/api/members/${memberId}`, { method: 'DELETE' });
  assert.equal(delRes.status, 200);
  const idx = createdIds.indexOf(memberId);
  if (idx >= 0) createdIds.splice(idx, 1);

  const afterDelRes = await apiFetch(`${baseUrl}/api/trees/CGP02/graph`);
  const afterDel = (await afterDelRes.json()) as {
    data: {
      members: { maThanhVien: string }[];
      links: { source: string; target: string }[];
      stats: { total: number };
    };
  };
  assert.equal(afterDel.data.stats.total, cgp02Body.data.stats.total);
  assert.ok(!afterDel.data.members.some((m) => m.maThanhVien === memberId));
  assert.ok(!afterDel.data.links.some((l) => l.target === memberId || l.source === memberId));
});

async function withDisposablePerfTree<T>(
  options: { treeId: string; totalNodes: number; idPrefix: string },
  run: (ctx: { treeId: string; totalNodes: number }) => Promise<T>
): Promise<T> {
  let treeCreatedByRun = false;
  const createdMemberIds: string[] = [];

  try {
    await prisma.cayGiaPha.create({
      data: {
        maCayGiaPha: options.treeId,
        tenCayGiaPha: `Cây kiểm thử hiệu năng ${options.totalNodes} thành viên`,
        loaiCay: 'Chi nhánh',
        nguoiTao: 'admin',
        ngayTao: '2026-01-01',
        moTaLoiBat: '',
      },
    });
    treeCreatedByRun = true;

    const rootId = `${options.idPrefix}_000`;
    await prisma.thanhVien.create({
      data: {
        maThanhVien: rootId,
        maCayGiaPha: options.treeId,
        maThanhVienCu: null,
        maLoaiQuanHe: null,
        maCha: null,
        maMe: null,
        ngayPhatSinh: '1900-01-01',
        hoTen: 'Thủy tổ PERF 0',
        gioiTinh: 'Nam',
        ngayGioSinh: '1900-01-01T08:00',
        maQueQuan: 'QQ01',
        maNgheNghiep: 'NN01',
        diaChi: 'Hà Nội',
        doi: 1,
        trangThai: 'Đã mất',
      },
    });
    createdMemberIds.push(rootId);

    const depths = new Map<number, number>([[0, 1]]);
    const bulkRows = [];
    for (let i = 1; i < options.totalNodes; i++) {
      const parentIdx = Math.floor((i - 1) / 3);
      const doi = (depths.get(parentIdx) ?? 1) + 1;
      depths.set(i, doi);
      const parentId = `${options.idPrefix}_${String(parentIdx).padStart(3, '0')}`;
      bulkRows.push({
        maThanhVien: `${options.idPrefix}_${String(i).padStart(3, '0')}`,
        maCayGiaPha: options.treeId,
        maThanhVienCu: parentId,
        maLoaiQuanHe: 'LQH01',
        maCha: parentId,
        maMe: null,
        ngayPhatSinh: `${1900 + doi * 18}-01-01`,
        hoTen: `Thành viên PERF ${i}`,
        gioiTinh: i % 2 === 0 ? 'Nam' : 'Nữ',
        ngayGioSinh: `${1900 + doi * 18}-01-01T08:00`,
        maQueQuan: 'QQ01',
        maNgheNghiep: 'NN13',
        diaChi: '',
        doi,
        trangThai: i % 5 === 0 ? 'Đã mất' : 'Còn sống',
      });
    }
    if (bulkRows.length > 0) {
      await prisma.thanhVien.createMany({ data: bulkRows });
      for (const row of bulkRows) createdMemberIds.push(row.maThanhVien);
    }

    return await run({ treeId: options.treeId, totalNodes: options.totalNodes });
  } finally {
    if (treeCreatedByRun) {
      if (createdMemberIds.length > 0) {
        await prisma.thanhVien.deleteMany({
          where: {
            maCayGiaPha: options.treeId,
            maThanhVien: { in: createdMemberIds },
          },
        });
      }
      await prisma.cayGiaPha.deleteMany({
        where: { maCayGiaPha: options.treeId },
      });
    }
  }
}

test('GET /api/trees/:treeId/graph loads >200 nodes end-to-end from SQLite under 2 seconds', async () => {
  const token = randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
  const treeId = `CGP_PERF_${token}`;
  const idPrefix = `PERF_${token}`;
  const totalNodes = 250;

  await withDisposablePerfTree({ treeId, totalNodes, idPrefix }, async () => {
    const start = performance.now();
    const res = await apiFetch(`${baseUrl}/api/trees/${treeId}/graph`);
    const body = (await res.json()) as {
      ok: boolean;
      data: {
        members: unknown[];
        links: { type: string }[];
        stats: { total: number; generations: number };
      };
    };
    const elapsedMs = performance.now() - start;

    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.data.members.length, totalNodes);
    assert.equal(body.data.stats.total, totalNodes);
    assert.equal(body.data.links.length, totalNodes - 1);
    assert.ok(elapsedMs < 2000, `Expected end-to-end graph load < 2000ms, got ${elapsedMs.toFixed(1)}ms`);
  });

  // Confirm cleanup removed only our disposable fixture
  assert.equal(await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } }), null);
  assert.equal(await prisma.thanhVien.count({ where: { maCayGiaPha: treeId } }), 0);
});

test('perf fixture cleanup does not delete pre-existing tree or members on ID collision', async () => {
  const token = randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
  const existingTreeId = `CGP_EXISTING_${token}`;
  const existingMemberId = `EXIST_${token}_000`;
  let existingTreeCreated = false;

  try {
    await prisma.cayGiaPha.create({
      data: {
        maCayGiaPha: existingTreeId,
        tenCayGiaPha: 'Cây đã tồn tại trước đó',
        loaiCay: 'Họ Nội',
        nguoiTao: 'admin',
        ngayTao: '2025-01-01',
        moTaLoiBat: '',
      },
    });
    existingTreeCreated = true;

    await prisma.thanhVien.create({
      data: {
        maThanhVien: existingMemberId,
        maCayGiaPha: existingTreeId,
        maThanhVienCu: null,
        maLoaiQuanHe: null,
        maCha: null,
        maMe: null,
        ngayPhatSinh: '1940-01-01',
        hoTen: 'Thành viên gốc cần bảo toàn',
        gioiTinh: 'Nam',
        ngayGioSinh: '1940-01-01T08:00',
        maQueQuan: 'QQ01',
        maNgheNghiep: 'NN01',
        diaChi: 'Hà Nội',
        doi: 1,
        trangThai: 'Còn sống',
      },
    });

    await assert.rejects(
      () =>
        withDisposablePerfTree(
          { treeId: existingTreeId, totalNodes: 5, idPrefix: `COLLIDE_${token}` },
          async () => {
            assert.fail('Should not execute test callback on tree ID collision');
          }
        ),
      (err: unknown) =>
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: unknown }).code === 'P2002'
    );

    const preservedTree = await prisma.cayGiaPha.findUnique({
      where: { maCayGiaPha: existingTreeId },
    });
    const preservedMember = await prisma.thanhVien.findUnique({
      where: { maThanhVien: existingMemberId },
    });
    assert.ok(preservedTree, 'Pre-existing tree must remain intact after collision');
    assert.ok(preservedMember, 'Pre-existing member must remain intact after collision');
  } finally {
    if (existingTreeCreated) {
      await prisma.thanhVien.deleteMany({
        where: { maCayGiaPha: existingTreeId, maThanhVien: existingMemberId },
      });
      await prisma.cayGiaPha.deleteMany({
        where: { maCayGiaPha: existingTreeId },
      });
    }
  }
});

test('death route validates and atomically records an anniversary', async (t) => {
  const id = `DEATH_${randomUUID()}`;
  await prisma.thanhVien.create({ data: { maThanhVien: id, maCayGiaPha: 'CGP01', hoTen: 'Death Test', gioiTinh: 'Nam', ngayGioSinh: '1980-01-01T00:00', ngayPhatSinh: '1980-01-01', maQueQuan: 'QQ01', maNgheNghiep: 'NN01', diaChi: '', doi: 1, trangThai: 'Còn sống' } });
  t.after(async () => { await prisma.suKien.deleteMany({ where: { maNhanVatChinh: id } }); await prisma.ketThuc.deleteMany({ where: { maThanhVien: id } }); await prisma.thanhVien.delete({ where: { maThanhVien: id } }); });
  const payload = { maThanhVien: id, ngayGioMat: '2024-02-10T08:00', maNguyenNhan: 'NNM01', maDiaDiem: 'DD01', maNguoiChuTri: 'TV009', diaDiemCung: 'Nhà thờ' };
  const post = (tree: string, data: object) => apiFetch(`${baseUrl}/api/trees/${tree}/deaths`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  assert.equal((await post('CGP02', payload)).status, 404);
  assert.equal((await post('CGP01', { ...payload, ngayGioMat: '1970-01-01T00:00' })).status, 400);
  assert.equal((await post('CGP01', { ...payload, ngayGioMat: '2999-01-01T00:00' })).status, 400);
  assert.equal((await post('CGP01', { ...payload, maNguyenNhan: 'missing' })).status, 400);
  assert.equal((await prisma.thanhVien.findUniqueOrThrow({ where: { maThanhVien: id } })).trangThai, 'Còn sống');
  assert.equal(await prisma.ketThuc.count({ where: { maThanhVien: id } }), 0);
  assert.equal(await prisma.suKien.count({ where: { maNhanVatChinh: id } }), 0);
  const trigger = 'ROLLBACK_' + randomUUID().replaceAll('-', '');
  await prisma.$executeRawUnsafe(`CREATE TRIGGER "${trigger}" BEFORE INSERT ON SUKIEN WHEN NEW.maNhanVatChinh = '${id}' BEGIN SELECT RAISE(ABORT, 'forced rollback'); END`);
  t.after(async () => { await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${trigger}"`); });
  assert.equal((await post('CGP01', payload)).status, 409);
  assert.equal((await prisma.thanhVien.findUniqueOrThrow({ where: { maThanhVien: id } })).trangThai, 'Còn sống');
  assert.equal(await prisma.ketThuc.count({ where: { maThanhVien: id } }), 0);
  assert.equal(await prisma.suKien.count({ where: { maNhanVatChinh: id } }), 0);
  await prisma.$executeRawUnsafe(`DROP TRIGGER "${trigger}"`);
  const results = await Promise.all([post('CGP01', payload), post('CGP01', payload)]); assert.equal(results.filter((r) => r.status === 201).length, 1); assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status >= 400));
  assert.equal((await prisma.thanhVien.findUniqueOrThrow({ where: { maThanhVien: id } })).trangThai, 'Đã mất');
  const death = await prisma.ketThuc.findUniqueOrThrow({ where: { maThanhVien: id } });
  const events = await prisma.suKien.findMany({ where: { maKetThuc: death.maKetThuc } });
  assert.equal(events.length, 1);
  assert.equal(events[0].loaiSuKien, 'Giỗ');
  assert.equal(events[0].ngayAmLich, 1);
  assert.equal(events[0].thangAmLich, 1);
  const list = await apiFetch(`${baseUrl}/api/trees/CGP01/deaths`).then((res) => res.json());
  assert.ok(list.data.some((row: { maThanhVien: string; suKien: unknown[] }) => row.maThanhVien === id && row.suKien.length === 1));
  const other = await apiFetch(`${baseUrl}/api/trees/CGP02/deaths`).then((res) => res.json());
  assert.equal(other.data.some((row: { maThanhVien: string }) => row.maThanhVien === id), false);
  assert.equal((await apiFetch(`${baseUrl}/api/trees/NOT_FOUND/deaths`)).status, 404);
  assert.equal((await post('CGP01', payload)).status, 409);
  const catalogsResponse = await apiFetch(`${baseUrl}/api/settings/death-catalogs`);
  assert.equal(catalogsResponse.status, 200);
  const catalogs = await catalogsResponse.json();
  assert.deepEqual(catalogs.data.nguyenNhanMat, await prisma.nguyenNhanMat.findMany({ orderBy: { tenNguyenNhan: 'asc' } }));
  assert.deepEqual(catalogs.data.diaDiemMaiTang, await prisma.diaDiemMaiTang.findMany({ orderBy: { tenDiaDiem: 'asc' } }));

})

test('achievement CRUD enforces tree, type and birth date', async (t) => {
  const id = 'ACH_' + randomUUID();
  await prisma.thanhVien.create({ data: { maThanhVien: id, maCayGiaPha: 'CGP01', hoTen: 'Achievement Test', gioiTinh: 'Nam', ngayGioSinh: '1980-01-01T00:00', ngayPhatSinh: '1980-01-01', maQueQuan: 'QQ01', maNgheNghiep: 'NN01', diaChi: '', doi: 1, trangThai: 'Còn sống' } });
  t.after(async () => { await prisma.ghiNhanThanhTich.deleteMany({ where: { maThanhVien: id } }); await prisma.thanhVien.delete({ where: { maThanhVien: id } }); });
  const types = await prisma.loaiThanhTich.findMany();
  assert.ok(types.length > 0);
  const payload = { maThanhVien: id, maLoaiThanhTich: types[0].maLoaiThanhTich, ngayPhatSinh: '2000-01-01', noiDungThanhTich: 'Test' };
  const endpoint = (treeKey: string, suffix = '') => baseUrl + '/api/trees/' + treeKey + '/achievements' + suffix;
  const send = (treeKey: string, verb: string, bodyData: object, suffix = '') => apiFetch(endpoint(treeKey, suffix), { method: verb, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(bodyData) });
  assert.equal((await send('CGP02', 'POST', payload)).status, 404);
  assert.equal((await send('CGP01', 'POST', { ...payload, maLoaiThanhTich: 'missing' })).status, 400);
  assert.equal((await send('CGP01', 'POST', { ...payload, ngayPhatSinh: '1979-12-31' })).status, 400);
  assert.equal((await send('CGP01', 'POST', { ...payload, ngayPhatSinh: '2024-02-30' })).status, 400);
  assert.equal(await prisma.ghiNhanThanhTich.count({ where: { maThanhVien: id } }), 0);
  const createdResponse = await send('CGP01', 'POST', payload);
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.equal(created.data.loaiThanhTich.dinhMucKhenThuong, types[0].dinhMucKhenThuong);
  const recordId = created.data.maGhiNhan;
  const list = await apiFetch(endpoint('CGP01')).then((response) => response.json());
  assert.ok(list.data.some((row: { maGhiNhan: string }) => row.maGhiNhan === recordId));
  const other = await apiFetch(endpoint('CGP02')).then((response) => response.json());
  assert.equal(other.data.some((row: { maGhiNhan: string }) => row.maGhiNhan === recordId), false);
  assert.equal((await apiFetch(endpoint('NOT_FOUND'))).status, 404);
  assert.equal((await send('CGP02', 'PUT', payload, '/' + recordId)).status, 404);
  assert.equal((await send('CGP01', 'PUT', { ...payload, ngayPhatSinh: '1979-12-31' }, '/' + recordId)).status, 400);
  const updatedResponse = await send('CGP01', 'PUT', { ...payload, noiDungThanhTich: 'Updated' }, '/' + recordId);
  assert.equal(updatedResponse.status, 200);
  assert.equal((await updatedResponse.json()).data.noiDungThanhTich, 'Updated');
  assert.equal((await apiFetch(endpoint('CGP02', '/' + recordId), { method: 'DELETE' })).status, 404);
  assert.equal((await apiFetch(endpoint('CGP01', '/' + recordId), { method: 'DELETE' })).status, 200);
  assert.equal((await apiFetch(endpoint('CGP01', '/' + recordId), { method: 'DELETE' })).status, 404);
  assert.equal(await prisma.ghiNhanThanhTich.count({ where: { maThanhVien: id } }), 0);
  const catalog = await apiFetch(baseUrl + '/api/settings/achievement-types').then((response) => response.json());
  assert.deepEqual(catalog.data, await prisma.loaiThanhTich.findMany({ orderBy: { tenLoaiThanhTich: 'asc' } }));

});

test('GET /api/trees/CGP01/members/all returns raw list and write routes enforce RBAC', async () => {
  assert.equal((await apiFetch(`${baseUrl}/api/trees/CGP01/members/all`, undefined, null)).status, 401);
  const rawRes = await apiFetch(`${baseUrl}/api/trees/CGP01/members/all`);
  assert.equal(rawRes.status, 200);
  const rawBody = (await rawRes.json()) as { ok: boolean; data: { maThanhVien: string }[] };
  assert.equal(rawBody.ok, true);
  assert.ok(Array.isArray(rawBody.data));
  assert.equal(rawBody.data.length, await prisma.thanhVien.count({ where: { maCayGiaPha: 'CGP01' } }));

  const memberPostRes = await apiFetch(
    `${baseUrl}/api/trees/CGP01/members`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hoTen: 'Bị Chặn',
        gioiTinh: 'Nam',
        ngayGioSinh: '2015-05-10T08:30',
        ngayPhatSinh: '2015-05-10',
        maQueQuan: 'QQ01',
        maNgheNghiep: 'NN13',
      }),
    },
    memberToken
  );
  assert.equal(memberPostRes.status, 403);

  const deathPostRes = await apiFetch(
    `${baseUrl}/api/trees/CGP01/deaths`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        maThanhVien: 'TV015',
        ngayGioMat: '2024-02-10T08:00',
        maNguyenNhan: 'NNM01',
        maDiaDiem: 'DD01',
        maNguoiChuTri: 'TV001',
        diaDiemCung: 'Nhà thờ',
      }),
    },
    memberToken
  );
  assert.equal(deathPostRes.status, 403);
});