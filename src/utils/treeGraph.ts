import type { ThanhVien } from '../types/models';
import type { GraphLink, GraphStats } from '../services/memberApi';

export interface TreeNodeUnit {
  primary: ThanhVien;
  spouses: ThanhVien[];
  children: TreeNodeUnit[];
}

export interface GraphAdjacency {
  parentsById: Map<string, string[]>;
  childrenById: Map<string, string[]>;
  spousesById: Map<string, string[]>;
}

function compareMembersStable(a: ThanhVien, b: ThanhVien): number {
  const dobCmp = (a.ngayGioSinh ?? '').localeCompare(b.ngayGioSinh ?? '');
  if (dobCmp !== 0) return dobCmp;
  return a.maThanhVien.localeCompare(b.maThanhVien);
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

export function deriveGraphStats(members: ThanhVien[]): GraphStats {
  const generationCounts = new Map<number, number>();
  let living = 0;
  let deceased = 0;
  for (const m of members) {
    generationCounts.set(m.doi, (generationCounts.get(m.doi) ?? 0) + 1);
    if (m.trangThai === 'Còn sống') living++;
    if (m.trangThai === 'Đã mất') deceased++;
  }
  const byGeneration = [...generationCounts]
    .sort(([a], [b]) => a - b)
    .map(([generation, count]) => ({ generation, count }));

  return {
    total: members.length,
    living,
    deceased,
    generations: byGeneration.length,
    byGeneration,
  };
}

export function buildGraphAdjacency(
  members: ThanhVien[],
  links: GraphLink[]
): GraphAdjacency {
  const validIds = new Set(members.map((m) => m.maThanhVien));
  const parentsById = new Map<string, string[]>();
  const childrenById = new Map<string, string[]>();
  const spousesById = new Map<string, string[]>();
  const seenParentEdge = new Set<string>();
  const seenSpouseEdge = new Set<string>();

  const pushUnique = (map: Map<string, string[]>, key: string, value: string) => {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  };

  for (const l of links) {
    if (l.source === l.target || !validIds.has(l.source) || !validIds.has(l.target)) {
      continue;
    }
    if (l.type === 'parent-child') {
      const edgeKey = `${l.source}\u0000${l.target}`;
      if (seenParentEdge.has(edgeKey)) continue;
      seenParentEdge.add(edgeKey);
      pushUnique(parentsById, l.target, l.source);
      pushUnique(childrenById, l.source, l.target);
    } else if (l.type === 'spouse') {
      const sKey = pairKey(l.source, l.target);
      if (seenSpouseEdge.has(sKey)) continue;
      seenSpouseEdge.add(sKey);
      pushUnique(spousesById, l.source, l.target);
      pushUnique(spousesById, l.target, l.source);
    }
  }

  return { parentsById, childrenById, spousesById };
}

/**
 * Computes direct bloodline (all ancestors + all descendants) plus direct spouses of `focusId`
 * in O(lineage size) using precomputed adjacency maps.
 */
export function computeLineageIds(
  focusId: string | null,
  adjacency: GraphAdjacency,
  memberById: Map<string, ThanhVien>
): Set<string> | null {
  if (!focusId || !memberById.has(focusId)) return null;
  const set = new Set<string>([focusId]);

  const spouses = adjacency.spousesById.get(focusId);
  if (spouses) {
    for (const sp of spouses) {
      if (memberById.has(sp)) set.add(sp);
    }
  }

  const walk = (neighborsById: Map<string, string[]>) => {
    const queue: string[] = [focusId];
    const seen = new Set<string>([focusId]);
    let head = 0;
    while (head < queue.length) {
      const current = queue[head++];
      const neighbors = neighborsById.get(current);
      if (!neighbors) continue;
      for (const next of neighbors) {
        if (!seen.has(next) && memberById.has(next)) {
          seen.add(next);
          set.add(next);
          queue.push(next);
        }
      }
    }
  };

  walk(adjacency.parentsById);
  walk(adjacency.childrenById);
  return set;
}

/**
 * Builds a deterministic, cycle-safe forest hierarchy from tree-scoped graph members & links.
 * - Handles mutual spouse pointers (never drops both partners).
 * - Uses stable tie-breaking (birth date, then `maThanhVien`) so positions stay stable after add/edit.
 * - Runs in O(V log V + E) for fast rendering on large trees (>200 nodes).
 */
export function buildTreeHierarchy(
  members: ThanhVien[],
  maxGen: number,
  links: GraphLink[],
  precomputedAdjacency?: GraphAdjacency
): TreeNodeUnit[] {
  if (members.length === 0) return [];

  const byId = new Map<string, ThanhVien>();
  for (const m of members) byId.set(m.maThanhVien, m);

  const adjacency = precomputedAdjacency ?? buildGraphAdjacency(members, links);
  const spousePairs = new Set<string>();
  for (const l of links) {
    if (l.type === 'spouse' && l.source !== l.target && byId.has(l.source) && byId.has(l.target)) {
      spousePairs.add(pairKey(l.source, l.target));
    }
  }

  // Classify spouse-only records while breaking bidirectional spouse cycles deterministically
  const spouseCandidates = new Set<string>();
  for (const m of members) {
    if (
      m.maThanhVienCu &&
      !m.maCha &&
      !m.maMe &&
      byId.has(m.maThanhVienCu) &&
      spousePairs.has(pairKey(m.maThanhVien, m.maThanhVienCu))
    ) {
      spouseCandidates.add(m.maThanhVien);
    }
  }

  const resolvedSpouseAnchor = new Map<string, string>();
  for (const id of spouseCandidates) {
    const m = byId.get(id)!;
    const anchorId = m.maThanhVienCu!;
    if (spouseCandidates.has(anchorId)) {
      const anchor = byId.get(anchorId)!;
      const anchorRef = anchor.maThanhVienCu;
      if (anchorRef === id) {
        // Mutual spouse link: keep the one with children (or earlier birth / smaller ID) as primary
        const mChildCount = adjacency.childrenById.get(id)?.length ?? 0;
        const aChildCount = adjacency.childrenById.get(anchorId)?.length ?? 0;
        const mIsPrimary =
          mChildCount !== aChildCount
            ? mChildCount > aChildCount
            : compareMembersStable(m, anchor) < 0;
        if (mIsPrimary) continue;
      }
    }
    resolvedSpouseAnchor.set(id, anchorId);
  }

  const isSpouseRecord = (id: string) => resolvedSpouseAnchor.has(id);

  // Build spouseMap deterministically (also unwrap chains safely)
  const spouseMap = new Map<string, ThanhVien[]>();
  const sortedSpouses = [...resolvedSpouseAnchor.keys()]
    .map((id) => byId.get(id)!)
    .sort(compareMembersStable);

  for (const sp of sortedSpouses) {
    let anchorId = resolvedSpouseAnchor.get(sp.maThanhVien)!;
    const seen = new Set<string>([sp.maThanhVien]);
    while (resolvedSpouseAnchor.has(anchorId) && !seen.has(anchorId)) {
      seen.add(anchorId);
      anchorId = resolvedSpouseAnchor.get(anchorId)!;
    }
    if (sp.doi > maxGen) continue;
    const list = spouseMap.get(anchorId);
    if (list) list.push(sp);
    else spouseMap.set(anchorId, [sp]);
  }

  const bloodMembers = members
    .filter((m) => !isSpouseRecord(m.maThanhVien))
    .sort(compareMembersStable);

  const childrenMap = new Map<string, ThanhVien[]>();
  for (const m of bloodMembers) {
    if (m.doi > maxGen) continue;
    const rawParents = adjacency.parentsById.get(m.maThanhVien);
    if (!rawParents || rawParents.length === 0) continue;

    // Prefer a direct blood-line parent first, then deterministic member ordering
    const candidates: Array<{ anchor: string; isDirectBlood: boolean }> = [];
    for (const pid of rawParents) {
      if (!byId.has(pid) || pid === m.maThanhVien) continue;
      if (isSpouseRecord(pid)) {
        const mapped = resolvedSpouseAnchor.get(pid);
        if (mapped && byId.has(mapped) && mapped !== m.maThanhVien) {
          candidates.push({ anchor: mapped, isDirectBlood: false });
        }
      } else {
        candidates.push({ anchor: pid, isDirectBlood: true });
      }
    }
    candidates.sort((a, b) => {
      if (a.isDirectBlood !== b.isDirectBlood) return a.isDirectBlood ? -1 : 1;
      const ma = byId.get(a.anchor)!;
      const mb = byId.get(b.anchor)!;
      return compareMembersStable(ma, mb);
    });

    const parentAnchor = candidates[0]?.anchor;
    if (parentAnchor && byId.get(parentAnchor)!.doi <= maxGen) {
      const list = childrenMap.get(parentAnchor);
      if (list) list.push(m);
      else childrenMap.set(parentAnchor, [m]);
    }
  }

  for (const list of childrenMap.values()) {
    list.sort(compareMembersStable);
  }

  const roots = bloodMembers
    .filter((m) => m.doi === 1 || (!m.maCha && !m.maMe && !m.maThanhVienCu))
    .sort(compareMembersStable);

  const visited = new Set<string>();
  const buildUnit = (member: ThanhVien): TreeNodeUnit => {
    visited.add(member.maThanhVien);
    const spouses = (spouseMap.get(member.maThanhVien) ?? []).filter(
      (s) => !visited.has(s.maThanhVien)
    );
    const directChildren = (childrenMap.get(member.maThanhVien) ?? []).filter(
      (c) => !visited.has(c.maThanhVien) && c.doi <= maxGen
    );
    return {
      primary: member,
      spouses,
      children: directChildren.map(buildUnit),
    };
  };

  const forest: TreeNodeUnit[] = [];
  for (const r of [...roots, ...bloodMembers]) {
    if (r.doi <= maxGen && !visited.has(r.maThanhVien)) {
      forest.push(buildUnit(r));
    }
  }
  return forest;
}

/**
 * Returns deduplicated `spouse` links whose endpoints are both rendered in `forest`
 * but are NOT already drawn side-by-side in `unit.spouses` (e.g. when both spouses
 * have recorded parents in separate branches).
 */
export function findUnrenderedSpouseLinks(
  forest: TreeNodeUnit[],
  links: GraphLink[]
): GraphLink[] {
  if (forest.length === 0 || links.length === 0) return [];

  const renderedIds = new Set<string>();
  const inlineSpousePairs = new Set<string>();

  const walk = (unit: TreeNodeUnit) => {
    renderedIds.add(unit.primary.maThanhVien);
    for (const sp of unit.spouses) {
      renderedIds.add(sp.maThanhVien);
      inlineSpousePairs.add(pairKey(unit.primary.maThanhVien, sp.maThanhVien));
    }
    for (const child of unit.children) {
      walk(child);
    }
  };

  for (const root of forest) {
    walk(root);
  }

  const seen = new Set<string>();
  const result: GraphLink[] = [];
  for (const l of links) {
    if (l.type !== 'spouse' || l.source === l.target) continue;
    if (!renderedIds.has(l.source) || !renderedIds.has(l.target)) continue;
    const key = pairKey(l.source, l.target);
    if (inlineSpousePairs.has(key) || seen.has(key)) continue;
    seen.add(key);
    const [source, target] = l.source < l.target ? [l.source, l.target] : [l.target, l.source];
    result.push({ source, target, type: 'spouse' });
  }

  return result;
}
