import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { firstAnniversaryAfterDeath, solarIsoToLunar } from '../src/utils/lunar.js';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

let ctx: TestServerContext;
let admin = '';
let member = '';

type Reply = { status: number; ok: boolean; message: string; data: any };

async function call(method: string, url: string, body?: unknown, token = admin): Promise<Reply> {
  const res = await fetch(`${ctx.baseUrl}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, ...((await res.json()) as Omit<Reply, 'status'>) };
}

function assertFieldError(reply: Reply, status: number, field: string, pattern: RegExp) {
  assert.equal(reply.status, status, reply.message);
  assert.match(reply.data.fieldErrors[field]?.[0] ?? '', pattern);
}

const isoDay = (offset: number) =>
  new Date(Date.now() + 7 * 3600_000 + offset * 86400_000).toISOString().slice(0, 10);
const today = isoDay(0);
const TREE = '/trees/CGP01';
const FUND = `${TREE}/fund`;
const QUOTA = 2_000_000;
const deathOf = (maThanhVien: string, ngayGioMat: string, maNguoiChuTri: string) => ({
  maThanhVien,
  ngayGioMat,
  maNguyenNhan: 'NNM01',
  maDiaDiem: 'DD01',
  maNguoiChuTri,
  diaDiemCung: '',
});

before(async () => {
  ctx = await createIsolatedTestServer('consistency');
  admin = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  member = (await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456')).token;
});

after(() => ctx.close());

test('G02: lịch sự kiện của một năm chỉ có sự kiện và lễ giỗ diễn ra trong năm đó', async () => {
  const eventsOf = async (year: number) =>
    (await call('GET', `${TREE}/events?year=${year}`)).data.events as any[];
  for (const year of [2025, 2026, 2027]) {
    const events = await eventsOf(year);
    assert.ok(events.every((ev) => ev.displaySolarDate.startsWith(`${year}-`)));
    assert.equal(events.filter((ev) => ev.loaiSuKien === 'Giỗ').length, 3);
    assert.equal(
      events.some((ev) => ev.maSuKien === 'SK005'),
      year === 2026
    );
  }
  // Trước năm mất thì chưa có giỗ: TV005 mất 30/11/2018
  assert.equal(
    (await eventsOf(2018)).some((ev) => ev.maSuKien === 'SK003'),
    false
  );
  assert.equal(
    (await eventsOf(2019)).some((ev) => ev.maSuKien === 'SK003'),
    true
  );
});

test('G19: lễ giỗ đầu vào năm âm lịch sau, không phải chính ngày mất', async () => {
  const deathDay = isoDay(-14);
  const lunar = solarIsoToLunar(deathDay)!;
  const first = firstAnniversaryAfterDeath(lunar.day, lunar.month, deathDay);
  assert.ok(first > isoDay(300));

  const created = await call(
    'POST',
    `${TREE}/deaths`,
    deathOf('TV017', `${deathDay}T08:00`, 'TV012')
  );
  assert.equal(created.status, 201, created.message);
  assert.equal(created.data.event.ngayDienRa, first);
  const events = (await call('GET', `${TREE}/events?year=${deathDay.slice(0, 4)}`)).data.events;
  assert.equal(
    events.some((ev: any) => ev.maNhanVatChinh === 'TV017'),
    first.startsWith(deathDay.slice(0, 4))
  );
  const nextYear = (await call('GET', `${TREE}/events?year=${first.slice(0, 4)}`)).data.events;
  const anniversary = nextYear.find((ev: any) => ev.maNhanVatChinh === 'TV017');
  assert.equal(anniversary.nextAnniversary.solarIso, first);
  assert.equal(
    (await call('DELETE', `${TREE}/deaths/${created.data.death.maKetThuc}`)).status,
    200
  );
});

test('G07, G03: tổng phúng viếng một người không quá định mức; còn phiếu thì không xóa hồ sơ kết thúc', async () => {
  const day = isoDay(-3);
  const death = await call('POST', `${TREE}/deaths`, deathOf('TV017', `${day}T08:00`, 'TV012'));
  const deathUrl = `${TREE}/deaths/${death.data.death.maKetThuc}`;
  const condolence = { memberId: 'TV017', reasonId: 'LTC05', date: today, amount: 1_500_000 };

  const first = await call('POST', `${FUND}/disbursements`, condolence);
  assert.equal(first.status, 201, first.message);
  const id = first.data.maPhieuChi;
  assertFieldError(
    await call('POST', `${FUND}/disbursements`, { ...condolence, amount: 500_001 }),
    400,
    'amount',
    new RegExp(`Đã chi .* 1\\.500\\.000 đ \\(phiếu ${id}\\).*chỉ còn chi được 500\\.000 đ`)
  );
  const second = await call('POST', `${FUND}/disbursements`, { ...condolence, amount: 500_000 });
  assert.equal(second.status, 201);
  assertFieldError(
    await call('POST', `${FUND}/disbursements`, { ...condolence, amount: 1 }),
    400,
    'amount',
    /không còn chi thêm được/
  );
  // Sửa phiếu: số cũ của chính phiếu đó không bị tính hai lần
  const url = `${FUND}/disbursements/${id}`;
  assert.equal((await call('PUT', url, { ...condolence, note: 'Sửa ghi chú' })).status, 200);
  assertFieldError(
    await call('PUT', url, { ...condolence, amount: 1_500_001 }),
    400,
    'amount',
    /1\.500\.000 đ/
  );

  const blocked = await call('DELETE', deathUrl);
  assert.equal(blocked.status, 409);
  assert.match(blocked.message, new RegExp(id));
  assert.match(blocked.message, new RegExp(second.data.maPhieuChi));
  for (const voucher of [id, second.data.maPhieuChi]) {
    assert.equal((await call('DELETE', `${FUND}/disbursements/${voucher}`)).status, 200);
  }
  assert.equal((await call('DELETE', deathUrl)).status, 200);
});

test('H01: phiếu thăm hỏi lúc còn sống không tính là phúng viếng', async () => {
  const visit = { memberId: 'TV017', reasonId: 'LTC05', date: isoDay(-10), amount: 2_000_000 };
  const before = await call('POST', `${FUND}/disbursements`, visit);
  assert.equal(before.status, 201, before.message);
  const death = await call(
    'POST',
    `${TREE}/deaths`,
    deathOf('TV017', `${isoDay(-5)}T08:00`, 'TV012')
  );
  assert.equal(death.status, 201, death.message);
  const deathUrl = `${TREE}/deaths/${death.data.death.maKetThuc}`;
  const { maThanhVien: _member, ...details } = deathOf('TV017', `${isoDay(-2)}T08:00`, 'TV012');

  const condolence = await call('POST', `${FUND}/disbursements`, { ...visit, date: isoDay(-4) });
  assert.equal(condolence.status, 201, condolence.message);
  assertFieldError(
    await call('PUT', deathUrl, details),
    400,
    'ngayGioMat',
    new RegExp(condolence.data.maPhieuChi)
  );
  const blocked = await call('DELETE', deathUrl);
  assert.equal(blocked.status, 409);
  assert.doesNotMatch(blocked.message, new RegExp(before.data.maPhieuChi));

  for (const row of [condolence, before]) {
    const url = `${FUND}/disbursements/${row.data.maPhieuChi}`;
    if (row === before) assert.equal((await call('DELETE', deathUrl)).status, 200);
    assert.equal((await call('DELETE', url)).status, 200);
  }
});

test('G17: định mức bằng 0 thì báo không chi được; phiếu cũ vẫn sửa được ghi chú', async () => {
  const condolence = { memberId: 'TV005', reasonId: 'LTC05', date: today, amount: 1000 };
  const old = await call('POST', `${FUND}/disbursements`, condolence);
  assert.equal(old.status, 201, old.message);
  const setQuota = (giaTri: number) =>
    ctx.prisma.thamSo.update({ where: { tenThamSo: 'DinhMucPhungVieng' }, data: { giaTri } });
  await setQuota(0);
  assertFieldError(
    await call('POST', `${FUND}/disbursements`, condolence),
    400,
    'amount',
    /hiện là 0 đ nên không chi được/
  );
  const url = `${FUND}/disbursements/${old.data.maPhieuChi}`;
  assert.equal((await call('PUT', url, { ...condolence, note: 'Sửa sau' })).status, 200);
  assertFieldError(await call('PUT', url, { ...condolence, amount: 1001 }), 400, 'amount', /0 đ/);
  await setQuota(QUOTA);
  assert.equal((await call('DELETE', url)).status, 200);
});

test('G14: sửa phiếu quỹ theo đúng các ràng buộc khi lập, mã phiếu và thủ quỹ giữ nguyên', async () => {
  const receipt = {
    memberId: 'TV012',
    reasonId: 'LTC01',
    date: today,
    amount: 700_000,
    note: 'Lần 1',
  };
  const created = (await call('POST', `${FUND}/receipts`, receipt)).data;
  const url = `${FUND}/receipts/${created.maPhieuThu}`;
  const edited = await call('PUT', url, { ...receipt, amount: 650_000, note: 'Lần 2' });
  assert.equal(edited.status, 200, edited.message);
  assert.deepEqual(edited.data, { ...created, soTienThu: 650_000, ghiChu: 'Lần 2' });
  assertFieldError(
    await call('PUT', url, { ...receipt, date: isoDay(1) }),
    400,
    'date',
    /tương lai/
  );
  assertFieldError(
    await call('PUT', url, { ...receipt, reasonId: 'LTC06' }),
    400,
    'reasonId',
    /Thu/
  );
  assert.equal((await call('PUT', url, receipt, member)).status, 403);
  assert.equal((await call('PUT', `${FUND}/receipts/PT999`, receipt)).status, 404);

  // Khoản chi dựa vào phiếu thu thì không giảm tiền hoặc dời ngày thu được nữa
  const { balance } = (await call('GET', `${FUND}/summary`)).data;
  const spend = { memberId: 'TV012', reasonId: 'LTC06', date: today, amount: balance };
  const spent = await call('POST', `${FUND}/disbursements`, spend);
  assert.equal(spent.status, 201, spent.message);
  const spentUrl = `${FUND}/disbursements/${spent.data.maPhieuChi}`;
  assertFieldError(
    await call('PUT', url, { ...receipt, amount: 649_999 }),
    409,
    'amount',
    /thiếu 1 đ/
  );
  assertFieldError(
    await call('PUT', spentUrl, { ...spend, amount: balance + 1 }),
    409,
    'amount',
    /tồn quỹ/
  );
  assert.equal(
    (await call('PUT', spentUrl, { ...spend, amount: balance - 5 })).data.soTienChi,
    balance - 5
  );
  assert.equal((await call('DELETE', spentUrl)).status, 200);
  assert.equal((await call('DELETE', url)).status, 200);

  // Khen thưởng: giữ được thành tích của chính phiếu, không lấy thành tích phiếu khác đã thưởng
  const rewards = await ctx.prisma.phieuChiQuy.findMany({ where: { maGhiNhan: { not: null } } });
  const [first, second] = rewards;
  const asInput = (row: (typeof rewards)[number]) => ({
    memberId: row.maThanhVienNhan,
    reasonId: row.maLoaiThuChi,
    date: row.ngayChi,
    amount: Number(row.soTienChi),
    achievementId: row.maGhiNhan,
  });
  const rewardUrl = `${FUND}/disbursements/${first.maPhieuChi}`;
  const kept = await call('PUT', rewardUrl, { ...asInput(first), note: 'Trao tại lễ họp họ' });
  assert.equal(kept.status, 200, kept.message);
  assert.equal(kept.data.ghiChu, 'Trao tại lễ họp họ');
  assertFieldError(
    await call('PUT', rewardUrl, {
      ...asInput(first),
      memberId: second.maThanhVienNhan,
      achievementId: second.maGhiNhan,
    }),
    409,
    'achievementId',
    new RegExp(second.maPhieuChi)
  );
});

test('G08: không ghi hai lần cùng một thành tích', async () => {
  const input = {
    maThanhVien: 'TV015',
    maLoaiThanhTich: 'LTT01',
    ngayPhatSinh: '2024-06-01',
    noiDungThanhTich: 'Học sinh giỏi cấp thành phố',
  };
  const url = `${TREE}/achievements`;
  const first = (await call('POST', url, input)).data.maGhiNhan;
  assertFieldError(
    await call('POST', url, { ...input, noiDungThanhTich: '  học sinh  giỏi cấp thành phố' }),
    409,
    'noiDungThanhTich',
    new RegExp(first)
  );
  const other = await call('POST', url, { ...input, noiDungThanhTich: 'Giải nhì môn Toán' });
  assert.equal(other.status, 201);
  assert.equal((await call('PUT', `${url}/${first}`, input)).status, 200, 'Lưu lại chính nó');
  assertFieldError(
    await call('PUT', `${url}/${other.data.maGhiNhan}`, input),
    409,
    'noiDungThanhTich',
    /đã được ghi nhận/
  );
  await call('DELETE', `${url}/${first}`);
  await call('DELETE', `${url}/${other.data.maGhiNhan}`);
});

test('G09: ghi nhận kết thúc thì chuyển người chủ trì, gỡ lễ mừng thọ sau ngày mất và báo rõ', async () => {
  const upcoming = await call('POST', `${TREE}/events`, {
    tenSuKien: 'Họp mặt đầu xuân',
    loaiSuKien: 'Sự kiện vui',
    maNhanVatChinh: 'TV009',
    maNguoiChuTri: 'TV012',
    ngayDienRa: isoDay(40),
    diaDiem: 'Từ đường',
  });
  assert.equal(upcoming.status, 201, upcoming.message);
  const death = await call(
    'POST',
    `${TREE}/deaths`,
    deathOf('TV012', `${isoDay(-1)}T08:00`, 'TV009')
  );
  assert.equal(death.status, 201, death.message);
  assert.match(
    death.message,
    /Nguyễn Minh An thay Nguyễn Quốc Bảo chủ trì 2 sự kiện: .*Lễ giỗ Ông Nguyễn Văn Thứ.*Họp mặt đầu xuân/
  );
  const hostOf = async (id: string) =>
    (await ctx.prisma.suKien.findUniqueOrThrow({ where: { maSuKien: id } })).maNguoiChuTri;
  assert.equal(await hostOf('SK003'), 'TV009');
  assert.equal(await hostOf(upcoming.data.maSuKien), 'TV009');
  if (isoDay(-1) > '2026-09-02')
    assert.equal(await hostOf('SK005'), 'TV012', 'Việc đã qua giữ nguyên');

  const later = await call(
    'POST',
    '/trees/CGP02/deaths',
    deathOf('TV020', '2026-01-01T08:00', 'TV021')
  );
  assert.equal(later.status, 201, later.message);
  assert.match(later.message, /Đã gỡ lễ mừng thọ sau ngày mất: "Lễ Mừng Thượng thọ/);
  assert.equal(await ctx.prisma.suKien.count({ where: { maSuKien: 'SK007' } }), 0);

  const event = {
    tenSuKien: 'Thử',
    loaiSuKien: 'Mừng thọ',
    maNhanVatChinh: 'TV020',
    maNguoiChuTri: 'TV021',
    ngayDienRa: '2036-02-01',
    diaDiem: '',
  };
  assertFieldError(
    await call('POST', '/trees/CGP02/events', event),
    400,
    'maNhanVatChinh',
    /đã mất/
  );
  assertFieldError(
    await call('PUT', `${TREE}/events/${upcoming.data.maSuKien}`, { maNguoiChuTri: 'TV012' }),
    400,
    'maNguoiChuTri',
    /còn sống/
  );
});
