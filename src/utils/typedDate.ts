/** Các phần của "dd/mm/yyyy hh:mm": số chữ số và dấu đứng sau. */
const PARTS = [
  { size: 2, after: '/' },
  { size: 2, after: '/' },
  { size: 4, after: ' ' },
  { size: 2, after: ':' },
  { size: 2, after: '' },
];

const pad = (part: string) => part.padStart(2, '0');

const PASTED_ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}:\d{2})\S*)?$/;

/**
 * Viết lại chữ vừa gõ hoặc dán theo mẫu dd/mm/yyyy, có giờ thì thêm hh:mm.
 * Nhận số gõ liền, dấu / - . và ngày tháng một chữ số.
 * Chữ không theo mẫu nào thì trả về nguyên vẹn để người dùng tự sửa.
 */
export function formatTypedDate(text: string, withTime = false): string {
  const pasted = PASTED_ISO.exec(text.trim());
  if (pasted) {
    const date = `${pad(pasted[3])}/${pad(pasted[2])}/${pasted[1]}`;
    return withTime ? `${date} ${pasted[4] ?? ''}` : date;
  }
  if (/[^\d\s/.\-:h,]/.test(text) || /^\s*\d+\s*[:h]/.test(text)) return text;

  const parts = PARTS.slice(0, withTime ? 5 : 3);
  const runs = text.match(/\d+/g) ?? [];
  const endsWithSeparator = /\D$/.test(text);
  let result = '';
  let position = 0;

  for (const [index, run] of runs.entries()) {
    const stillTyping = index === runs.length - 1 && !endsWithSeparator;
    let rest = run;
    while (rest && position < parts.length) {
      const { size, after } = parts[position];
      const part = rest.slice(0, size);
      rest = rest.slice(size);
      if (part.length < size) {
        if (stillTyping) return result + part;
        // "5/" thành "05/"; năm thiếu chữ số hoặc số bị dính thì không đoán
        if (size !== 2 || part !== run) return text;
      }
      position += 1;
      result += pad(part) + (position < parts.length ? after : '');
    }
  }
  return result;
}

/**
 * Chữ mới của ô sau một lần sửa. Chỉ viết lại khi gõ tiếp ở cuối ô hoặc dán vào;
 * đang xóa hay sửa ở giữa thì giữ nguyên để con trỏ không nhảy.
 */
export function editTypedDate(
  typed: string,
  previous: string,
  caretAtEnd: boolean,
  withTime = false
): string {
  if (!caretAtEnd || previous.startsWith(typed)) return typed;
  return formatTypedDate(typed, withTime);
}
