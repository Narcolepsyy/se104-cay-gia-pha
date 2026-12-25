import React from 'react';
import type { GioiTinh, TrangThaiThanhVien } from '../../types/models';
import { CARVED_SEAL, variantOf } from '../../utils/carved';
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
  isSpouse?: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ hoTen, gioiTinh, trangThai, isSpouse = false, size = 'sm' }) => {
  const initial = getVietnameseGivenInitial(hoTen);
  const deceased = trangThai === 'Đã mất';

  const dims =
    size === 'lg' ? 'h-12 w-12 text-lg' : size === 'md' ? 'h-9 w-9 text-sm' : 'h-7 w-7 text-sm';

  const toneClass = deceased
    ? 'bg-carved text-panel'
    : isSpouse || gioiTinh === 'Nữ'
      ? 'bg-action-soft text-action'
      : 'bg-action-fill text-on-fill';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center font-bold select-none ${dims} ${toneClass}`}
      style={{ clipPath: CARVED_SEAL[variantOf(hoTen)] }}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
};

export const PedigreeLegendBar: React.FC = () => (
  <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 border-t border-line bg-panel px-5 py-2 text-xs text-normal sm:px-6">
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-[2px] bg-success" />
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
        <span className="inline-block h-1 w-4 bg-branch" />
        Cha mẹ và con
      </span>
    </div>
    <span className="text-muted">Giữ chuột và kéo để xem hết cây; rê vào một người để làm nổi dòng cha mẹ và con</span>
  </div>
);
