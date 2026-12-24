import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDeleteConflictMessage,
  computeDependentGenerationUpdates,
  findRecordedSpouses,
  normalizeBirthDateTime,
  normalizeDateOnly,
  resolveAndValidateMemberCreation,
  resolveAndValidateMemberUpdate,
  type MemberCatalogs,
  type MemberRecord,
} from '../src/services/member.rules.js';
import { AppError } from '../src/utils/errors.js';

const NOW = new Date('2026-12-20T12:00:00');

const catalogs: MemberCatalogs = {
  loaiQuanHe: [
    { maLoaiQuanHe: 'LQH01', tenLoaiQuanHe: 'Con' },
    { maLoaiQuanHe: 'LQH02', tenLoaiQuanHe: 'Vợ/Chồng' },
  ],
  queQuanIds: new Set(['QQ01', 'QQ02']),
  ngheNghiepIds: new Set(['NN01', 'NN02', 'NN13']),
  tuoiLamChaMeToiThieu: 16,
  tuoiKetHonToiThieu: 16,
  ngayMat: new Map(),
};

const baseMembers: MemberRecord[] = [
  {
    maThanhVien: 'TV001',
    maCayGiaPha: 'CGP01',
    maThanhVienCu: null,
    maLoaiQuanHe: null,
    maCha: null,
    maMe: null,
    ngayPhatSinh: '1950-01-01',
    hoTen: 'Nguyễn Văn Tổ',
    gioiTinh: 'Nam',
    ngayGioSinh: '1950-01-01T08:00',
    maQueQuan: 'QQ01',
    maNgheNghiep: 'NN01',
    diaChi: 'Hà Nội',
    doi: 1,
    trangThai: 'Còn sống',
  },
  {
    maThanhVien: 'TV002',
    maCayGiaPha: 'CGP01',
    maThanhVienCu: 'TV001',
    maLoaiQuanHe: 'LQH02',
    maCha: null,
    maMe: null,
    ngayPhatSinh: '1972-06-15',
    hoTen: 'Trần Thị Cúc',
    gioiTinh: 'Nữ',
    ngayGioSinh: '1952-03-10T09:00',
    maQueQuan: 'QQ02',
    maNgheNghiep: 'NN02',
    diaChi: 'Hà Nội',
    doi: 1,
    trangThai: 'Còn sống',
  },
  {
    maThanhVien: 'TV003',
    maCayGiaPha: 'CGP01',
    maThanhVienCu: 'TV001',
    maLoaiQuanHe: 'LQH01',
    maCha: 'TV001',
    maMe: 'TV002',
    ngayPhatSinh: '1975-05-20',
    hoTen: 'Nguyễn Thị Xuân',
    gioiTinh: 'Nữ',
    ngayGioSinh: '1975-05-20T07:30',
    maQueQuan: 'QQ01',
    maNgheNghiep: 'NN02',
    diaChi: 'TP.HCM',
    doi: 2,
    trangThai: 'Còn sống',
  },
  {
    maThanhVien: 'TV004',
    maCayGiaPha: 'CGP01',
    maThanhVienCu: 'TV003',
    maLoaiQuanHe: 'LQH02',
    maCha: null,
    maMe: null,
    ngayPhatSinh: '2000-02-14',
    hoTen: 'Đỗ Mạnh Hùng',
    gioiTinh: 'Nam',
    ngayGioSinh: '1973-11-01T06:00',
    maQueQuan: 'QQ02',
    maNgheNghiep: 'NN01',
    diaChi: 'TP.HCM',
    doi: 2,
    trangThai: 'Còn sống',
  },
];

function assertAppError(fn: () => unknown, status: number, code?: string) {
  assert.throws(
    fn,
    (err: unknown) => {
      assert.ok(err instanceof AppError, `Expected AppError, got ${String(err)}`);
      assert.equal(err.statusCode, status);
      if (code) {
        assert.equal((err.data as { code?: string } | undefined)?.code, code);
      }
      return true;
    }
  );
}

test('normalizes valid dates and rejects impossible calendar dates', () => {
  assert.equal(normalizeDateOnly('2025-02-28'), '2025-02-28');
  assert.equal(normalizeDateOnly('2025-02-30'), null);
  assert.equal(normalizeDateOnly('2025-13-01'), null);
  assert.equal(normalizeBirthDateTime('2024-02-29T14:30:45'), '2024-02-29T14:30');
  assert.equal(normalizeBirthDateTime('2023-02-29T14:30'), null);
  assert.equal(normalizeBirthDateTime('2025-05-01T25:00'), null);
});

