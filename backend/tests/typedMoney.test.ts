import assert from 'node:assert/strict';
import test from 'node:test';
import {
  displayMoney,
  editMoney,
  moneyProblem,
  parseMoney,
  type MoneyText,
} from '../../src/utils/typedMoney.js';

/** Ô số tiền giả lập: "|" là con trỏ, hai dấu "|" là phần bôi đen. */
class MoneyBox {
  text: string;
  start: number;
  end: number;
  rejected?: string;

  constructor(marked: string) {
    this.start = marked.indexOf('|');
    this.end = Math.max(this.start, marked.lastIndexOf('|') - 1);
    this.text = marked.replaceAll('|', '');
  }

  private replace(from: number, to: number, inserted: string) {
    const typed = this.text.slice(0, from) + inserted + this.text.slice(to);
    const next: MoneyText & { rejected?: string } = editMoney(
      this.text,
      { start: this.start, end: this.end },
      typed,
      from + inserted.length
    );
    this.text = next.text;
    this.rejected = next.rejected;
    this.start = this.end = next.caret;
    return this;
  }

  paste(text: string) {
    return this.replace(this.start, this.end, text);
  }
  type(keys: string) {
    for (const key of keys) this.paste(key);
    return this;
  }
  backspace(times = 1) {
    for (let i = 0; i < times; i += 1) {
      if (this.start !== this.end) this.paste('');
      else if (this.start > 0) this.replace(this.start - 1, this.start, '');
    }
    return this;
  }
  del(times = 1) {
    for (let i = 0; i < times; i += 1) {
      if (this.start !== this.end) this.paste('');
      else if (this.start < this.text.length) this.replace(this.start, this.start + 1, '');
    }
    return this;
  }
  get marked() {
    return `${this.text.slice(0, this.start)}|${this.text.slice(this.end)}`;
  }
}

const box = (marked = '|') => new MoneyBox(marked);

test('Đọc số tiền: nhận nhóm ba số tách bằng chấm, phẩy, khoảng trắng và đơn vị đ, VND', () => {
  for (const text of [
    '1500000',
    '1.500.000',
    '1,500,000',
    '1 500 000',
    '1\u00A0500\u00A0000',
    '1.500.000 đ',
    '1.500.000\u00A0đ',
    '1500000đ',
    '1.500.000 VND',
    '1,500,000 vnđ',
    ' 1.500.000 ',
  ]) {
    assert.equal(parseMoney(text), '1500000', text);
    assert.equal(moneyProblem(text), undefined, text);
    assert.equal(displayMoney(text), '1.500.000', text);
  }
  assert.equal(parseMoney(''), '');
  assert.equal(parseMoney('007'), '7');
  assert.equal(parseMoney('0'), '0');
});

test('Chữ không phải số tiền đúng thì báo lỗi, không đoán', () => {
  for (const text of [
    '1500000.50',
    '1,500,000.00',
    '1.500.000,5',
    '2,5',
    '0.500',
    '1.50.000',
    '1500.000',
    '1.500 000',
    '1500000,',
  ]) {
    assert.equal(parseMoney(text), null, text);
    assert.match(moneyProblem(text) ?? '', /số nguyên/, text);
  }
  for (const text of ['2,5 triệu', '5 triệu', '5tr', '1e6', 'đ', 'abc', '$1500000', '+5']) {
    assert.equal(parseMoney(text), null, text);
    assert.match(moneyProblem(text) ?? '', /chỉ nhận chữ số/, text);
  }
  for (const text of ['-2000000', '- 2.000.000 đ', '−5', '-1.5']) {
    assert.match(moneyProblem(text) ?? '', /số âm/, text);
  }
});

