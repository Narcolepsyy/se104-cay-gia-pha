import React from 'react';
import { carveOutline } from '../../utils/carved';

type Outline = ReadonlyArray<readonly [number, number]>;

/** Các chữ vẽ theo mẫu chữ trong con dấu, cao 360, nét dày 72. Đường sau trong mỗi chữ là lỗ khoét. */
const G: Outline[] = [
  [[8, 6], [272, 0], [274, 102], [200, 104], [198, 70], [80, 72], [76, 288], [198, 286], [198, 226], [144, 224], [146, 164], [272, 162], [270, 358], [0, 360]],
];
const I: Outline[] = [[[2, 0], [74, 2], [72, 360], [0, 358]]];
const A: Outline[] = [
  [[58, 0], [288, 4], [350, 360], [276, 358], [262, 230], [86, 230], [74, 360], [0, 358]],
  [[118, 66], [230, 68], [248, 168], [102, 166]],
];
const P: Outline[] = [
  [[0, 0], [230, 2], [230, 228], [82, 228], [98, 360], [8, 358]],
  [[76, 64], [154, 62], [154, 164], [76, 164]],
];
const H: Outline[] = [
  [[0, 2], [74, 0], [76, 146], [140, 146], [140, 0], [214, 2], [212, 360], [140, 360], [138, 212], [76, 212], [74, 360], [2, 358]],
];
/** Dấu hỏi nằm trong chiều cao dòng chữ, chữ A thấp lại, như trên con dấu */
const A_HOOK: Outline[] = [
  [[62, 0], [190, 0], [190, 78], [142, 80], [140, 104], [104, 104], [104, 50], [148, 46], [150, 36], [62, 36]],
  [[46, 130], [214, 130], [250, 360], [180, 358], [172, 276], [80, 276], [68, 360], [0, 358]],
  [[102, 186], [152, 186], [160, 230], [92, 230]],
];
const V: Outline[] = [
  [[0, 0], [78, 2], [140, 244], [162, 244], [220, 0], [298, 2], [196, 360], [104, 358]],
];
const E_CIRCUMFLEX_DOT: Outline[] = [
  [[76, 0], [146, 0], [212, 66], [150, 68], [111, 40], [72, 68], [10, 66]],
  [[0, 94], [220, 92], [220, 148], [74, 150], [74, 200], [196, 200], [196, 252], [74, 252], [74, 304], [222, 302], [220, 360], [2, 360]],
  [[78, 384], [144, 386], [142, 438], [76, 436]],
];
const T: Outline[] = [
  [[0, 2], [262, 0], [262, 70], [168, 70], [166, 360], [92, 358], [94, 70], [0, 72]],
];

const LETTER_GAP = 30;
const WORDS: Array<Array<[outlines: Outline[], width: number]>> = [
  [[G, 274], [I, 74], [A, 350]],
  [[P, 230], [H, 214], [A_HOOK, 250]],
  [[V, 298], [I, 74], [E_CIRCUMFLEX_DOT, 222], [T, 262]],
];
const WORD_GAP = 96;
const CUT = { corner: 5, rough: 2.4, step: 27 };

const { path, width } = (() => {
  let x = 0;
  let seed = 0;
  const parts: string[] = [];
  WORDS.forEach((word, i) => {
    if (i > 0) x += WORD_GAP - LETTER_GAP;
    for (const [outlines, letterWidth] of word) {
      for (const outline of outlines) {
        parts.push(carveOutline(outline.map(([px, py]) => [px + x, py] as const), (seed += 1), CUT));
      }
      x += letterWidth + LETTER_GAP;
    }
  });
  return { path: parts.join(''), width: x - LETTER_GAP };
})();

/** Tên "GIA PHẢ VIỆT" bằng chữ khắc của con dấu. Màu theo màu chữ của phần tử chứa nó. */
export const SealTitle: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    role="img"
    aria-label="Gia Phả Việt"
    viewBox={`-6 -6 ${width + 12} 452`}
    className={`block h-auto ${className}`}
  >
    <path d={path} fill="currentColor" fillRule="evenodd" />
  </svg>
);
