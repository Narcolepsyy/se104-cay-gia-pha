import type { ScreenId } from '../types/models';

/** Phím bấm kèm Alt để mở từng màn hình, ghi ngay cạnh mục trong menu và trong bảng Phím tắt. */
export const SCREEN_KEYS: Record<ScreenId, string> = {
  dashboard: '1',
  'da-pha-he': '2',
  'tiep-nhan': '3',
  'thanh-tich': '4',
  'ket-thuc': '5',
  'su-kien': '6',
  'quy-dong-ho': '7',
  'tra-cuu': '8',
  'xung-ho': '9',
  'bao-cao': '0',
  'quy-dinh': 'Q',
  'tai-khoan': 'K',
};

/** Màn hình ứng với tổ hợp Alt + phím; xét vị trí phím nên không phụ thuộc bộ gõ tiếng Việt. */
export function screenOfKey(event: KeyboardEvent): ScreenId | undefined {
  const key = event.code.replace(/^(Digit|Key)/, '');
  return (Object.keys(SCREEN_KEYS) as ScreenId[]).find((id) => SCREEN_KEYS[id] === key);
}

export const isTyping = (event: KeyboardEvent) =>
  event.target instanceof HTMLElement && event.target.matches('input, textarea, select');

export const GENERAL_SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ['Ctrl', 'S'], label: 'Lưu form đang nhập' },
  { keys: ['Enter'], label: 'Lưu form khi con trỏ ở trong ô nhập' },
  { keys: ['Esc'], label: 'Đóng hộp thoại, bảng lịch hoặc hồ sơ đang mở' },
  { keys: ['Tab'], label: 'Sang ô kế tiếp; thêm Shift để về ô trước' },
  { keys: ['/'], label: 'Đến ô tìm kiếm của màn hình' },
  { keys: ['['], label: 'Thu nhỏ phả đồ' },
  { keys: [']'], label: 'Phóng to phả đồ' },
  { keys: ['Alt', 'T'], label: 'Đổi nền sáng, nền tối' },
  { keys: ['F1'], label: 'Mở bảng phím tắt này' },
];
