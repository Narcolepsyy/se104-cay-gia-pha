export interface Notice {
  kind: 'box' | 'toast';
  message: string;
}

type Listener = (notice: Notice) => void;
let listener: Listener | null = null;

export function registerNotice(next: Listener | null): void {
  listener = next;
}

/** Hộp báo thành công, dùng khi trang vừa lưu đóng lại ngay nên không tự hiện được. */
export function showSuccess(message: string): void {
  listener?.({ kind: 'box', message });
}

/** Thông báo nhỏ ở góc, tự tắt, cho việc không đụng tới dữ liệu gia phả như đổi mật khẩu. */
export function showToast(message: string): void {
  listener?.({ kind: 'toast', message });
}
