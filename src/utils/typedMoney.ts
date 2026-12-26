import { groupDigits } from './format';

/** Chữ hiện trong ô số tiền và vị trí con trỏ. */
export interface MoneyText {
  text: string;
  caret: number;
}

/** Một lần sửa ô số tiền; `rejected` là ký tự bị bỏ qua vì gõ nhầm vào giữa số. */
export interface MoneyEdit extends MoneyText {
  rejected?: string;
}

const PLAIN = /^\d*$/;
/** Nhóm ba số tách bằng cùng một dấu chấm, phẩy hoặc khoảng trắng. */
const GROUPED = /^\d{1,3}([., ])\d{3}(?:\1\d{3})*$/;
const UNIT = /\s*(?:đồng|đ|₫|vnđ|vnd)$/i;

const NEGATIVE = 'Số tiền không được là số âm.';
const NOT_DIGITS =
  'Số tiền chỉ nhận chữ số. Hãy viết đủ các số 0, ví dụ 2.500.000, không viết 2,5 triệu.';
const NOT_WHOLE =
  'Số tiền phải là số nguyên, không có phần lẻ. Sau mỗi dấu tách hàng nghìn phải có đủ 3 chữ số, ví dụ 1.500.000.';

const clean = (text: string) => text.replace(/[\s\u00A0\u202F]+/g, ' ').trim();
const onlyDigits = (text: string) => text.replace(/\D/g, '');
const isGrouped = (text: string) => PLAIN.test(text) || GROUPED.test(text);
const separatorOf = (text: string) => GROUPED.exec(text)?.[1] ?? '.';

/** Các chữ số của một số tiền viết đúng, có thể kèm "đ" hoặc "VND"; viết kiểu khác thì trả về null. */
export function parseMoney(text: string): string | null {
  const amount = clean(text).replace(UNIT, '');
  // "0.500" là cách viết phần lẻ, không phải 500 đồng
  if (!isGrouped(amount) || (amount === '' && clean(text) !== '') || /^0\D/.test(amount))
    return null;
  return onlyDigits(amount).replace(/^0+(?=\d)/, '');
}

/** Vì sao chữ trong ô chưa phải là số tiền; đúng hoặc để trống thì không có lỗi. */
export function moneyProblem(text: string): string | undefined {
  if (parseMoney(text) !== null) return undefined;
  if (/^[-−–]/.test(clean(text))) return NEGATIVE;
  return /^[\d., ]+$/.test(clean(text)) ? NOT_WHOLE : NOT_DIGITS;
}

/** Lỗi của `moneyProblem` luôn tính lại theo chữ đang có, nên lỗi cũ từ lần bấm Lưu không cần hiện nữa. */
export const isMoneyProblem = (message: string | undefined) =>
  message === NEGATIVE || message === NOT_DIGITS || message === NOT_WHOLE;

/** Chữ hiện khi không đang gõ: "1500000" thành "1.500.000"; chữ chưa đúng thì giữ nguyên. */
export function displayMoney(value: string): string {
  const digits = parseMoney(value);
  return digits === null ? value : groupDigits(digits);
}

/** Vị trí trong `text` mà phía sau còn đúng `count` chữ số. */
function caretBefore(text: string, count: number): number {
  let position = text.length;
  for (let left = count; left > 0 && position > 0;) {
    position -= 1;
    if (/\d/.test(text[position])) left -= 1;
  }
  return position;
}

function regroup(before: string, after: string, separator: string): MoneyText {
  const text = groupDigits(onlyDigits(before + after), separator);
  return { text, caret: caretBefore(text, onlyDigits(after).length) };
}

/**
 * Chữ mới và vị trí con trỏ sau một lần gõ, xóa hoặc dán. `selection` là phần bôi đen (hoặc con trỏ)
 * trước khi sửa; `typed` và `caret` là nội dung ô ngay sau đó. Xóa trúng dấu tách thì xóa chữ số kề bên.
 * Chữ không hiểu được thì giữ nguyên để người dùng tự sửa, không bao giờ đổi thành số khác.
 */
export function editMoney(
  previous: string,
  selection: { start: number; end: number },
  typed: string,
  caret: number
): MoneyEdit {
  const start = Math.min(selection.start, caret);
  const before = typed.slice(0, start);
  const inserted = typed.slice(start, caret);
  const after = typed.slice(caret);
  const known = isGrouped(previous) && previous.startsWith(before) && previous.endsWith(after);

  if (known) {
    const separator = separatorOf(previous);
    if (inserted === '') {
      const removed = previous.slice(start, previous.length - after.length);
      const separatorOnly = selection.start === selection.end && /^\D$/.test(removed);
      if (!separatorOnly) return regroup(before, after, separator);
      return caret < selection.start
        ? regroup(before.slice(0, -1), after, separator)
        : regroup(before, after.slice(1), separator);
    }
    if (/^\s*\d+\s*$/.test(inserted)) return regroup(before + inserted, after, separator);
  }

  const digits = parseMoney(typed);
  if (digits !== null && !typed.endsWith(' ')) {
    // Tự gõ dấu phẩy hay khoảng trắng thì giữ dấu đó tới khi rời ô, để gõ tiếp vẫn đúng nhóm
    const separator = inserted.length === 1 ? separatorOf(typed) : '.';
    return regroup(digits.slice(0, digits.length - onlyDigits(after).length), after, separator);
  }
  if (known && onlyDigits(after) !== '' && !/^\s*[-−–]/.test(inserted)) {
    return {
      text: previous,
      caret: previous.length - after.length,
      rejected: inserted.trim() || undefined,
    };
  }
  return { text: typed, caret };
}
