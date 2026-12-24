const FIELD =
  'input:not([disabled]):not([readonly]):not([type="hidden"]):not([type="file"]), select:not([disabled]), textarea:not([disabled])';

export const isVisible = (element: HTMLElement) => element.getClientRects().length > 0;

export function firstField(container: HTMLElement): HTMLElement | undefined {
  return [...container.querySelectorAll<HTMLElement>(FIELD)].find(isVisible);
}

/** Đưa con trỏ về ô đầu tiên, dùng sau khi lưu để nhập tiếp được ngay. */
export function focusFirstField(container: HTMLElement | null): void {
  if (container) firstField(container)?.focus({ preventScroll: true });
}

/** Cuộn form vào tầm nhìn và đặt con trỏ vào ô đầu tiên, dùng khi bấm Sửa ở bảng bên dưới. */
export function revealForm(container: HTMLElement | null, field?: string): void {
  container?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (field) container?.querySelector<HTMLElement>(field)?.focus({ preventScroll: true });
  else focusFirstField(container);
}
