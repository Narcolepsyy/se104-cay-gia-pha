import { carvePath } from './carved';

/**
 * Viền nét khắc cho nút, dùng làm `border-image` để không cắt mất vòng sáng khi bấm Tab.
 * Ảnh SVG không đọc được biến màu, nên viền được vẽ lại mỗi khi đổi nền sáng, tối.
 */
const TONES = ['line', 'line-strong', 'carved', 'action', 'action-fill', 'action-hover', 'danger'];

/** Lề trong suốt quanh nét vẽ: màn hình phóng 110%, 125% lấy mẫu lệch vẫn không kéo nét sang chỗ khác. */
const MARGIN = 3;

/** Góc và nét phải nằm gọn trong phần cắt 13 px của `.frame` ở index.css */
const BOX: [number, number] = [180, 60];
const STROKE = 1.7;

function frameImage(color: string): string {
  const cuts: [number, number] = [11, 4];
  const outer = carvePath(1, { corner: 5, rough: 1, cuts }, BOX);
  const inner = carvePath(2, { corner: 3.5, rough: 0.8, cuts }, BOX, STROKE);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BOX[0] + MARGIN * 2}" height="${BOX[1] + MARGIN * 2}"><path transform="translate(${MARGIN} ${MARGIN})" fill="${color}" fill-rule="evenodd" d="${outer}${inner}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Gọi sau khi đổi `data-theme`. */
export function paintCarvedFrames(): void {
  const root = document.documentElement;
  const tokens = getComputedStyle(root);
  for (const tone of TONES) {
    const color = tokens.getPropertyValue(`--${tone}`).trim();
    root.style.setProperty(`--frame-${tone}`, frameImage(color));
  }
}
