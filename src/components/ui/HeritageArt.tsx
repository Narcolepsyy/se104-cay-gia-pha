import React from 'react';

/** Con dấu son của ứng dụng; màu của nó cũng là màu chính của giao diện */
export const HeritageSeal: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <img
    src="/logo-gia-pha.svg"
    alt=""
    draggable={false}
    className={`shrink-0 select-none ${size === 'sm' ? 'h-10 w-10' : 'h-14 w-14'}`}
  />
);
