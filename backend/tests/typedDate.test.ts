import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDateVN } from '../../src/utils/format.js';
import { editTypedDate, formatTypedDate } from '../../src/utils/typedDate.js';

/** Gõ từng phím ở cuối ô, giống người dùng thật. */
function type(keys: string, withTime = false, start = ''): string {
  let text = start;
  for (const key of keys) text = editTypedDate(text + key, text, true, withTime);
  return text;
}

test('Gõ từng phím: mọi cách viết đều ra cùng một ngày', () => {
  for (const keys of ['24/12/2025', '24-12-2025', '24.12.2025', '24 12 2025', '24122025']) {
    assert.equal(type(keys), '24/12/2025', keys);
  }
  for (const keys of ['5/1/2025', '05/1/2025', '5/01/2025', '05/01/2025', '5-1-2025', '05012025']) {
    assert.equal(type(keys), '05/01/2025', keys);
  }
  assert.equal(type('241220259'), '24/12/2025', 'Chữ số thừa ở cuối bị bỏ qua');
  assert.equal(type('31/02/2025'), '31/02/2025');
});

test('Gõ từng phím ngày kèm giờ 24h', () => {
  for (const keys of [
    '24/12/2025 08:30',
    '241220250830',
    '24-12-2025 8:30',
    '24.12.2025 08h30',
    '24122025 0830',
  ]) {
    assert.equal(type(keys, true), '24/12/2025 08:30', keys);
  }
  assert.equal(type('5/6/2025 23:05', true), '05/06/2025 23:05');
});

test('Dán ngày từ nơi khác vào ô', () => {
  for (const text of [
    '24/12/2025',
    '24122025',
    '2025-12-24',
    '  24 / 12 / 2025  ',
    '2025-12-24T08:30:00',
  ]) {
    assert.equal(formatTypedDate(text), '24/12/2025', text);
  }
  for (const text of [
    '24/12/2025 08:30',
    '2025-12-24T08:30',
    '2025-12-24 08:30:15',
    ' 24/12/2025   8:30 ',
  ]) {
    assert.equal(formatTypedDate(text, true), '24/12/2025 08:30', text);
  }
  assert.equal(editTypedDate('24122025', '01/02/2020', true), '24/12/2025', 'Dán đè lên ngày cũ');
  assert.equal(formatTypedDate('hôm nay'), 'hôm nay', 'Chữ lạ giữ nguyên để báo lỗi');
  assert.equal(
    formatTypedDate('24/12/25 08:30', true),
    '24/12/25 08:30',
    'Không đoán năm hai chữ số'
  );
});

test('Xóa và sửa giữa ô không bị viết lại', () => {
  let text = '24/12/2025';
  while (text) {
    const shorter = text.slice(0, -1);
    assert.equal(editTypedDate(shorter, text, true), shorter);
    text = shorter;
  }
  assert.equal(type('1/2026', false, '24/1'), '24/11/2026', 'Xóa lùi rồi gõ tiếp');
  assert.equal(editTypedDate('24/1/2025', '24/12/2025', false), '24/1/2025');
  assert.equal(editTypedDate('24/11/2025', '24/1/2025', false), '24/11/2025');
  assert.equal(editTypedDate('24/112/2025', '24/12/2025', false), '24/112/2025');
});

test('Đổi chữ đã gõ sang dạng lưu trữ', () => {
  assert.equal(parseDateVN('24/12/2025'), '2025-12-24');
  assert.equal(parseDateVN(' 5-1-2025 '), '2025-01-05');
  assert.equal(parseDateVN('24122025'), '2025-12-24');
  assert.equal(parseDateVN('29/02/2024'), '2024-02-29');
  assert.equal(parseDateVN('24/12/2025 8:30', true), '2025-12-24T08:30');
  assert.equal(parseDateVN('24/12/2025 0830', true), '2025-12-24T08:30');
  for (const text of [
    '31/02/2025',
    '29/02/2025',
    '24/13/2025',
    '24/12/25',
    '24/112/2025',
    '24/12/',
    '',
  ]) {
    assert.equal(parseDateVN(text), null, text);
  }
  assert.equal(parseDateVN('24/12/2025', true), null, 'Thiếu giờ');
  assert.equal(parseDateVN('24/12/2025 25:00', true), null, 'Giờ quá 24');
  assert.equal(parseDateVN('24/12/2025 08:30'), null, 'Thừa giờ');
});
