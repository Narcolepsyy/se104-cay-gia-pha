import type { LoaiQuanHe } from '../types/models';

// Khớp với backend/src/utils/relations.ts
function words(name: string): string[] {
  return name
    .normalize('NFC')
    .toLocaleLowerCase('vi')
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

export function isChildRelation(rel: LoaiQuanHe): boolean {
  return rel.maLoaiQuanHe === 'LQH01' || words(rel.tenLoaiQuanHe).includes('con');
}

export function isSpouseRelation(rel: LoaiQuanHe): boolean {
  if (rel.maLoaiQuanHe === 'LQH02') return true;
  const parts = words(rel.tenLoaiQuanHe);
  return ['vợ', 'chồng', 'vo', 'chong'].some((word) => parts.includes(word));
}
