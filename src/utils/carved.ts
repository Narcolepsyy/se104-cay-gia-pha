/**
 * Nét khắc của logo con dấu: cạnh hơi gồ ghề, góc vát từng nhát ngắn, không có đường cong trơn.
 * Trả về `clip-path: polygon(...)` tính theo phần trăm và px nên khung co giãn mà nét không bị kéo dãn.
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

export function carve(seed: number, { corner, rough, cuts }: CarveOptions): string {
  const random = sequence(seed);
  const points: string[] = [];
  const from = (px: number, atEnd: boolean) =>
    atEnd ? `calc(100% - ${px.toFixed(2)}px)` : `${px.toFixed(2)}px`;

  /** Bốn góc theo chiều kim đồng hồ, bắt đầu từ góc trên trái; sau mỗi góc là cạnh kế tiếp. */
  for (let side = 0; side < 4; side++) {
    const right = side === 1 || side === 2;
    const bottom = side >= 2;
    const vertical = side % 2 === 1;

    for (const angle of corner > 0 ? [0, 30, 60, 90] : [45]) {
      const turn = ((vertical ? angle : 90 - angle) * Math.PI) / 180;
      const x = corner * (1 - Math.sin(turn)) + rough * random() * 0.6;
      const y = corner * (1 - Math.cos(turn)) + rough * random() * 0.6;
      points.push(`${from(x, right)} ${from(y, bottom)}`);
    }

    const count = cuts[vertical ? 1 : 0];
    for (let i = 1; i < count; i++) {
      const along = (i + (random() - 0.5) * 0.7) / count;
      const place = `${((side < 2 ? along : 1 - along) * 100).toFixed(2)}%`;
      const depth = rough * random();
      points.push(vertical ? `${from(depth, right)} ${place}` : `${place} ${from(depth, bottom)}`);
    }
  }
  return `polygon(${points.join(', ')})`;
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
export const CARVED_BAR = carve(300, { corner: 0, rough: 0.9, cuts: [30, 2] });
export const CARVED_POST = carve(301, { corner: 0, rough: 0.9, cuts: [2, 5] });

/** Cùng một mã luôn nhận cùng một nét khắc. */
export function variantOf(key: string): number {
  let sum = 0;
  for (const char of key) sum = (sum * 31 + char.charCodeAt(0)) >>> 0;
  return sum % VARIANTS;
}
