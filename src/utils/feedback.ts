type Listener = (message: string) => void;
let listener: Listener | null = null;

export function registerSuccessNotice(next: Listener | null): void {
  listener = next;
}

/** Báo thành công khi nơi vừa lưu (hộp thoại hoặc trang) đóng lại ngay nên không tự hiện được. */
export function showSuccess(message: string): void {
  listener?.(message);
}
