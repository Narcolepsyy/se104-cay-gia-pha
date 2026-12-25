import { useEffect } from 'react';
import { isVisible } from '../utils/revealForm';
import { FOCUSABLE, LAYER_CLOSED, topLayer } from './useFocusTrap';

const controlsOf = (row: Element) =>
  [...row.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isVisible);

function rowNear(record: MutationRecord): Element | null {
  for (const node of [record.nextSibling, record.previousSibling]) {
    const row = node instanceof Element ? node : null;
    if (row?.isConnected && controlsOf(row).length > 0) return row;
  }
  return null;
}

/** Đặt con trỏ ở tiêu đề của khung gần nhất, dùng khi không còn nút nào hợp lý hơn. */
function focusHeading(near: Node | null, root: Element | null): void {
  const box = (near instanceof Element ? near : near?.parentElement)?.closest('section');
  const heading =
    box?.querySelector<HTMLElement>('h2') ?? root?.querySelector<HTMLElement>('h1, h2, h3');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

/**
 * Nút đang giữ con trỏ có thể biến mất sau khi lưu, xóa hoặc đóng thông báo. Khi đó con trỏ được chuyển tới,
 * theo thứ tự: chính nút đó ở dòng vừa vẽ lại, nút cùng loại ở dòng kế bên, nút dùng ngay trước đó,
 * tiêu đề của danh sách. Nút chỉ bị khóa tạm trong lúc lưu thì nhận lại con trỏ khi mở khóa.
 */
export function useFocusKeeper(
  container: React.RefObject<HTMLElement | null>,
  screen: string
): void {
  useEffect(() => {
    const main = container.current;
    if (!main) return;
    let current: HTMLElement | null = null;
    let previous: HTMLElement | null = null;
    let place = 0;

    const remember = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement) || event.target === current) return;
      previous = current ?? previous;
      current = event.target;
      const row = current.closest('tr, li, [data-row]');
      place = row ? controlsOf(row).indexOf(current) : 0;
    };
    // Bấm chuột ra chỗ trống là chủ ý rời khỏi nút, không kéo con trỏ về nữa
    const forget = () => {
      previous = current ?? previous;
      current = null;
    };

    // Chỗ nút bị mất trong lúc hộp thông báo còn mở, để dành tới khi hộp đóng
    let lostAt: MutationRecord | undefined;

    const replaceLost = (lost: HTMLElement, record: MutationRecord) => {
      const label = lost.getAttribute('aria-label');
      const same = label && main.querySelector<HTMLElement>(`[aria-label="${CSS.escape(label)}"]`);
      const row = lost.closest('tr, li, [data-row]') && rowNear(record);
      const beside = row && (controlsOf(row)[place] ?? controlsOf(row)[0]);
      const target = same || beside || (previous?.isConnected && isVisible(previous) && previous);
      if (target) target.focus({ preventScroll: true });
      if (document.activeElement === document.body) focusHeading(record.target, main);
    };

    const observer = new MutationObserver((records) => {
      if (!current) return;
      const lost = current;
      const record = records.find((r) => [...r.removedNodes].some((node) => node.contains(lost)));
      if (topLayer()) {
        lostAt = record ?? lostAt;
        return;
      }
      if (document.activeElement !== document.body) return;
      if (current.isConnected) {
        const unlocked = records.some((r) => r.type === 'attributes' && r.target === current);
        if (unlocked && !current.matches(':disabled')) current.focus({ preventScroll: true });
        return;
      }
      if (record) replaceLost(lost, record);
    });

    const onLayerClosed = () => {
      const record = lostAt;
      lostAt = undefined;
      if (!current || topLayer() || document.activeElement !== document.body) return;
      if (current.isConnected && current.matches(':disabled')) return; // chờ nút mở khóa
      if (current.isConnected) current.focus({ preventScroll: true });
      else if (record) replaceLost(current, record);
      if (document.activeElement === document.body) focusHeading(null, main);
    };

    main.addEventListener('focusin', remember);
    main.addEventListener('pointerdown', forget, true);
    document.addEventListener(LAYER_CLOSED, onLayerClosed);
    observer.observe(main, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled'],
    });
    return () => {
      observer.disconnect();
      main.removeEventListener('focusin', remember);
      main.removeEventListener('pointerdown', forget, true);
      document.removeEventListener(LAYER_CLOSED, onLayerClosed);
    };
  }, [container, screen]);
}
