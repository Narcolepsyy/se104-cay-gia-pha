export interface RelationType {
  maLoaiQuanHe: string;
  tenLoaiQuanHe: string;
}

/** Hai loại quan hệ lõi: mọi quy tắc tính đời, xưng hô và báo cáo đều dựa vào chúng. */
export const CORE_CHILD_RELATION = 'LQH01';
export const CORE_SPOUSE_RELATION = 'LQH02';

function words(name: string): string[] {
  return name
    .normalize('NFC')
    .toLocaleLowerCase('vi')
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

export function isChildRelation(rel: RelationType): boolean {
  return rel.maLoaiQuanHe === CORE_CHILD_RELATION || words(rel.tenLoaiQuanHe).includes('con');
}

export function isSpouseRelation(rel: RelationType): boolean {
  if (rel.maLoaiQuanHe === CORE_SPOUSE_RELATION) return true;
  const parts = words(rel.tenLoaiQuanHe);
  return ['vợ', 'chồng', 'vo', 'chong'].some((word) => parts.includes(word));
}

/** Trả về null khi tên không cho biết (hoặc cho biết mâu thuẫn) quan hệ là Con hay Vợ/Chồng. */
export function relationKind(rel: RelationType): 'child' | 'spouse' | null {
  const child = isChildRelation(rel);
  const spouse = isSpouseRelation(rel);
  if (child === spouse) return null;
  return child ? 'child' : 'spouse';
}

export function spouseRelationIds(relations: RelationType[]): Set<string> {
  return new Set([
    CORE_SPOUSE_RELATION,
    ...relations.filter((rel) => relationKind(rel) === 'spouse').map((rel) => rel.maLoaiQuanHe),
  ]);
}

export function childRelationIds(relations: RelationType[]): Set<string> {
  return new Set([
    CORE_CHILD_RELATION,
    ...relations.filter((rel) => relationKind(rel) === 'child').map((rel) => rel.maLoaiQuanHe),
  ]);
}
