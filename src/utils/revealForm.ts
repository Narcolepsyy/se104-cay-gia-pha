const FIRST_FIELD = 'form input:not([disabled]):not([readonly]), form select:not([disabled])';

/** Cuộn form vào tầm nhìn và đặt con trỏ vào ô đầu tiên, dùng khi bấm Sửa ở bảng bên dưới. */
export function revealForm(container: HTMLElement | null, field = FIRST_FIELD): void {
  container?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  container?.querySelector<HTMLElement>(field)?.focus({ preventScroll: true });
}
