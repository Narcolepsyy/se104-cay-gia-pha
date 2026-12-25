/**
 * Nét khắc của logo con dấu: cạnh hơi gồ ghề, góc vát từng nhát ngắn, không có đường cong trơn.
 * `carve` trả về `clip-path: polygon(...)` tính theo phần trăm và px nên khung co giãn mà nét không bị
 * kéo dãn; `carvePath` vẽ cùng nét đó thành đường SVG.
 */
interface CarveOptions {
  /** Độ lớn của góc vát, px */
  corner: number;
  /** Cạnh lồi lõm nhiều nhất bao nhiêu px */
  rough: number;
  /** Số nhát khắc trên cạnh ngang và cạnh dọc */
  cuts: [number, number];
}

/** Dãy số giả ngẫu nhiên cố định theo `seed`, để mỗi lần vẽ lại nét không nhảy. */
function sequence(seed: number): () => number {
  let state = (seed + 1) * 2654435761;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 2246822519) + 0x9e3779b9) | 0;
    return ((state ^ (state >>> 13)) >>> 0) / 4294967296;
  };
}

/** Một toạ độ: `at` là phần của cạnh (0 đến 1), cộng thêm `px`. */
interface Coordinate {
  at: number;
  px: number;
}
type Point = [x: Coordinate, y: Coordinate];

/** Các điểm quanh khung theo chiều kim đồng hồ, bắt đầu từ góc trên trái. */
function cutPoints(seed: number, { corner, rough, cuts }: CarveOptions): Point[] {
  const random = sequence(seed);
  const points: Point[] = [];
  const from = (px: number, atEnd: boolean): Coordinate =>
    atEnd ? { at: 1, px: -px } : { at: 0, px };

  for (let side = 0; side < 4; side++) {
    const right = side === 1 || side === 2;
    const bottom = side >= 2;
    const vertical = side % 2 === 1;

    for (const angle of corner > 0 ? [0, 30, 60, 90] : [45]) {
      const turn = ((vertical ? angle : 90 - angle) * Math.PI) / 180;
      const x = corner * (1 - Math.sin(turn)) + rough * random() * 0.6;
      const y = corner * (1 - Math.cos(turn)) + rough * random() * 0.6;
      points.push([from(x, right), from(y, bottom)]);
    }

    const count = cuts[vertical ? 1 : 0];
    for (let i = 1; i < count; i++) {
      const along = (i + (random() - 0.5) * 0.7) / count;
      const place = { at: side < 2 ? along : 1 - along, px: 0 };
      const depth = rough * random();
      points.push(vertical ? [from(depth, right), place] : [place, from(depth, bottom)]);
    }
  }
  return points;
}

const css = ({ at, px }: Coordinate) =>
  px === 0 ? `${(at * 100).toFixed(2)}%` : `calc(${at * 100}% + ${px.toFixed(2)}px)`;

export const carve = (seed: number, options: CarveOptions): string =>
  `polygon(${cutPoints(seed, options)
    .map((point) => point.map(css).join(' '))
    .join(', ')})`;

/** Đường SVG của cùng nét khắc trong khung `width` x `height`, lùi vào `inset`. */
export const carvePath = (
  seed: number,
  options: CarveOptions,
  [width, height]: [number, number],
  inset = 0
): string => {
  const place = ({ at, px }: Coordinate, size: number) =>
    (inset + at * (size - inset * 2) + px).toFixed(2);
  return `M${cutPoints(seed, options)
    .map(([x, y]) => `${place(x, width)} ${place(y, height)}`)
    .join('L')}Z`;
};

/**
 * Khắc một hình nhiều góc bất kỳ, như nét chữ trên con dấu: mỗi cạnh chia thành nhát ngắn lệch ra vào
 * tối đa `rough`, mỗi góc bị vát một đoạn `corner`.
 */
export function carveOutline(
  corners: ReadonlyArray<readonly [number, number]>,
  seed: number,
  { corner, rough, step }: { corner: number; rough: number; step: number }
): string {
  const random = sequence(seed);
  const points: string[] = [];
  corners.forEach(([x1, y1], i) => {
    const [x2, y2] = corners[(i + 1) % corners.length];
    const length = Math.hypot(x2 - x1, y2 - y1);
    const [dx, dy] = [(x2 - x1) / length, (y2 - y1) / length];
    const cuts = Math.max(1, Math.round((length - corner * 2) / step));
    for (let cut = 0; cut <= cuts; cut++) {
      const wander = cut > 0 && cut < cuts ? (random() - 0.5) * 0.6 : 0;
      const along = corner + ((length - corner * 2) * (cut + wander)) / cuts;
      const out = (random() - 0.5) * 2 * rough;
      points.push(
        `${(x1 + dx * along + dy * out).toFixed(1)} ${(y1 + dy * along - dx * out).toFixed(1)}`
      );
    }
  });
  return `M${points.join('L')}Z`;
}

const VARIANTS = 6;
const variants = (options: CarveOptions, offset = 0) =>
  Array.from({ length: VARIANTS }, (_, i) => carve(offset + i * 7, options));

export const CARVED_FRAME = {
  outer: variants({ corner: 9, rough: 1.8, cuts: [15, 8] }),
  inner: variants({ corner: 6, rough: 1.3, cuts: [13, 7] }, 100),
};
export const CARVED_SEAL = variants({ corner: 4, rough: 1.1, cuts: [5, 5] }, 200);
export const CARVED_MARK = variants({ corner: 7, rough: 2, cuts: [14, 4] }, 400);
export const CARVED_COLUMN = variants({ corner: 2, rough: 1.4, cuts: [3, 9] }, 500);
export const CARVED_BAR = carve(300, { corner: 0, rough: 0.9, cuts: [30, 2] });
export const CARVED_POST = carve(301, { corner: 0, rough: 0.9, cuts: [2, 5] });

/** Cùng một mã luôn nhận cùng một nét khắc. */
export function variantOf(key: string): number {
  let sum = 0;
  for (const char of key) sum = (sum * 31 + char.charCodeAt(0)) >>> 0;
  return sum % VARIANTS;
}