test('Dán vào ô trống hoặc đè lên cả ô', () => {
  for (const text of ['1500000', '1,500,000', '1 500 000', '1.500.000 đ', '1500000 VND']) {
    assert.equal(box().paste(text).marked, '1.500.000|', text);
    assert.equal(box('|1.555.000|').paste(text).marked, '1.500.000|', text);
  }
  for (const text of ['1500000.50', '1,500,000.00', '2,5 triệu', '-2000000', '1.5', '1.55']) {
    assert.equal(box().paste(text).text, text);
    assert.equal(box('|1.555.000|').paste(text).text, text, `Đè lên cả ô: ${text}`);
  }
});

test('Gõ từng phím', () => {
  assert.equal(box().type('1500000').marked, '1.500.000|');
  assert.equal(box().type('1.500.000').marked, '1.500.000|');
  assert.equal(displayMoney(box().type('1,500,000').text), '1.500.000');
  assert.equal(displayMoney(box().type('1 500 000').text), '1.500.000');
  assert.equal(displayMoney(box().type('1500000 đ').text), '1.500.000');
  assert.equal(displayMoney(box().type('1500000VND').text), '1.500.000');
  for (const keys of [
    '1500000,5',
    '1500000.50',
    '1500000,500',
    '1500000 5',
    '2,5 triệu',
    '-5',
    '5 triệu',
  ]) {
    assert.notEqual(moneyProblem(box().type(keys).text), undefined, keys);
  }
});

test('Xóa bớt phần viết sai thì ô nhận lại số đúng', () => {
  assert.equal(box().type('1500000,5').backspace(2).marked, '1.500.000|');
  const typo = box().type('1500000a').backspace();
  assert.equal(typo.marked, '1.500.000|');
  assert.equal(typo.type('0').marked, '15.000.000|');
});

test('Sửa giữa số: con trỏ đứng yên tại chỗ đang sửa', () => {
  assert.equal(box('1.234.|567').backspace(3).marked, '1.|567');
  assert.equal(box('1.2|34.567').type('a8').marked, '12.8|34.567');
  assert.equal(box('1.234|.567').backspace().marked, '123.|567');
  assert.equal(box('1|.234').backspace().marked, '|234');
  assert.equal(box('1.234|').backspace(2).marked, '12|');
  assert.equal(box('|1.234').backspace().marked, '|1.234');
});

test('Phím Delete xóa chữ số bên phải, kể cả khi đứng trước dấu tách', () => {
  assert.equal(box('1|.234.567').del().marked, '1|34.567');
  assert.equal(box('1.2|34.567').del(2).marked, '12.|567');
  assert.equal(box('1.234|').del().marked, '1.234|');
});

test('Bôi đen rồi xóa, gõ hoặc dán đè', () => {
  assert.equal(box('1.|234|.567').del().marked, '1.|567');
  assert.equal(box('1.|234|.567').backspace().marked, '1.|567');
  assert.equal(box('1.|234|.567').type('9').marked, '19.|567');
  assert.equal(box('1.|234|.567').paste('800').marked, '1.800.|567');
  assert.equal(box('|1.234|.567').paste('2.000').marked, '2.000.|567');
  assert.equal(box('1|.|234').del().marked, '1.|234', 'Bôi đen mỗi dấu tách thì số không đổi');
});

test('Dán hoặc gõ nhầm vào giữa số thì giữ số cũ và cho biết đã bỏ qua gì', () => {
  for (const text of ['1.5', 'abc', '2,5 triệu', '.', '8.000']) {
    const edited = box('1.2|34.567').paste(text);
    assert.equal(edited.marked, '1.2|34.567', text);
    assert.equal(edited.rejected, text);
  }
  assert.match(moneyProblem(box('|1.500.000').type('-').text) ?? '', /số âm/);
});

test('Xóa chữ số đầu rồi gõ lại không làm mất các số 0 phía sau', () => {
  const edited = box('1|.000.000').backspace();
  assert.equal(edited.marked, '|000.000');
  assert.equal(edited.type('2').marked, '2.|000.000');
  assert.equal(displayMoney('000.000'), '0');
});
