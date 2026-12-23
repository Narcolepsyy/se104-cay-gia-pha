import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeExpectedGeneration,
  findRecordedSpousesForMember,
  isChildRelationCode,
  resolveAnchorSelection,
} from '../../src/utils/admitSelection.js';
import type { LoaiQuanHe, ThanhVien } from '../../src/types/models.js';

const relations: LoaiQuanHe[] = [
  { maLoaiQuanHe: 'LQH01', tenLoaiQuanHe: 'Con' },
  { maLoaiQuanHe: 'LQH02', tenLoaiQuanHe: 'Vợ/Chồng' },
];

const cgp01Members: ThanhVien[] = [
  {
    maThanhVien: 'TV001',
    maCayGiaPha: 'CGP01',
    maThanhVienCu: null,
    maLoaiQuanHe: null,
    maCha: null,
    maMe: null,
    ngayPhatSinh: '1920-02-10',
    hoTen: 'Nguyễn Văn Tổ',
    gioiTinh: 'Nam',
    ngayGioSinh: '1920-02-10T06:00',
    maQueQuan: 'QQ01',
    maNgheNghiep: 'NN01',
    diaChi: '',
    doi: 1,
    trangThai: 'Đã mất',
  },
  {
    maThanhVien: 'TV002',
    maCayGiaPha: 'CGP01',
    maThanhVienCu: 'TV001',
    maLoaiQuanHe: 'LQH02',
    maCha: null,
    maMe: null,
    ngayPhatSinh: '1942-11-18',
    hoTen: 'Phạm Thị Cúc',
    gioiTinh: 'Nữ',
    ngayGioSinh: '1923-05-14T09:30',
    maQueQuan: 'QQ01',
    maNgheNghiep: 'NN14',
    diaChi: '',
    doi: 1,
    trangThai: 'Đã mất',
  },
  {
    maThanhVien: 'TV012',
    maCayGiaPha: 'CGP01',
    maThanhVienCu: 'TV005',
    maLoaiQuanHe: 'LQH01',
    maCha: 'TV005',
    maMe: 'TV006',
    ngayPhatSinh: '1982-01-25',
    hoTen: 'Nguyễn Quốc Bảo',
    gioiTinh: 'Nam',
    ngayGioSinh: '1982-01-25T06:45',
    maQueQuan: 'QQ01',
    maNgheNghiep: 'NN06',
    diaChi: '',
    doi: 3,
    trangThai: 'Còn sống',
  },
  {
    maThanhVien: 'TV013',
    maCayGiaPha: 'CGP01',
    maThanhVienCu: 'TV012',
    maLoaiQuanHe: 'LQH02',
    maCha: null,
    maMe: null,
    ngayPhatSinh: '2010-10-10',
    hoTen: 'Vũ Thu Hà',
    gioiTinh: 'Nữ',
    ngayGioSinh: '1985-03-19T12:10',
    maQueQuan: 'QQ01',
    maNgheNghiep: 'NN10',
    diaChi: '',
    doi: 3,
    trangThai: 'Còn sống',
  },
];

test('nonfounder + Vo/Chong prefill selects TV012 and generation 3 (never TV001)', () => {
  const initial = resolveAnchorSelection({
    isEditingFounder: false,
    availableAnchors: cgp01Members,
    currentAnchorId: 'TV012',
    pendingPrefillMemberId: 'TV012',
    isSyncing: true,
  });
  assert.deepEqual(initial, {
    anchorId: 'TV012',
    pendingPrefillMemberId: null,
    staleMemberId: null,
  });

  // Still holds TV012 after async fetch completes
  const afterFetch = resolveAnchorSelection({
    isEditingFounder: false,
    availableAnchors: cgp01Members,
    currentAnchorId: initial.anchorId,
    pendingPrefillMemberId: initial.pendingPrefillMemberId,
    isSyncing: false,
  });
  assert.equal(afterFetch.anchorId, 'TV012');
  assert.equal(afterFetch.staleMemberId, null);

  const anchor = cgp01Members.find((m) => m.maThanhVien === afterFetch.anchorId) ?? null;
  const isChild = isChildRelationCode('LQH02', relations);
  assert.equal(isChild, false);
  assert.equal(computeExpectedGeneration(false, anchor, isChild), 3);
});

