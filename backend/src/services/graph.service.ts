import { prisma } from '../db/prisma.js';
import { listMembersByTree } from './member.service.js';
import { isSpouseRelation, type LoaiQuanHeRecord, type MemberRecord } from './member.rules.js';

export type GraphLink = {
  source: string;
  target: string;
  type: 'parent-child' | 'spouse';
};

export type GraphGenerationStat = {
  generation: number;
  count: number;
};

export type GraphStats = {
  total: number;
  living: number;
  deceased: number;
  generations: number;
  byGeneration: GraphGenerationStat[];
};

export type TreeGraph = {
  members: MemberRecord[];
  links: GraphLink[];
  stats: GraphStats;
};

export function buildGraph(members: MemberRecord[], relations: LoaiQuanHeRecord[]): TreeGraph {
  const ids = new Set(members.map((m) => m.maThanhVien));
  const spouseTypes = new Set(relations.filter(isSpouseRelation).map((r) => r.maLoaiQuanHe));
  const links: GraphLink[] = [];
  const seenSpouses = new Set<string>();
  const generationCounts = new Map<number, number>();
  let living = 0;
  let deceased = 0;

  for (const m of members) {
    generationCounts.set(m.doi, (generationCounts.get(m.doi) ?? 0) + 1);
    if (m.trangThai === 'Còn sống') living++;
    if (m.trangThai === 'Đã mất') deceased++;

    if (m.maCha && m.maCha !== m.maThanhVien && ids.has(m.maCha)) {
      links.push({ source: m.maCha, target: m.maThanhVien, type: 'parent-child' });
    }
    if (
      m.maMe &&
      m.maMe !== m.maCha &&
      m.maMe !== m.maThanhVien &&
      ids.has(m.maMe)
    ) {
      links.push({ source: m.maMe, target: m.maThanhVien, type: 'parent-child' });
    }

    if (
      m.maThanhVienCu &&
      m.maThanhVienCu !== m.maThanhVien &&
      ids.has(m.maThanhVienCu) &&
      m.maLoaiQuanHe &&
      spouseTypes.has(m.maLoaiQuanHe)
    ) {
      const [source, target] = [m.maThanhVien, m.maThanhVienCu].sort();
      const key = JSON.stringify([source, target]);
      if (!seenSpouses.has(key)) {
        seenSpouses.add(key);
        links.push({ source, target, type: 'spouse' });
      }
    }
  }

  const byGeneration = [...generationCounts]
    .sort(([a], [b]) => a - b)
    .map(([generation, count]) => ({ generation, count }));

  return {
    members,
    links,
    stats: {
      total: members.length,
      living,
      deceased,
      generations: byGeneration.length,
      byGeneration,
    },
  };
}

export async function getTreeGraph(treeId: string): Promise<TreeGraph> {
  const [members, relations] = await Promise.all([
    listMembersByTree(treeId),
    prisma.loaiQuanHe.findMany({ select: { maLoaiQuanHe: true, tenLoaiQuanHe: true } }),
  ]);
  return buildGraph(members, relations);
}
