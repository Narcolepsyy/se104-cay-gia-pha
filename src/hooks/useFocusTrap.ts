import { useEffect, useRef } from 'react';
import { firstField, focusFirstField, isVisible } from '../utils/revealForm';

export const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';
/** Phát ra khi một lớp vừa đóng, để `useFocusKeeper` lo con trỏ nếu chỗ cũ không còn. */
export const LAYER_CLOSED = 'layer-closed';
/** Các lớp đang mở chồng lên nhau; chỉ lớp trên cùng nhận phím Tab và Esc. */
const layers: HTMLElement[] = [];

export const topLayer = (): HTMLElement | undefined => layers[layers.length - 1];

/**
 * Giữ con trỏ trong lớp vừa mở: đặt vào phần tử có data-autofocus hoặc ô đầu tiên,
 * Tab chạy vòng bên trong, Esc gọi `onEscape`, đóng lại thì con trỏ về chỗ cũ.
 */
export function useFocusTrap(
  container: React.RefObject<HTMLElement | null>,
  onEscape: () => void
): void {
  const escape = useRef(onEscape);
  escape.current = onEscape;
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    const layer = container.current;
    if (!layer) return;
    opener.current ??= document.activeElement;
    layers.push(layer);
    const start =
      layer.querySelector<HTMLElement>('[data-autofocus]') ??
      firstField(layer) ??
      layer.querySelector<HTMLElement>(FOCUSABLE);
    start?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (topLayer() !== layer) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        escape.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...layer.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isVisible);
      if (items.length === 0) return;
      const [first, last] = [items[0], items[items.length - 1]];
      const outside = !layer.contains(document.activeElement);
      if (event.shiftKey && (outside || document.activeElement === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (outside || document.activeElement === last)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      layers.splice(layers.indexOf(layer), 1);
      if (document.activeElement !== document.body) return;
      const target = opener.current;
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
      // Nút vừa bấm đang khóa thì con trỏ về ô đầu của hộp thoại còn mở bên dưới
      const below = topLayer();
      if (below && document.activeElement === document.body) focusFirstField(below);
      document.dispatchEvent(new Event(LAYER_CLOSED));
    };
  }, [container]);
}
