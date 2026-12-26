import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import {
  getNextAnniversaryInfo as backendNextAnniversary,
  parseIsoToLocalDate,
  solarDateForLunarInYear,
  solarIsoToLunar,
} from '../src/utils/lunar.js';
import {
  getNextAnniversaryInfo as frontendNextAnniversary,
  solarIsoToLunar as frontendSolarIsoToLunar,
} from '../../src/utils/lunar.js';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;
let adminToken = '';
let memberToken = '';
let guestToken = '';

before(async () => {
  ctx = await createIsolatedTestServer('events');
  adminToken = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  memberToken = (await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456')).token;
  const guestRes = await fetch(`${ctx.baseUrl}/api/auth/guest`, { method: 'POST' });
  guestToken = ((await guestRes.json()) as any).data.token as string;
});

after(async () => {
  await ctx.close();
});

test('Lunar calendar conversion matches frontend utility including year-boundary anniversaries', () => {
  const kt01 = solarIsoToLunar('1998-12-09');
  assert.deepEqual(kt01, frontendSolarIsoToLunar('1998-12-09'));
  assert.equal(kt01?.day, 21);
  assert.equal(kt01?.month, 10);

  const tet4 = solarIsoToLunar('2026-02-20');
  assert.deepEqual(tet4, frontendSolarIsoToLunar('2026-02-20'));
  assert.equal(tet4?.day, 4);
  assert.equal(tet4?.month, 1);

  // Early January check for 15/12 ÂL (must resolve to upcoming month 12 of previous lunar year, ~days away, not next year!)
  const janRef = parseIsoToLocalDate('2026-01-25');
  const beNext = backendNextAnniversary(15, 12, janRef);
  const feNext = frontendNextAnniversary(15, 12, janRef);
  assert.deepEqual(beNext, feNext);
  assert.ok(beNext.daysRemaining >= 0 && beNext.daysRemaining <= 30);
});

test('GET /api/trees/:treeId/events respects RBAC, filters, and 404 for unknown tree', async () => {
  assert.equal(
    (
      await fetch(`${ctx.baseUrl}/api/trees/CGP01/events`, {
        headers: { Authorization: `Bearer ${guestToken}` },
      })
    ).status,
    403
  );

  assert.equal(
    (
      await fetch(`${ctx.baseUrl}/api/trees/UNKNOWN/events`, {
        headers: { Authorization: `Bearer ${memberToken}` },
      })
    ).status,
    404
  );

  const res = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events?year=2026&loaiSuKien=Gi%E1%BB%97`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as any;
  assert.equal(body.ok, true);
  assert.equal(body.data.events.length, 3);
  for (const ev of body.data.events) {
    assert.equal(ev.loaiSuKien, 'Giỗ');
    assert.ok(ev.displaySolarDate);
    assert.ok(ev.nextAnniversary);
  }

  const month10 = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events?year=2026&thangAmLich=10`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  const month10Body = (await month10.json()) as any;
  assert.equal(month10Body.data.events.length, 2); // SK001 (21/10) and SK003 (24/10)
});

test('GET /api/trees/:treeId/events/upcoming reacts live to THAMSO.SoNgayNhacGioTruoc and MOCTUOIMUNGTHO', async () => {
  // Find exact solar date of SK001 (21/10 ÂL) in 2026 and test 5 days prior
  const sk001Solar = solarDateForLunarInYear(21, 10, 2026);
  const sk001Date = parseIsoToLocalDate(sk001Solar);
  const fiveDaysBefore = new Date(sk001Date.getTime() - 5 * 86400000);
  const asOfIso = `${fiveDaysBefore.getFullYear()}-${String(fiveDaysBefore.getMonth() + 1).padStart(2, '0')}-${String(fiveDaysBefore.getDate()).padStart(2, '0')}`;

  // Default SoNgayNhacGioTruoc = 7 -> SK001 appears
  const res7 = await fetch(
    `${ctx.baseUrl}/api/trees/CGP01/events/upcoming?year=2026&asOf=${asOfIso}`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  assert.equal(res7.status, 200);
  const body7 = (await res7.json()) as any;
  assert.equal(body7.data.soNgayNhacGioTruoc, 7);
  assert.ok(body7.data.upcomingAnniversaries.some((e: any) => e.maSuKien === 'SK001'));

  // Lower SoNgayNhacGioTruoc to 3 -> SK001 (5 days away) disappears
  await ctx.prisma.thamSo.update({
    where: { tenThamSo: 'SoNgayNhacGioTruoc' },
    data: { giaTri: 3 },
  });
  const res3 = await fetch(
    `${ctx.baseUrl}/api/trees/CGP01/events/upcoming?year=2026&asOf=${asOfIso}`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const body3 = (await res3.json()) as any;
  assert.equal(body3.data.soNgayNhacGioTruoc, 3);
  assert.equal(body3.data.upcomingAnniversaries.some((e: any) => e.maSuKien === 'SK001'), false);

  // Raise SoNgayNhacGioTruoc to 10 -> SK001 and SK003 both appear
  await ctx.prisma.thamSo.update({
    where: { tenThamSo: 'SoNgayNhacGioTruoc' },
    data: { giaTri: 10 },
  });
  const res10 = await fetch(
    `${ctx.baseUrl}/api/trees/CGP01/events/upcoming?year=2026&asOf=${asOfIso}`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const body10 = (await res10.json()) as any;
  assert.equal(body10.data.soNgayNhacGioTruoc, 10);
  assert.ok(body10.data.upcomingAnniversaries.some((e: any) => e.maSuKien === 'SK001'));
  assert.ok(body10.data.upcomingAnniversaries.some((e: any) => e.maSuKien === 'SK003'));

  // Verify longevity candidates in 2026: TV003 (1946 -> 80), TV004 (1956 -> 70), TV006 (1956 -> 70); deceased excluded
  const candIds = body10.data.longevityCandidates.map((c: any) => c.member.maThanhVien);
  assert.ok(candIds.includes('TV003'));
  assert.ok(candIds.includes('TV004'));
  assert.ok(candIds.includes('TV006'));
  assert.equal(candIds.includes('TV001'), false);
  assert.equal(candIds.includes('TV005'), false);

  // Add new milestone 72 tuổi -> TV007 (born 1954) immediately detected in 2026
  await ctx.prisma.mocTuoiMungTho.create({
    data: { maMocTuoi: 'MT99', tuoiMungTho: 72, danhHieuMungTho: 'Mừng thọ 72 tuổi (Test)' },
  });
  const resMilestone = await fetch(
    `${ctx.baseUrl}/api/trees/CGP01/events/upcoming?year=2026&asOf=${asOfIso}`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const bodyMilestone = (await resMilestone.json()) as any;
  assert.ok(
    bodyMilestone.data.longevityCandidates.some((c: any) => c.member.maThanhVien === 'TV007')
  );

  // Scan longevity creates the missing events of a coming year and is idempotent on second run
  const scan = async (year: number) => {
    const res = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events/scan-longevity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ year }),
    });
    assert.equal(res.status, 200);
    return (await res.json()) as any;
  };
  const nextYear = new Date().getFullYear() + 1;
  await ctx.prisma.thanhVien.update({
    where: { maThanhVien: 'TV007' },
    data: { ngayGioSinh: `${nextYear - 70}-10-03T04:50` },
  });
  const nextYearRes = await fetch(
    `${ctx.baseUrl}/api/trees/CGP01/events/upcoming?year=${nextYear}`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const missing = ((await nextYearRes.json()) as any).data.longevityCandidates.filter(
    (c: any) => !c.hasEvent
  );
  assert.ok(missing.some((c: any) => c.member.maThanhVien === 'TV007'));
  assert.equal((await scan(nextYear)).data.createdCount, missing.length);
  assert.equal((await scan(nextYear)).data.createdCount, 0);

  // Ngày mùng 4 Tết đã qua thì không tạo lễ trong quá khứ và nói rõ lý do
  const past = await scan(2025);
  assert.equal(past.data.createdCount, 0);
  if (past.data.missedCount > 0) assert.match(past.message, /01\/02\/2025.*đã qua/);
});

test('POST/PUT/DELETE events enforce validation, death-linked protection, and write RBAC', async () => {
  // Member cannot create, update, or delete events
  const memberCreate = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({
      tenSuKien: 'Test',
      loaiSuKien: 'Sự kiện vui',
      maNhanVatChinh: 'TV009',
      maNguoiChuTri: 'TV012',
      ngayDienRa: '2026-09-02',
    }),
  });
  assert.equal(memberCreate.status, 403);

  // Admin creates event -> lunar auto-calculated
  const createRes = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      tenSuKien: 'Họp mặt cuối năm Chi Đông Ngạc',
      loaiSuKien: 'Sự kiện vui',
      maNhanVatChinh: 'TV009',
      maNguoiChuTri: 'TV012',
      ngayDienRa: '2099-01-24',
      diaDiem: 'Từ đường Đông Ngạc',
    }),
  });
  assert.equal(createRes.status, 201);
  const created = ((await createRes.json()) as any).data;
  assert.equal(created.ngayAmLich, 4);
  assert.equal(created.thangAmLich, 1);

  // Update host & location
  const updateRes = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events/${created.maSuKien}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      maNguoiChuTri: 'TV015',
      diaDiem: 'Nhà văn hóa Đông Ngạc',
    }),
  });
  assert.equal(updateRes.status, 200);
  const updated = ((await updateRes.json()) as any).data;
  assert.equal(updated.maNguoiChuTri, 'TV015');
  assert.equal(updated.diaDiem, 'Nhà văn hóa Đông Ngạc');

  // Cannot delete death-linked Giỗ event SK001
  const delGio = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events/SK001`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(delGio.status, 409);

  // Delete custom event succeeds
  const delCustom = await fetch(`${ctx.baseUrl}/api/trees/CGP01/events/${created.maSuKien}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(delCustom.status, 200);
});
