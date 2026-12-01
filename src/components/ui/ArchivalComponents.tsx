import React from 'react';
import { useGenealogy } from '../../store/GenealogyContext';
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
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  const initial = getVietnameseGivenInitial(hoTen);
  const deceased = trangThai === 'Đã mất';

  const dims =
    size === 'lg'
      ? 'h-12 w-12 text-lg'
      : size === 'md'
        ? 'h-9 w-9 text-sm'
        : 'h-7 w-7 text-xs';

  const toneClass = isLight
    ? deceased
      ? 'border-[#B6A998] bg-[#ECE4D6] text-[#574C41]'
      : doi === 1 && !isSpouse
        ? 'border-[#9B1F24] bg-[#FCF0EE] text-[#9B1F24]'
        : isSpouse
          ? 'border-[#A67C2E] bg-[#FAF2E0] text-[#7D5814]'
          : gioiTinh === 'Nam'
            ? 'border-[#245C52] bg-[#E6F2EE] text-[#1D5248]'
            : 'border-[#A67C2E] bg-[#FAF3E2] text-[#845E19]'
    : deceased
      ? 'border-[#6E6254] bg-[#211C18] text-[#B8AC9A]'
      : doi === 1 && !isSpouse
        ? 'border-[#E5C682] bg-[#3B1518] text-[#FCE4AC]'
        : isSpouse
          ? 'border-[#C9A45C]/75 bg-[#2A2112] text-[#EAD092]'
          : gioiTinh === 'Nam'
            ? 'border-[#4DA696]/80 bg-[#132925] text-[#8CE0CF]'
            : 'border-[#D4B16A]/75 bg-[#271F14] text-[#F1D89F]';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border font-heritage font-bold select-none ${dims} ${toneClass}`}
      aria-hidden="true"
    >
      <span className="pointer-events-none absolute inset-[2px] rounded-full border border-current/25" />
      <span>{initial}</span>
      {deceased && (
        <span
          className={`absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
            isLight
              ? 'border-[#C8B89E] bg-[#FFFDF8] text-[#9B1F24]'
              : 'border-[#C9A45C]/45 bg-[#161310] text-[#E05259]'
          }`}
          title="Đã mất"
        >
          <MemorialLotusIcon size={10} />
        </span>
      )}
    </div>
  );
};

export const PedigreeLegendBar: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
  return (
    <div
      className={`relative z-10 flex flex-wrap items-center justify-between gap-3 border-t px-5 py-2.5 text-[11px] sm:px-6 ${
        isLight
          ? 'border-[#D5C6AA] bg-[#F5EFE2]/95 text-[#564B3F]'
          : 'border-[#C9A45C]/22 bg-[#12100E]/92 text-[#BFB3A0]'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`h-2.5 w-2.5 rounded-full border ${
              isLight ? 'border-[#245C52] bg-[#E6F2EE]' : 'border-[#52AC9C] bg-[#142A26]'
            }`}
          />
          <span>Thành viên còn sống</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MemorialLotusIcon
            size={14}
            className={isLight ? 'text-[#9B1F24]' : 'text-[#E05259]'}
          />
          <span>Tiền nhân đã mất</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MarriageKnotIcon size={18} />
          <span>Quan hệ hôn nhân (Vợ – Chồng)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`inline-block h-[1.5px] w-4 ${isLight ? 'bg-[#A67C2E]' : 'bg-[#D4B16A]'}`}
          />
          <span>Huyết thống trực hệ</span>
        </span>
      </div>
      <span
        className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
          isLight ? 'text-[#7A6C5C]' : 'text-[#9E907C]'
        }`}
      >
        Di chuột chiếu sáng huyết thống · Phím [ / ] thu phóng · T đổi Ngày/Đêm
      </span>
    </div>
  );
};
