import React from 'react';
import type { GioiTinh, TrangThaiThanhVien } from '../../types/models';
import { MarriageKnotIcon, MemorialLotusIcon } from './ArchivalIcons';

function getVietnameseGivenInitial(hoTen: string): string {
  const parts = hoTen.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts[parts.length - 1].charAt(0).toUpperCase();
}

export const AncestralAvatar: React.FC<{
  hoTen: string;
  gioiTinh: GioiTinh;
  trangThai: TrangThaiThanhVien;
  doi: number;
  isSpouse?: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ hoTen, gioiTinh, trangThai, doi, isSpouse = false, size = 'sm' }) => {
  const initial = getVietnameseGivenInitial(hoTen);
  const deceased = trangThai === 'Đã mất';

  const dims =
    size === 'lg' ? 'h-12 w-12 text-lg' : size === 'md' ? 'h-9 w-9 text-sm' : 'h-7 w-7 text-sm';

  const toneClass = deceased
    ? 'border-line-strong bg-raised text-normal'
    : doi === 1 && !isSpouse
      ? 'border-gold bg-warning-soft text-warning'
      : isSpouse || gioiTinh === 'Nữ'
        ? 'border-line-strong bg-field text-normal'
        : 'border-action bg-action-soft text-action';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border font-bold select-none ${dims} ${toneClass}`}
      aria-hidden="true"
    >
      <span className="pointer-events-none absolute inset-[2px] rounded-full border border-current/25" />
      <span>{initial}</span>
      {deceased && (
        <span
          className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-line bg-field text-muted"
          title="Đã mất"
        >
          <MemorialLotusIcon size={10} />
        </span>
      )}
    </div>
  );
};

export const PedigreeLegendBar: React.FC = () => (
  <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 border-t border-line bg-raised px-5 py-2 text-xs text-normal sm:px-6">
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border border-action bg-action-soft" />
        Còn sống
      </span>
      <span className="inline-flex items-center gap-1.5 [&>svg]:text-muted">
        <MemorialLotusIcon size={14} />
        Đã mất
      </span>
      <span className="inline-flex items-center gap-1.5">
        <MarriageKnotIcon size={18} />
        Vợ chồng
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-0.5 w-4 bg-gold" />
        Cha mẹ và con
      </span>
    </div>
    <span className="text-muted">Rê chuột vào một người để làm nổi dòng cha mẹ và con</span>
  </div>
);
