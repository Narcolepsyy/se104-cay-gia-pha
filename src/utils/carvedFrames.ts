import { carve, carvePath } from './carved';

/**
 * Viền nét khắc cho khung, nút và ô nhập, dùng làm `border-image`. Ô nhập không chứa được phần tử con nên
 * không vẽ bằng `clip-path` như thẻ trên phả đồ; viền kiểu này cũng không cắt mất vòng sáng khi bấm Tab.
 * Ảnh SVG không đọc được biến màu, nên viền được vẽ lại mỗi khi đổi nền sáng, tối.
 */
const TONES = [
  'line',
  'line-strong',
  'carved',
  'strong',
  'action',
  'action-fill',
  'action-hover',
  'success',
  'warning',
  'danger',
];

/** Lề trong suốt quanh nét vẽ: màn hình phóng 110%, 125% lấy mẫu lệch vẫn không kéo nét sang chỗ khác. */
const MARGIN = 3;

/** Góc và nét phải nằm gọn trong phần cắt 13 và 15 px của `.frame`, `.frame-panel` ở index.css */
const SHAPES = {
  control: { size: [180, 60], corner: 5, rough: 1, cuts: [11, 4], stroke: 1.7 },
  panel: { size: [900, 420], corner: 7, rough: 1.3, cuts: [40, 16], stroke: 2 },
} as const;

function frameImage(shape: keyof typeof SHAPES, color: string): string {
  const { size, corner, rough, cuts, stroke } = SHAPES[shape];
  const box: [number, number] = [...size];
  const options = { corner, rough, cuts: [...cuts] as [number, number] };
  const outer = carvePath(1, options, box);
  const inner = carvePath(2, { ...options, corner: corner - 1.5, rough: rough * 0.8 }, box, stroke);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box[0] + MARGIN * 2}" height="${box[1] + MARGIN * 2}"><path transform="translate(${MARGIN} ${MARGIN})" fill="${color}" fill-rule="evenodd" d="${outer}${inner}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Gọi sau khi đổi `data-theme`. */
export function paintCarvedFrames(): void {
  const root = document.documentElement;
  const tokens = getComputedStyle(root);
  for (const tone of TONES) {
    const color = tokens.getPropertyValue(`--${tone}`).trim();
    root.style.setProperty(`--frame-${tone}`, frameImage('control', color));
    root.style.setProperty(`--frame-panel-${tone}`, frameImage('panel', color));
  }
  root.style.setProperty('--seal-tag', carve(3, { corner: 3, rough: 1, cuts: [7, 3] }));
}
