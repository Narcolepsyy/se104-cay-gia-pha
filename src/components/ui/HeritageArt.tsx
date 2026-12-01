import React from 'react';

/**
 * Engraved Brass-Gold & Classical East Asian SVG architectural ornaments
 * unifying the AAA Historical Game Archive aesthetic across every screen.
 */

/** Sharp engraved brass-gold corner bracket (Game HUD / Lacquer Folio detail) */
export const BrassCorner: React.FC<{
  position: 'tl' | 'tr' | 'bl' | 'br';
  className?: string;
}> = ({ position, className = '' }) => {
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
      className={`pointer-events-none absolute z-10 text-[#D4B16A]/65 ${map[position]} ${className}`}
    >
      <path d="M1 19V4L4 1H19" stroke="currentColor" strokeWidth="1.25" />
      <path d="M5 13V6.5L6.5 5H13" stroke="currentColor" strokeWidth="0.8" opacity="0.55" />
      <rect x="0.5" y="0.5" width="2.8" height="2.8" fill="currentColor" />
    </svg>
  );
};

/** Classical Huiwen (回纹 - Meander / Key-fret) corner ornament in oxidized gold */
export const HuiwenCorner: React.FC<{
  position: 'tl' | 'tr' | 'bl' | 'br';
  className?: string;
}> = ({ position, className = '' }) => {
  const rotateMap = {
    tl: '',
    tr: 'scale-x-[-1]',
    bl: 'scale-y-[-1]',
    br: 'scale-x-[-1] scale-y-[-1]',
  };
  const posMap = {
    tl: 'top-2.5 left-2.5',
    tr: 'top-2.5 right-2.5',
    bl: 'bottom-2.5 left-2.5',
    br: 'bottom-2.5 right-2.5',
  };

  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`pointer-events-none absolute ${posMap[position]} ${rotateMap[position]} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M2 34V2H34M2 10H18V6H6V18H10V10M10 2V6M2 10H6M22 2V8H28V5H25"
        stroke="#D4B16A"
        strokeWidth="1.2"
        strokeLinecap="square"
        strokeOpacity="0.65"
      />
      <path
        d="M2 22H8V28H5V25"
        stroke="#D4B16A"
        strokeWidth="1.2"
        strokeLinecap="square"
        strokeOpacity="0.65"
      />
    </svg>
  );
};

/** Auspicious Cloud (祥云 / Tường Vân) gilded horizontal divider */
export const CloudDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C9A45C]/35 to-[#D4B16A]/65" />
    <svg width="56" height="14" viewBox="0 0 56 14" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4 9C8 9 10 5 14 5C17 5 18.5 7 21 7C23.5 7 25 3 28 3C31 3 32.5 7 35 7C37.5 7 39 5 42 5C46 5 48 9 52 9"
        stroke="#D4B16A"
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      <circle cx="28" cy="9.5" r="1.6" fill="#C83238" />
      <path
        d="M18 10.5C21 10.5 23 9 25 9M31 9C33 9 35 10.5 38 10.5"
        stroke="#D4B16A"
        strokeWidth="0.85"
        strokeOpacity="0.65"
        strokeLinecap="round"
      />
    </svg>
    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C9A45C]/35 to-[#D4B16A]/65" />
  </div>
);

/** Hand-carved Cinnabar Stone Chop Seal (Ấn Triện Chu Sa khảm viền kim) */
export const CarvedSeal: React.FC<{
  top?: string;
  bottom?: string;
  size?: 'sm' | 'md' | 'lg';
  solid?: boolean;
  className?: string;
}> = ({ top = 'GIA', bottom = 'PHẢ', size = 'md', solid = false, className = '' }) => {
  const dims =
    size === 'sm'
      ? 'h-9 w-9 text-[9.5px]'
      : size === 'lg'
        ? 'h-16 w-16 text-[13.5px]'
        : 'h-11 w-11 text-[10.5px]';

  return (
    <div
      className={`relative shrink-0 select-none flex flex-col items-center justify-center font-heritage font-bold tracking-[0.16em] leading-[1.15] rounded-[2px] ${dims} ${
        solid
          ? 'bg-gradient-to-b from-[#B3232A] to-[#87161C] text-[#FFF7E6] border border-[#E5C682]/55 shadow-[0_4px_14px_rgba(179,35,42,0.38)]'
          : 'bg-[#1B1412] text-[#E58388] border border-[#B3232A]/75'
      } ${className}`}
      aria-hidden="true"
    >
      <span
        className={`pointer-events-none absolute inset-[2.5px] border ${
          solid ? 'border-[#F3D89A]/50' : 'border-[#B3232A]/45'
        }`}
      />
      <span>{top}</span>
      <span>{bottom}</span>
    </div>
  );
};
