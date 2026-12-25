import React from 'react';
import { CARVED_MARK, variantOf } from '../../utils/carved';

/** Con dấu son của ứng dụng; màu của nó cũng là màu chính của giao diện */
export const HeritageSeal: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <img
    src="/logo-gia-pha.svg"
    alt=""
    draggable={false}
    className={`shrink-0 select-none ${size === 'sm' ? 'h-10 w-10' : 'h-14 w-14'}`}
  />
);

/**
 * Vệt tô nét khắc của logo, nằm dưới nội dung của mục đang chọn.
 * Phần tử chứa nó cần `relative isolate`.
 */
export const CarvedMark: React.FC<{ seed: string; className?: string }> = ({
  seed,
  className = 'inset-0 bg-action-fill',
}) => (
  <span
    aria-hidden="true"
    className={`absolute -z-10 ${className}`}
    style={{ clipPath: CARVED_MARK[variantOf(seed)] }}
  />
);
