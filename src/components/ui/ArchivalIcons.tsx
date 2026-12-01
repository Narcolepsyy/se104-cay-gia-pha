import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

/**
 * Interlocking Marriage Rings & Silk Knot Medallion (Đồng Tâm Kết)
 * Replaces cramped "Hợp" text between husband & wife nodes on the Family Tree.
 */
export const MarriageKnotIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="14" cy="14" r="13" fill="var(--bg-lacquer)" stroke="var(--imperial-gold)" strokeWidth="1.25" />
    {/* Two delicate interlocking wedding rings */}
    <circle cx="11.2" cy="14" r="4.6" stroke="var(--imperial-gold-bright)" strokeWidth="1.5" />
    <circle cx="16.8" cy="14" r="4.6" stroke="var(--cinnabar)" strokeWidth="1.5" />
    {/* Tiny diamond knot at intersection */}
    <path d="M14 12.1L15.4 14L14 15.9L12.6 14Z" fill="var(--imperial-gold-bright)" />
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

/**
 * Subtle Gender Seal Emblem (Nam / Nữ classical calligraphic glyph mark)
 */
export const GenderMarkIcon: React.FC<{ gender: 'Nam' | 'Nữ'; className?: string }> = ({
  gender,
  className = '',
}) =>
  gender === 'Nam' ? (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="6.8" cy="9.2" r="3.8" stroke="currentColor" strokeWidth="1.4" />
      <path d="M9.6 6.4L13.5 2.5M10.3 2.5H13.5V5.7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="6.2" r="3.8" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 10V14.2M5.8 12.3H10.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
