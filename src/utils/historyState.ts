/** Dữ liệu gắn với từng mục trong lịch sử trình duyệt, để nút Quay lại mở lại đúng những gì đang xem. */
type EntryState = Record<string, unknown> | null;

export function readEntryState<T>(key: string): T | undefined {
  return (window.history.state as EntryState)?.[key] as T | undefined;
}

export function writeEntryState(key: string, value: unknown): void {
  window.history.replaceState({ ...(window.history.state as EntryState), [key]: value }, '');
}

const SCROLL_KEY = 'scrollY';
const RESTORE_TIMEOUT_MS = 1500;

export function rememberScroll(): void {
  writeEntryState(SCROLL_KEY, window.scrollY);
}

export function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/** Về lại vị trí cuộn cũ; bảng tải từ máy chủ có thể chưa đủ dài nên chờ một lát, người dùng cuộn thì thôi. */
export function restoreScroll(): () => void {
  const target = readEntryState<number>(SCROLL_KEY) ?? 0;
  const deadline = performance.now() + RESTORE_TIMEOUT_MS;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('pointerdown', stop);
    window.removeEventListener('keydown', stop);
  };
  const attempt = () => {
    window.scrollTo({ top: target, behavior: 'instant' });
    const reachable = document.documentElement.scrollHeight - window.innerHeight;
    if (target > reachable && performance.now() < deadline) frame = requestAnimationFrame(attempt);
    else stop();
  };
  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('pointerdown', stop);
  window.addEventListener('keydown', stop);
  attempt();
  return stop;
}
