import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

/** Dấu vợ chồng: hai khung vuông lồng nhau, nét dày và góc vát như chữ khắc trên logo. */
export const MarriageKnotIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path
      d="M3.2 1.4L14 .8L25 1.3L27 3.4L26.7 14L27.2 24.8L25 26.9L13.6 27.2L3 26.7L1 24.6L1.4 13.6L.9 3.5Z"
      fill="var(--action-fill)"
    />
    <g fill="none" stroke="var(--on-fill)" strokeWidth="2.7" strokeLinejoin="bevel">
      <path d="M5.8 6.2L17.2 5.9L17 17.3L6 17.1Z" />
      <path d="M11 11L22.3 10.8L22.1 22.2L10.8 22Z" />
    </g>
  </svg>
);

/**
 * Classical Lotus Memorial Icon (Hoa Sen Tưởng Niệm)
 * Used for deceased ancestors (Đã mất), BM4 Death Records, and Lịch Giỗ Âm Lịch.
 */
export const MemorialLotusIcon: React.FC<IconProps> = ({ className = '', size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Center petal */}
    <path
      d="M12 4.5C14.2 7.5 14.8 10.8 14.8 13.4C14.8 15.3 13.5 16.8 12 16.8C10.5 16.8 9.2 15.3 9.2 13.4C9.2 10.8 9.8 7.5 12 4.5Z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {/* Left & right petals */}
    <path
      d="M9.6 15.6C6.9 14.8 5.2 12.2 5.4 9.2C7.4 9.7 8.9 11.1 9.6 12.8"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14.4 15.6C17.1 14.8 18.8 12.2 18.6 9.2C16.6 9.7 15.1 11.1 14.4 12.8"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Base pedestal stroke */}
    <path d="M4.5 18.8C7.5 19.6 16.5 19.6 19.5 18.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/**
 * Traditional Vietnamese Curved-Roof Ancestral Hall (Từ Đường / Mái Đình)
 */
export const AncestralHallIcon: React.FC<IconProps> = ({ className = '', size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Curved Vietnamese roof eaves */}
    <path
      d="M2.5 10.5C6.2 9.4 9.5 7.2 12 4.5C14.5 7.2 17.8 9.4 21.5 10.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M5 11.8H19" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    {/* Pillars */}
    <path d="M6.8 11.8V19M17.2 11.8V19M10.2 11.8V19M13.8 11.8V19" stroke="currentColor" strokeWidth="1.3" />
    {/* Base step */}
    <path d="M3.5 19H20.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/**
 * Longevity Medallion Icon (Khánh Thọ — 70/80/90/100 tuổi)
 */
export const LongevityMedallionIcon: React.FC<IconProps> = ({ className = '', size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.35" />
    <circle cx="12" cy="12" r="6.4" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2 1.8" />
    {/* Stylized longevity peach / knot */}
    <path
      d="M12 7.4C14.1 8.8 15.2 10.5 15.2 12.4C15.2 14.3 13.8 15.8 12 15.8C10.2 15.8 8.8 14.3 8.8 12.4C8.8 10.5 9.9 8.8 12 7.4Z"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <path d="M12 15.8V17.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

/**
 * Ancient Square-Hole Coin Icon (Tiền Cổ / Công Quỹ Dòng Họ - BM8)
 */
export const AncientCoinIcon: React.FC<IconProps> = ({ className = '', size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="6.8" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.65" />
    <rect x="9.3" y="9.3" width="5.4" height="5.4" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

/**
 * Scholar Chronicle Scroll Icon (Cuốn Thư Khoa Bảng - BM2 / BM9)
 */
export const ScholarScrollIcon: React.FC<IconProps> = ({ className = '', size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="4.5" y="5.5" width="15" height="13" rx="1" stroke="currentColor" strokeWidth="1.4" />
    <path d="M3 5.5H21M3 18.5H21" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M8.5 9.5H15.5M8.5 12.5H15.5M8.5 15.2H12.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

/** Dấu nam, nữ: vòng vuông vát góc, nét thẳng dày cùng kiểu với logo. */
export const GenderMarkIcon: React.FC<{ gender: 'Nam' | 'Nữ'; className?: string }> = ({
  gender,
  className = '',
}) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="bevel"
    className={className}
    aria-hidden="true"
  >
    {gender === 'Nam' ? (
      <path d="M2.4 6.6L9.3 6.4L9.5 13.4L2.6 13.6ZM9 7L13.6 2.4M8.8 2.2H13.8V7.2" />
    ) : (
      <path d="M4.4 2.2L11.4 2L11.6 9L4.6 9.2ZM8 9.2V15M4.8 12.2H11.2" />
    )}
  </svg>
);