test('QĐ1: first member in empty tree becomes founder (doi=1, null links)', () => {
  const created = resolveAndValidateMemberCreation({
    treeId: 'CGP99',
    input: {
      hoTen: 'Lê Văn Khởi',
      gioiTinh: 'Nam',
      ngayGioSinh: '1940-04-12T06:00',
      ngayPhatSinh: '1940-04-12',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN01',
      diaChi: 'Huế',
    },
    membersInTree: [],
    catalogs,
    now: NOW,
  });

  assert.equal(created.doi, 1);
  assert.equal(created.maThanhVienCu, null);
  assert.equal(created.maLoaiQuanHe, null);
  assert.equal(created.maCha, null);
  assert.equal(created.maMe, null);
});

test('QĐ1: rejects anchor member when tree is empty', () => {
  assertAppError(
    () =>
      resolveAndValidateMemberCreation({
        treeId: 'CGP99',
        input: {
          hoTen: 'Lê Văn Khởi',
          gioiTinh: 'Nam',
          ngayGioSinh: '1940-04-12T06:00',
          ngayPhatSinh: '1940-04-12',
          maQueQuan: 'QQ01',
          maNgheNghiep: 'NN01',
          maThanhVienCu: 'TV001',
          maLoaiQuanHe: 'LQH01',
        },
        membersInTree: [],
        catalogs,
        now: NOW,
      }),
    400,
    'FOUNDER_INVALID_ANCHOR'
  );
});

test('QĐ1 + inference: child of male anchor auto-infers mother from recorded spouse', () => {
  const created = resolveAndValidateMemberCreation({
    treeId: 'CGP01',
    input: {
      hoTen: 'Nguyễn Văn Thứ',
      gioiTinh: 'Nam',
      ngayGioSinh: '1978-08-10T09:15',
      ngayPhatSinh: '1978-08-10',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN01',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH01',
    },
    membersInTree: baseMembers,
    catalogs,
    now: NOW,
  });

  assert.equal(created.doi, 2);
  assert.equal(created.maCha, 'TV001');
  assert.equal(created.maMe, 'TV002');
});

test('QĐ1 + inference: child of female anchor auto-infers father from recorded spouse', () => {
  const created = resolveAndValidateMemberCreation({
    treeId: 'CGP01',
    input: {
      hoTen: 'Đỗ Minh Quân',
      gioiTinh: 'Nam',
      ngayGioSinh: '2002-09-01T10:00',
      ngayPhatSinh: '2002-09-01',
      maQueQuan: 'QQ02',
      maNgheNghiep: 'NN13',
      maThanhVienCu: 'TV003',
      maLoaiQuanHe: 'LQH01',
    },
    membersInTree: baseMembers,
    catalogs,
    now: NOW,
  });

  assert.equal(created.doi, 3);
  assert.equal(created.maMe, 'TV003');
  assert.equal(created.maCha, 'TV004');
});

test('explicit maChaMeConLai=null opts out of spouse auto-inference', () => {
  const created = resolveAndValidateMemberCreation({
    treeId: 'CGP01',
    input: {
      hoTen: 'Nguyễn Minh An',
      gioiTinh: 'Nam',
      ngayGioSinh: '1980-01-01T08:00',
      ngayPhatSinh: '1980-01-01',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN01',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH01',
      maChaMeConLai: null,
    },
    membersInTree: baseMembers,
    catalogs,
    now: NOW,
  });

  assert.equal(created.maCha, 'TV001');
  assert.equal(created.maMe, null);
});

test('does not auto-infer when anchor has multiple recorded opposite-sex spouses', () => {
  const withSecondSpouse: MemberRecord[] = [
    ...baseMembers,
    {
      maThanhVien: 'TV005',
      maCayGiaPha: 'CGP01',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH02',
      maCha: null,
      maMe: null,
      ngayPhatSinh: '1982-03-01',
      hoTen: 'Phạm Thị Hoa',
      gioiTinh: 'Nữ',
      ngayGioSinh: '1958-05-05T08:00',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN02',
      diaChi: 'Hà Nội',
      doi: 1,
      trangThai: 'Còn sống',
    },
  ];
  assert.equal(findRecordedSpouses(baseMembers[0], withSecondSpouse, catalogs.loaiQuanHe).length, 2);

  const created = resolveAndValidateMemberCreation({
    treeId: 'CGP01',
    input: {
      hoTen: 'Nguyễn Văn Út',
      gioiTinh: 'Nam',
      ngayGioSinh: '1985-04-20T08:00',
      ngayPhatSinh: '1985-04-20',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN01',
      maThanhVienCu: 'TV001',
      maLoaiQuanHe: 'LQH01',
    },
    membersInTree: withSecondSpouse,
    catalogs,
    now: NOW,
  });

  assert.equal(created.maCha, 'TV001');
  assert.equal(created.maMe, null);
});