test('nonfounder + Them Con prefill selects TV012, infers TV013, and computes generation 4', () => {
  // Simulate mount before async fetch populates members
  const whileSyncing = resolveAnchorSelection({
    isEditingFounder: false,
    availableAnchors: [],
    currentAnchorId: 'TV012',
    pendingPrefillMemberId: 'TV012',
    isSyncing: true,
  });
  assert.deepEqual(whileSyncing, {
    anchorId: 'TV012',
    pendingPrefillMemberId: 'TV012',
    staleMemberId: null,
  });

  // Async fetch returns CGP01 members containing TV012 and TV013
  const afterFetch = resolveAnchorSelection({
    isEditingFounder: false,
    availableAnchors: cgp01Members,
    currentAnchorId: whileSyncing.anchorId,
    pendingPrefillMemberId: whileSyncing.pendingPrefillMemberId,
    isSyncing: false,
  });
  assert.equal(afterFetch.anchorId, 'TV012');
  assert.equal(afterFetch.staleMemberId, null);

  const anchor = cgp01Members.find((m) => m.maThanhVien === afterFetch.anchorId) ?? null;
  const spouses = findRecordedSpousesForMember(anchor, cgp01Members, relations);
  const isChild = isChildRelationCode('LQH01', relations);
  assert.equal(isChild, true);
  assert.deepEqual(
    spouses.map((s) => s.maThanhVien),
    ['TV013']
  );
  assert.equal(computeExpectedGeneration(false, anchor, isChild), 4);
});

test('missing or stale prefill clears selection without falling back to TV001', () => {
  const missingAfterFetch = resolveAnchorSelection({
    isEditingFounder: false,
    availableAnchors: cgp01Members.filter((m) => m.maThanhVien !== 'TV012'),
    currentAnchorId: 'TV012',
    pendingPrefillMemberId: 'TV012',
    isSyncing: false,
  });
  assert.deepEqual(missingAfterFetch, {
    anchorId: '',
    pendingPrefillMemberId: null,
    staleMemberId: 'TV012',
  });
  assert.equal(computeExpectedGeneration(false, null, true), null);

  // Stale selected anchor after switching to another tree (or deleting member)
  const staleAfterTreeChange = resolveAnchorSelection({
    isEditingFounder: false,
    availableAnchors: [cgp01Members[0], cgp01Members[1]],
    currentAnchorId: 'TV012',
    pendingPrefillMemberId: null,
    isSyncing: false,
  });
  assert.deepEqual(staleAfterTreeChange, {
    anchorId: '',
    pendingPrefillMemberId: null,
    staleMemberId: 'TV012',
  });

  // Empty selection stays empty rather than silently selecting TV001
  const emptySelection = resolveAnchorSelection({
    isEditingFounder: false,
    availableAnchors: cgp01Members,
    currentAnchorId: '',
    pendingPrefillMemberId: null,
    isSyncing: false,
  });
  assert.deepEqual(emptySelection, {
    anchorId: '',
    pendingPrefillMemberId: null,
    staleMemberId: null,
  });
});

test('empty tree founder mode disables anchor and returns generation 1', () => {
  const founder = resolveAnchorSelection({
    isEditingFounder: true,
    availableAnchors: [],
    currentAnchorId: 'TV012',
    pendingPrefillMemberId: 'TV012',
    isSyncing: false,
  });
  assert.deepEqual(founder, {
    anchorId: '',
    pendingPrefillMemberId: null,
    staleMemberId: null,
  });
  assert.equal(computeExpectedGeneration(true, null, false), 1);
});
