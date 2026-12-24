import React from 'react';

/** Góc khung vẽ nét vàng mảnh, chỉ để trang trí */
export const BrassCorner: React.FC<{
  position: 'tl' | 'tr' | 'bl' | 'br';
}> = ({ position }) => {
  const map = {
    tl: 'top-2 left-2',
    tr: 'top-2 right-2 -scale-x-100',
    bl: 'bottom-2 left-2 -scale-y-100',
    br: 'bottom-2 right-2 -scale-x-100 -scale-y-100',
  };
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none absolute text-gold/60 ${map[position]}`}
    >
      <path d="M1 19V4L4 1H19" stroke="currentColor" strokeWidth="1.25" />
      <path d="M5 13V6.5L6.5 5H13" stroke="currentColor" strokeWidth="0.8" opacity="0.55" />
      <rect x="0.5" y="0.5" width="2.8" height="2.8" fill="currentColor" />
    </svg>
  );
};

/** Đường kẻ hình mây dưới tiêu đề màn hình */
export const CloudDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center gap-3 text-gold ${className}`} aria-hidden="true">
    <div className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/65" />
    <svg
      width="56"
      height="14"
      viewBox="0 0 56 14"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
    >
      <path
        d="M4 9C8 9 10 5 14 5C17 5 18.5 7 21 7C23.5 7 25 3 28 3C31 3 32.5 7 35 7C37.5 7 39 5 42 5C46 5 48 9 52 9"
        strokeWidth="1.15"
        strokeOpacity="0.85"
      />
      <circle cx="28" cy="9.5" r="1.6" fill="currentColor" stroke="none" />
      <path
        d="M18 10.5C21 10.5 23 9 25 9M31 9C33 9 35 10.5 38 10.5"
        strokeWidth="0.85"
        strokeOpacity="0.65"
      />
    </svg>
    <div className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/65" />
  </div>
);

/** Ấn triện son của ứng dụng: nơi duy nhất dùng màu đỏ ngoài nút xóa và báo lỗi */
export const HeritageSeal: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <div
    className={`relative flex shrink-0 select-none flex-col items-center justify-center rounded-[2px] border border-gold/55 bg-danger-fill text-xs font-bold leading-[1.15] tracking-[0.06em] text-on-fill ${
      size === 'sm' ? 'h-9 w-9' : 'h-12 w-12'
    }`}
    aria-hidden="true"
  >
    <span className="pointer-events-none absolute inset-[2px] border border-gold/45" />
    <span>GIA</span>
    <span>PHẢ</span>
  </div>
);