test('QĐ1: spouse keeps anchor generation and clears parent links', () => {
  const spouse = resolveAndValidateMemberCreation({
    treeId: 'CGP01',
    input: {
      hoTen: 'Hoàng Văn Nam',
      gioiTinh: 'Nam',
      ngayGioSinh: '1974-01-01T08:00',
      ngayPhatSinh: '1999-10-10',
      maQueQuan: 'QQ01',
      maNgheNghiep: 'NN01',
      maThanhVienCu: 'TV003',
      maLoaiQuanHe: 'LQH02',
      maChaMeConLai: 'TV001',
    },
    membersInTree: baseMembers,
    catalogs,
    now: NOW,
  });

  assert.equal(spouse.doi, 2);
  assert.equal(spouse.maCha, null);
  assert.equal(spouse.maMe, null);
});

test('rejects invalid birth dates, birth order, marriage date, and catalogs', () => {
  // Invalid calendar date
  assertAppError(
    () =>
      resolveAndValidateMemberCreation({
        treeId: 'CGP01',
        input: {
          hoTen: 'Sai Ngày',
          gioiTinh: 'Nam',
          ngayGioSinh: '2005-02-30T08:00',
          ngayPhatSinh: '2005-02-28',
          maQueQuan: 'QQ01',
          maNgheNghiep: 'NN01',
          maThanhVienCu: 'TV003',
          maLoaiQuanHe: 'LQH01',
        },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'INVALID_DATE'
  );

  // Child born after father TV001 (1950-01-01) but before inferred spouse TV002 (1952-03-10)
  assertAppError(
    () =>
      resolveAndValidateMemberCreation({
        treeId: 'CGP01',
        input: {
          hoTen: 'Con Sai Tuổi',
          gioiTinh: 'Nam',
          ngayGioSinh: '1951-06-01T08:00',
          ngayPhatSinh: '1951-06-01',
          maQueQuan: 'QQ01',
          maNgheNghiep: 'NN13',
          maThanhVienCu: 'TV001',
          maLoaiQuanHe: 'LQH01',
        },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'INVALID_BIRTH_ORDER'
  );

  // Same-sex maChaMeConLai rejected
  assertAppError(
    () =>
      resolveAndValidateMemberCreation({
        treeId: 'CGP01',
        input: {
          hoTen: 'Con Sai Giới Tính Cha Mẹ',
          gioiTinh: 'Nam',
          ngayGioSinh: '2000-01-01T08:00',
          ngayPhatSinh: '2000-01-01',
          maQueQuan: 'QQ01',
          maNgheNghiep: 'NN13',
          maThanhVienCu: 'TV003',
          maLoaiQuanHe: 'LQH01',
          maChaMeConLai: 'TV002',
        },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'PARENT_SEX_MISMATCH'
  );

  // Future birth date rejected
  assertAppError(
    () =>
      resolveAndValidateMemberCreation({
        treeId: 'CGP01',
        input: {
          hoTen: 'Con Tương Lai',
          gioiTinh: 'Nữ',
          ngayGioSinh: '2099-01-01T08:00',
          ngayPhatSinh: '2099-01-01',
          maQueQuan: 'QQ01',
          maNgheNghiep: 'NN13',
          maThanhVienCu: 'TV003',
          maLoaiQuanHe: 'LQH01',
        },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'INVALID_DATE'
  );

  // Child event date before birth date rejected
  assertAppError(
    () =>
      resolveAndValidateMemberCreation({
        treeId: 'CGP01',
        input: {
          hoTen: 'Con Sai Ngày Phát Sinh',
          gioiTinh: 'Nam',
          ngayGioSinh: '2005-05-10T08:00',
          ngayPhatSinh: '2005-05-01',
          maQueQuan: 'QQ01',
          maNgheNghiep: 'NN13',
          maThanhVienCu: 'TV003',
          maLoaiQuanHe: 'LQH01',
        },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'INVALID_EVENT_DATE'
  );

  // Marriage date before spouse birth date
  assertAppError(
    () =>
      resolveAndValidateMemberCreation({
        treeId: 'CGP01',
        input: {
          hoTen: 'Chồng Trẻ',
          gioiTinh: 'Nam',
          ngayGioSinh: '1976-01-01T08:00',
          ngayPhatSinh: '1975-06-01',
          maQueQuan: 'QQ01',
          maNgheNghiep: 'NN01',
          maThanhVienCu: 'TV003',
          maLoaiQuanHe: 'LQH02',
        },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'INVALID_MARRIAGE_DATE'
  );

  // Unknown catalog codes
  assertAppError(
    () =>
      resolveAndValidateMemberCreation({
        treeId: 'CGP01',
        input: {
          hoTen: 'Sai Danh Mục',
          gioiTinh: 'Nam',
          ngayGioSinh: '2005-01-01T08:00',
          ngayPhatSinh: '2005-01-01',
          maQueQuan: 'QQ99',
          maNgheNghiep: 'NN99',
          maThanhVienCu: 'TV003',
          maLoaiQuanHe: 'LQH01',
        },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'INVALID_CATALOG'
  );
});

test('update validates cycles, sex conflict, birth order, and cascades generation', () => {
  // Cycle: founder TV001 cannot anchor to child TV003
  assertAppError(
    () =>
      resolveAndValidateMemberUpdate({
        existing: baseMembers[0],
        input: { maThanhVienCu: 'TV003', maLoaiQuanHe: 'LQH01' },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'RELATION_CYCLE'
  );

  // Sex change conflict when referenced as father
  assertAppError(
    () =>
      resolveAndValidateMemberUpdate({
        existing: baseMembers[0],
        input: { gioiTinh: 'Nữ' },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    409,
    'PARENT_SEX_CONFLICT'
  );

  // Moving birth date after existing child's birth date
  assertAppError(
    () =>
      resolveAndValidateMemberUpdate({
        existing: baseMembers[0],
        input: { ngayGioSinh: '1976-01-01T00:00' },
        membersInTree: baseMembers,
        catalogs,
        now: NOW,
      }),
    400,
    'INVALID_BIRTH_ORDER'
  );

  // Cascaded doi updates when root generation shifts
  const cascade = computeDependentGenerationUpdates(
    'TV003',
    3,
    baseMembers,
    catalogs.loaiQuanHe
  );
  assert.deepEqual(cascade, [{ maThanhVien: 'TV004', doi: 3 }]);
});

test('buildDeleteConflictMessage summarizes all blocking references', () => {
  assert.equal(
    buildDeleteConflictMessage(baseMembers[0], {
      con: 0,
      thanhVienLienKet: 0,
      suKien: 0,
      phieuThu: 0,
      phieuChi: 0,
    }),
    null
  );

  const msg = buildDeleteConflictMessage(baseMembers[0], {
    con: 2,
    thanhVienLienKet: 1,
    suKien: 1,
    phieuThu: 0,
    phieuChi: 1,
  });
  assert.ok(msg?.includes('2 con trực hệ'));
  assert.ok(msg?.includes('1 thành viên liên kết'));
  assert.ok(msg?.includes('1 sự kiện'));
  assert.ok(msg?.includes('1 phiếu chi quỹ'));
});
import { buildGraph } from '../src/services/graph.service.js';

test('graph derives parent and deduplicated spouse links and statistics', () => {
  const members = baseMembers.map((m, i) => i === 0 ? { ...m, maThanhVienCu: 'TV002', maLoaiQuanHe: 'LQH02' } : i === 3 ? { ...m, trangThai: 'Đã mất' } : m);
  const graph = buildGraph(members, catalogs.loaiQuanHe);
  assert.deepEqual(graph.links, [
    { source: 'TV001', target: 'TV002', type: 'spouse' },
    { source: 'TV001', target: 'TV003', type: 'parent-child' },
    { source: 'TV002', target: 'TV003', type: 'parent-child' },
    { source: 'TV003', target: 'TV004', type: 'spouse' },
  ]);
  assert.deepEqual(graph.stats, { total: 4, living: 3, deceased: 1, generations: 2, byGeneration: [{ generation: 1, count: 2 }, { generation: 2, count: 2 }] });
});

test('graph handles 300 nodes and ignores missing links', () => {
  const members = Array.from({ length: 300 }, (_, i) => ({ ...baseMembers[0], maThanhVien: `B${i}`, doi: i === 0 ? 1 : 2, maCha: i === 0 ? 'missing' : 'B0', maMe: 'missing' }));
  const start = performance.now();
  const graph = buildGraph(members, catalogs.loaiQuanHe);
  assert.equal(graph.links.length, 299);
  assert.equal(graph.stats.total, 300);
  assert.ok(performance.now() - start < 2000);
});

const child = {
  hoTen: 'Con Thử',
  gioiTinh: 'Nam' as const,
  maQueQuan: 'QQ01',
  maNgheNghiep: 'NN01',
  maLoaiQuanHe: 'LQH01',
};
const createChild = (anchor: string, day: string, overrides: Partial<MemberCatalogs> = {}) =>
  resolveAndValidateMemberCreation({
    treeId: 'CGP01',
    input: { ...child, maThanhVienCu: anchor, ngayGioSinh: `${day}T08:00`, ngayPhatSinh: day },
    membersInTree: baseMembers,
    catalogs: { ...catalogs, ...overrides },
    now: NOW,
  });

test('QĐ1: cha mẹ phải đủ tuổi tối thiểu theo tham số vào ngày sinh của con', () => {
  // TV003 sinh 20/05/1975
  assertAppError(() => createChild('TV003', '1991-05-19'), 400, 'INVALID_BIRTH_ORDER');
  assertAppError(
    () => createChild('TV003', '2000-05-20', { tuoiLamChaMeToiThieu: 26 }),
    400,
    'INVALID_BIRTH_ORDER'
  );
  assert.equal(createChild('TV003', '1991-05-20').doi, 3);
});

test('QĐ1: con không sinh sau ngày mẹ mất, hoặc quá 10 tháng sau ngày cha mất', () => {
  const motherDead = { ngayMat: new Map([['TV002', '1980-03-01T10:00']]) };
  assertAppError(() => createChild('TV001', '1980-03-02', motherDead), 400, 'INVALID_BIRTH_ORDER');
  assert.equal(createChild('TV001', '1980-03-01', motherDead).maMe, 'TV002');

  const fatherDead = { ngayMat: new Map([['TV001', '1980-04-30T10:00']]) };
  assert.equal(createChild('TV001', '1981-02-28', fatherDead).maCha, 'TV001');
  assertAppError(() => createChild('TV001', '1981-03-01', fatherDead), 400, 'INVALID_BIRTH_ORDER');
});

test('QĐ1: kết hôn khi đủ tuổi tối thiểu và khi cả hai còn sống', () => {
  const marry = (birth: string, day: string, overrides: Partial<MemberCatalogs> = {}) =>
    resolveAndValidateMemberCreation({
      treeId: 'CGP01',
      input: {
        ...child,
        maLoaiQuanHe: 'LQH02',
        maThanhVienCu: 'TV003',
        ngayGioSinh: `${birth}T08:00`,
        ngayPhatSinh: day,
      },
      membersInTree: baseMembers,
      catalogs: { ...catalogs, ...overrides },
      now: NOW,
    });
  assertAppError(() => marry('1990-01-01', '2005-12-31'), 400, 'INVALID_MARRIAGE_DATE');
  assert.equal(marry('1990-01-01', '2006-01-01').doi, 2);
  assertAppError(
    () => marry('1970-01-01', '2010-01-01', { ngayMat: new Map([['TV003', '2009-01-01T00:00']]) }),
    400,
    'INVALID_MARRIAGE_DATE'
  );
});

test('Đổi quy định tuổi không chặn việc sửa thông tin khác của hồ sơ đã có', () => {
  const stricter = { ...catalogs, tuoiLamChaMeToiThieu: 40, tuoiKetHonToiThieu: 40 };
  for (const id of ['TV001', 'TV003', 'TV004']) {
    const existing = baseMembers.find((m) => m.maThanhVien === id)!;
    const saved = resolveAndValidateMemberUpdate({
      existing,
      input: { diaChi: 'Huế' },
      membersInTree: baseMembers,
      catalogs: stricter,
      now: NOW,
    });
    assert.equal(saved.diaChi, 'Huế');
  }
});
