import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import {
  createIsolatedTestServer,
  loginForToken,
  type TestServerContext,
} from './helpers/testDb.js';

const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qlcgp-backups-'));
process.env.BACKUP_DIR = backupDir;

let ctx: TestServerContext;
let admin = '';
let editor = '';
let member = '';
let guest = '';

type Reply = { status: number; ok: boolean; message: string; data: any };

async function call(method: string, url: string, token: string, body?: unknown): Promise<Reply> {
  const res = await fetch(`${ctx.baseUrl}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, ...((await res.json()) as Omit<Reply, 'status'>) };
}

const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

before(async () => {
  ctx = await createIsolatedTestServer('requirements');
  admin = (await loginForToken(ctx.baseUrl, 'admin', '123456')).token;
  editor = (await loginForToken(ctx.baseUrl, 'thuquy_lan', '123456')).token;
  member = (await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456')).token;
  guest = (await loginForToken(ctx.baseUrl, 'khach_xem', '123456')).token;
});

after(async () => {
  await ctx.close();
  fs.rmSync(backupDir, { recursive: true, force: true });
});

test('Số tiền lớn: phiếu 3 tỷ lưu và đọc lại được, vượt trần bị từ chối', async () => {
  const base = { memberId: 'TV015', reasonId: 'LTC01', date: today };
  const created = await call('POST', '/trees/CGP01/fund/receipts', admin, { ...base, amount: 3_000_000_000 });
  assert.equal(created.status, 201);
  assert.equal(created.data.soTienThu, 3_000_000_000);

  const list = await call('GET', '/trees/CGP01/fund/receipts', admin);
  assert.ok(list.data.some((row: any) => row.soTienThu === 3_000_000_000));
  for (const url of ['/bootstrap', '/backup/export', '/trees/CGP01/fund/summary', '/trees/CGP01/summary', '/trees/CGP01/export']) {
    assert.equal((await call('GET', url, admin)).status, 200, url);
  }
  assert.equal((await call('POST', '/trees/CGP01/fund/receipts', admin, { ...base, amount: 1e12 })).status, 400);
  assert.equal((await call('DELETE', `/trees/CGP01/fund/receipts/${created.data.maPhieuThu}`, admin)).status, 200);
});

test('Danh mục: không xóa loại quan hệ gốc hoặc mục đang dùng, không đổi bản chất quan hệ', async () => {
  for (const id of ['LQH01', 'LQH02']) {
    assert.equal((await call('DELETE', `/settings/catalogs/loaiQuanHe/${id}`, admin)).status, 409);
  }
  assert.equal(await ctx.prisma.thanhVien.count({ where: { maLoaiQuanHe: null, maThanhVienCu: { not: null } } }), 0);

  const url = '/settings/catalogs/loaiQuanHe';
  assert.equal((await call('POST', url, admin, { tenLoaiQuanHe: 'Hàng xóm' })).status, 400);
  assert.equal((await call('PUT', `${url}/LQH02`, admin, { tenLoaiQuanHe: 'Con đẻ' })).status, 400);
  assert.equal((await call('POST', url, admin, { tenLoaiQuanHe: ' con ' })).status, 409);

  const adopted = await call('POST', url, admin, { tenLoaiQuanHe: 'Con nuôi' });
  assert.equal(adopted.status, 201);
  const id = adopted.data.maLoaiQuanHe;
  assert.equal((await call('PUT', `${url}/${id}`, admin, { tenLoaiQuanHe: 'Vợ kế' })).status, 409);
  assert.equal((await call('DELETE', `${url}/${id}`, admin)).status, 200);

  const milestone = await ctx.prisma.suKien.findFirstOrThrow({ where: { maMocTuoi: { not: null } } });
  assert.equal((await call('DELETE', `/settings/catalogs/mocTuoiMungTho/${milestone.maMocTuoi}`, admin)).status, 409);
});

test('Quan hệ vợ chồng tự đặt được tính trong báo cáo kết hôn và tra cứu xưng hô', async () => {
  const rel = await call('POST', '/settings/catalogs/loaiQuanHe', admin, { tenLoaiQuanHe: 'Vợ kế' });
  const created = await call('POST', '/trees/CGP01/members', admin, {
    hoTen: 'Vợ Kế Thử', gioiTinh: 'Nữ', ngayGioSinh: '1992-01-01T00:00', ngayPhatSinh: '2021-03-03',
    maQueQuan: 'QQ01', maNgheNghiep: 'NN01', maThanhVienCu: 'TV015', maLoaiQuanHe: rel.data.maLoaiQuanHe,
  });
  assert.equal(created.status, 201);
  const report = await call('GET', '/trees/CGP01/reports/demographics?fromYear=2021&toYear=2021', admin);
  const expected = await ctx.prisma.thanhVien.count({
    where: {
      maCayGiaPha: 'CGP01',
      maLoaiQuanHe: { in: ['LQH02', rel.data.maLoaiQuanHe] },
      ngayPhatSinh: { startsWith: '2021' },
    },
  });
  assert.ok(expected >= 1);
  assert.equal(report.data[0].soLuongKetHon, expected);
  const kin = await call('POST', '/trees/CGP01/kinship/resolve', admin, {
    memberAId: 'TV015', memberBId: created.data.maThanhVien,
  });
  assert.equal(kin.data.relationBranch, 'Vợ/Chồng');
  assert.equal((await call('DELETE', `/members/${created.data.maThanhVien}`, admin)).status, 200);
});

test('Bootstrap chỉ trả dữ liệu tài khoản được phép xem', async () => {
  const seen = (await call('GET', '/bootstrap', guest)).data.database;
  assert.equal(Object.keys(seen).length, 23);
  assert.deepEqual([seen.phieuThuQuy, seen.phieuChiQuy, seen.suKien, seen.baoCaoTangGiam], [[], [], [], []]);
  assert.deepEqual(seen.taiKhoan.map((a: any) => a.tenDangNhap), ['khach_xem']);

  const own = (await call('GET', '/bootstrap', member)).data.database;
  assert.ok(own.phieuThuQuy.length > 0);
  assert.ok(own.phieuThuQuy.every((row: any) => row.maCayGiaPha === 'CGP01'));
  assert.deepEqual(own.taiKhoan.map((a: any) => a.tenDangNhap), ['thanhvien_hung']);

  const summary = await call('GET', '/trees/CGP01/summary', guest);
  assert.ok(summary.status === 403 || summary.data.tonQuy === undefined);
});

test('Chỉ quản lý được cây của mình; tên cây không trùng; có giới hạn số cây', async () => {
  const outsider = await call('PUT', '/trees/CGP02', editor, { tenCayGiaPha: 'Chiếm quyền', loaiCay: 'Họ Nội' });
  assert.equal(outsider.status, 403);
  assert.equal((await call('GET', '/trees/CGP02/fund/receipts', editor)).status, 403);
  assert.equal((await call('PUT', '/members/TV019', editor, { diaChi: 'x' })).status, 403);
  assert.equal((await call('PUT', '/members/TV015', editor, { diaChi: 'Hà Nội' })).status, 200);
  assert.equal((await call('DELETE', '/trees/CGP01', editor)).status, 403);

  const existing = await ctx.prisma.cayGiaPha.findUniqueOrThrow({ where: { maCayGiaPha: 'CGP01' } });
  const duplicate = await call('POST', '/trees', admin, {
    tenCayGiaPha: ` ${existing.tenCayGiaPha.toUpperCase()} `, loaiCay: 'Họ Nội',
  });
  assert.equal(duplicate.status, 409);

  await ctx.prisma.thamSo.update({ where: { tenThamSo: 'SoCayGiaPhaToiDa' }, data: { giaTri: 1 } });
  const first = await call('POST', '/trees', editor, { tenCayGiaPha: 'Cây của Lan', loaiCay: 'Chi nhánh' });
  assert.equal(first.status, 201);
  assert.equal((await call('POST', '/trees', editor, { tenCayGiaPha: 'Cây thứ hai', loaiCay: 'Chi nhánh' })).status, 409);
  const mine = (await call('GET', '/trees', editor)).data.find((t: any) => t.maCayGiaPha === first.data.maCayGiaPha);
  assert.equal(mine.quyen, 'Chủ sở hữu');
  assert.equal((await call('DELETE', `/trees/${first.data.maCayGiaPha}`, editor)).status, 200);
  await ctx.prisma.thamSo.update({ where: { tenThamSo: 'SoCayGiaPhaToiDa' }, data: { giaTri: 20 } });
});

test('YC1: cha/mẹ còn lại phải là vợ/chồng đã ghi nhận; ngày sinh không sau ngày mất hoặc thành tích', async () => {
  const father = await ctx.prisma.thanhVien.findUniqueOrThrow({ where: { maThanhVien: 'TV009' } });
  const spouses = await ctx.prisma.thanhVien.findMany({ where: { maThanhVienCu: 'TV009', maLoaiQuanHe: 'LQH02' } });
  const stranger = await ctx.prisma.thanhVien.findFirstOrThrow({
    where: { maCayGiaPha: 'CGP01', gioiTinh: 'Nữ', doi: father.doi, maThanhVien: { notIn: spouses.map((s) => s.maThanhVien) } },
  });
  const child = {
    hoTen: 'Con Thử', gioiTinh: 'Nam', ngayGioSinh: '2020-01-01T00:00', ngayPhatSinh: '2020-01-01',
    maQueQuan: 'QQ01', maNgheNghiep: 'NN01', maThanhVienCu: 'TV009', maLoaiQuanHe: 'LQH01',
  };
  const wrong = await call('POST', '/trees/CGP01/members', admin, { ...child, maChaMeConLai: stranger.maThanhVien });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.data.code, 'PARENT_NOT_SPOUSE');

  const death = await ctx.prisma.ketThuc.findFirstOrThrow({ where: { maThanhVien: 'TV001' } });
  const late = `${Number(death.ngayGioMat.slice(0, 4)) + 1}-01-01T00:00`;
  assert.equal((await call('PUT', '/members/TV001', admin, { ngayGioSinh: late })).status, 400);
});

test('YC2: thành tích cho phép bỏ trống nội dung, không nhận ngày tương lai', async () => {
  const base = { maThanhVien: 'TV015', maLoaiThanhTich: 'LTT01' };
  assert.equal((await call('POST', '/trees/CGP01/achievements', admin, { ...base, ngayPhatSinh: '2099-01-01' })).status, 400);
  const ok = await call('POST', '/trees/CGP01/achievements', admin, { ...base, ngayPhatSinh: '2024-01-01' });
  assert.equal(ok.status, 201);
  assert.equal((await call('DELETE', `/trees/CGP01/achievements/${ok.data.maGhiNhan}`, admin)).status, 200);
});

test('YC4: người chủ trì lễ giỗ phải còn sống và khác người mất, trừ khi cây không còn ai', async () => {
  const death = { maThanhVien: 'TV012', ngayGioMat: `${today}T00:00`, maNguyenNhan: 'NNM01', maDiaDiem: 'DD01' };
  for (const host of ['TV012', 'TV001']) {
    const res = await call('POST', '/trees/CGP01/deaths', admin, { ...death, maNguoiChuTri: host });
    assert.equal(res.data.code, 'INVALID_HOST');
  }
  const tree = await call('POST', '/trees', admin, { tenCayGiaPha: 'Cây một người', loaiCay: 'Họ Nội' });
  const id = tree.data.maCayGiaPha;
  const only = await call('POST', `/trees/${id}/members`, admin, {
    hoTen: 'Người Duy Nhất', gioiTinh: 'Nam', ngayGioSinh: '1950-01-01T00:00', ngayPhatSinh: '1950-01-01',
    maQueQuan: 'QQ01', maNgheNghiep: 'NN01',
  });
  const memberId = only.data.maThanhVien;
  const res = await call('POST', `/trees/${id}/deaths`, admin, { ...death, maThanhVien: memberId, maNguoiChuTri: memberId });
  assert.equal(res.status, 201);
  assert.equal((await call('DELETE', `/trees/${id}`, admin)).status, 409);
  assert.equal((await call('DELETE', `/trees/${id}/deaths/${res.data.death.maKetThuc}`, admin)).status, 200);
  assert.equal((await call('DELETE', `/members/${memberId}`, admin)).status, 200);
  assert.equal((await call('DELETE', `/trees/${id}`, admin)).status, 200);
});

test('YC7: ngày và loại sự kiện hợp lệ, mừng thọ gắn đúng mốc tuổi và được nhắc', async () => {
  const url = '/trees/CGP01/events';
  const base = { tenSuKien: 'Sự kiện thử', maNguoiChuTri: 'TV012', maNhanVatChinh: 'TV009' };
  const post = (extra: object) => call('POST', url, admin, { ...base, ...extra });
  assert.equal((await post({ loaiSuKien: 'Sự kiện vui', ngayDienRa: '2020-01-01' })).status, 400);
  assert.equal((await post({ loaiSuKien: 'Sự kiện vui', ngayDienRa: '2027-02-31' })).status, 400);
  assert.equal((await post({ loaiSuKien: 'Sự kiện vui', ngayDienRa: '2099-01-01', maNguoiChuTri: 'TV001' })).status, 400);
  assert.equal((await post({ loaiSuKien: 'Giỗ', ngayDienRa: '2099-01-01' })).status, 400);
  assert.equal((await post({ loaiSuKien: 'Mừng thọ', ngayDienRa: '2099-01-01', maNhanVatChinh: 'TV001' })).status, 400);

  const elder = await ctx.prisma.thanhVien.findUniqueOrThrow({ where: { maThanhVien: 'TV009' } });
  const birthYear = Number(elder.ngayGioSinh.slice(0, 4));
  assert.equal((await post({ loaiSuKien: 'Mừng thọ', ngayDienRa: `${birthYear + 71}-03-01` })).status, 400);
  const day = `${birthYear + 80}-03-01`;
  const ok = await post({ loaiSuKien: 'Mừng thọ', ngayDienRa: day });
  assert.equal(ok.status, 201);
  assert.equal(ok.data.mocTuoi.tuoiMungTho, 80);
  assert.equal((await post({ loaiSuKien: 'Mừng thọ', ngayDienRa: day })).status, 409);

  const upcoming = await call('GET', `${url}/upcoming?asOf=${birthYear + 80}-02-25`, admin);
  assert.ok(upcoming.data.upcomingCelebrations.some((e: any) => e.maSuKien === ok.data.maSuKien));
  assert.equal((await call('DELETE', `${url}/${ok.data.maSuKien}`, admin)).status, 200);
});

test('YC8: chi khen thưởng và phúng viếng theo định mức QĐ8, ghi đồng thời không làm âm quỹ', async () => {
  const url = '/trees/CGP01/fund/disbursements';
  const award = await ctx.prisma.ghiNhanThanhTich.findFirstOrThrow({
    where: { thanhVien: { maCayGiaPha: 'CGP01' }, loaiThanhTich: { dinhMucKhenThuong: { gt: 0 } }, phieuChiThuong: null },
    include: { loaiThanhTich: true },
  });
  const quota = award.loaiThanhTich.dinhMucKhenThuong;
  const reward = { memberId: award.maThanhVien, reasonId: 'LTC04', date: today, amount: quota };
  assert.equal((await call('POST', url, admin, reward)).data.code, 'ACHIEVEMENT_REQUIRED');
  const typed = { ...reward, achievementId: award.maGhiNhan };
  const over = await call('POST', url, admin, { ...typed, amount: quota + 1 });
  assert.equal(over.status, 400);
  assert.match(over.data.fieldErrors.amount[0], /định mức/);
  const paid = await call('POST', url, admin, typed);
  assert.equal(paid.status, 201);
  assert.equal(paid.data.maGhiNhan, award.maGhiNhan);

  const limit = (await ctx.prisma.thamSo.findUniqueOrThrow({ where: { tenThamSo: 'DinhMucPhungVieng' } })).giaTri;
  const condolence = { memberId: 'TV015', reasonId: 'LTC05', date: today, amount: limit + 1 };
  assert.equal((await call('POST', url, admin, condolence)).status, 400);

  const { balance } = (await call('GET', '/trees/CGP01/fund/summary', admin)).data;
  const half = Math.floor(balance / 2) + 1;
  const results = await Promise.all(
    Array.from({ length: 6 }, () =>
      call('POST', url, admin, { memberId: 'TV015', reasonId: 'LTC06', date: today, amount: half })
    )
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409, 409, 409]);
});

test('YC9: con của bà cô bên nội là Chú, không phải Cậu', async () => {
  const res = await call('POST', '/trees/CGP01/kinship/resolve', admin, { memberAId: 'TV015', memberBId: 'TV014' });
  assert.equal(res.status, 200);
  assert.equal(res.data.aCallsB, 'Chú');
});

test('YC11: tài khoản Thành viên phải liên kết, quyền nhập liệu có hiệu lực, Khách chỉ xem', async () => {
  const unlinked = await call('POST', '/accounts', admin, { tenDangNhap: 'chua_lien_ket', matKhau: 'secret123', maNhomQuyen: 'NQ_MEMBER' });
  assert.equal(unlinked.status, 400);

  const current: string[] = (await call('GET', '/roles/NQ_MEMBER/permissions', admin)).data.permissions;
  const achievement = { maThanhVien: 'TV015', maLoaiThanhTich: 'LTT01', ngayPhatSinh: '2024-05-05' };
  assert.equal((await call('POST', '/trees/CGP01/achievements', member, achievement)).status, 403);
  // Gắn với một thành viên thì chỉ xem; chủ cây mời quyền Sửa và người đó đồng ý thì mới ghi được
  const invite = { tenDangNhap: 'thanhvien_hung', quyen: 'Sửa', maThanhVien: 'TV015' };
  assert.equal((await call('POST', '/trees/CGP01/shares', admin, invite)).status, 201);
  assert.equal((await call('POST', '/trees/CGP01/achievements', member, achievement)).status, 403);
  assert.equal((await call('POST', '/invitations/CGP01/accept', member)).status, 200);
  await call('PUT', '/roles/NQ_MEMBER/permissions', admin, { permissions: current.filter((code) => code !== 'thanh-tich') });
  assert.equal((await call('POST', '/trees/CGP01/achievements', member, achievement)).status, 403);
  await call('PUT', '/roles/NQ_MEMBER/permissions', admin, { permissions: current });
  assert.equal((await call('POST', '/trees/CGP01/achievements', member, achievement)).status, 201);
  assert.equal((await call('POST', '/trees/CGP02/achievements', member, achievement)).status, 403);
  assert.equal((await call('DELETE', '/trees/CGP01/shares/thanhvien_hung', admin)).status, 200);

  const rejected = await call('PUT', '/roles/NQ_GUEST/permissions', admin, { permissions: ['dashboard', 'tiep-nhan'] });
  assert.equal(rejected.status, 400);
});

test('Đăng nhập sai liên tiếp bị tạm chặn', async () => {
  for (let i = 0; i < 10; i++) {
    assert.equal((await loginForToken(ctx.baseUrl, 'khong_ton_tai', 'sai')).status, 401);
  }
  assert.equal((await loginForToken(ctx.baseUrl, 'khong_ton_tai', 'sai')).status, 429);
});

test('Sao lưu và khôi phục: trả lại đúng dữ liệu, từ chối file hỏng mà không mất gì', async () => {
  const guestTry = await call('GET', '/backups', guest);
  assert.equal(guestTry.status, 403);
  assert.equal((await call('POST', '/backup/restore', member, {})).status, 403);

  const counts = async () => [
    await ctx.prisma.thanhVien.count(),
    await ctx.prisma.suKien.count(),
    await ctx.prisma.phieuThuQuy.count(),
    await ctx.prisma.taiKhoan.count(),
  ];
  const before = await counts();
  const created = await call('POST', '/backups', admin);
  assert.equal(created.status, 201);
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(path.join(backupDir, created.data.fileName)).mode & 0o777, 0o600);
  }
  const downloaded = (await call('GET', `/backups/${created.data.fileName}`, admin)).data;
  assert.ok(downloaded.database.taiKhoan.every((a: any) => a.matKhauHash === ''));

  await ctx.prisma.suKien.deleteMany({ where: { maCayGiaPha: 'CGP02' } });
  await ctx.prisma.phieuThuQuy.deleteMany({ where: { maCayGiaPha: 'CGP02' } });
  assert.equal((await call('DELETE', '/accounts/baoquoc_locked', admin)).status, 200);
  const damaged = await counts();
  assert.notDeepEqual(damaged, before);

  assert.equal((await call('POST', '/backup/restore', admin, { foo: 1 })).status, 400);
  const orphan = structuredClone(downloaded);
  orphan.database.suKien[0].maNguoiChuTri = 'TV_KHONG_CO';
  assert.equal((await call('POST', '/backup/restore', admin, orphan)).status, 400);
  const noAdmin = structuredClone(downloaded);
  noAdmin.database.taiKhoan = noAdmin.database.taiKhoan.filter((a: any) => a.maNhomQuyen !== 'NQ_ADMIN');
  assert.equal((await call('POST', '/backup/restore', admin, noAdmin)).status, 400);
  assert.deepEqual(await counts(), damaged);

  const uploaded = await call('POST', '/backup/restore', admin, downloaded);
  assert.equal(uploaded.status, 200);
  assert.deepEqual(uploaded.data.lockedAccounts, ['baoquoc_locked']);
  assert.deepEqual(await counts(), before);
  assert.equal((await loginForToken(ctx.baseUrl, 'thanhvien_hung', '123456')).status, 200);

  await ctx.prisma.phieuThuQuy.deleteMany();
  const fromServer = await call('POST', `/backups/${created.data.fileName}/restore`, admin);
  assert.equal(fromServer.status, 200);
  assert.deepEqual(await counts(), before);
  assert.equal((await call('GET', '/backups/..%2F..%2Fetc%2Fpasswd', admin)).status, 400);
  const kinds = (await call('GET', '/backups', admin)).data.map((f: any) => f.kind);
  assert.ok(kinds.includes('pre-restore') && kinds.includes('manual'));
});

test('Lịch tự động: sao lưu đúng chu kỳ, rà soát mừng thọ trước Tết và không tạo trùng', async () => {
  const { runDueBackup, runDueLongevityScan } = await import('../src/services/scheduler.service.js');
  assert.equal(await runDueBackup(), true);
  assert.equal(await runDueBackup(), false);
  assert.equal(await runDueBackup(Date.now() + 25 * 3600_000), true);

  assert.equal(await runDueLongevityScan('2027-07-01'), 0);
  const elder = await ctx.prisma.thanhVien.findFirstOrThrow({ where: { trangThai: 'Còn sống', maCayGiaPha: 'CGP01' } });
  await ctx.prisma.thanhVien.update({ where: { maThanhVien: elder.maThanhVien }, data: { ngayGioSinh: '1957-01-01T00:00' } });
  assert.ok((await runDueLongevityScan('2027-02-01')) >= 1);
  assert.equal(await runDueLongevityScan('2027-02-01'), 0);
});
