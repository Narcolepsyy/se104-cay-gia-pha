import type { QuyTacXungHo, ThanhVien } from '../types/models';

export interface KinshipResult {
  memberA: ThanhVien;
  memberB: ThanhVien;
  lca: ThanhVien | null;
  lcaGeneration: number | null;
  generationGap: number; // |doi(A) - doi(B)|
  relationBranch: 'Trực hệ' | 'Ngang hàng Nội' | 'Ngang hàng Ngoại' | 'Vợ/Chồng' | 'Dâu/Rể';
  relationSummary: string;
  aCallsB: string;
  bCallsA: string;
  pathAtoLCA: ThanhVien[];
  pathLCAtoB: ThanhVien[];
  isSpouseInvolved: boolean;
}

function getSpouse(member: ThanhVien, all: ThanhVien[]): ThanhVien | null {
  if (member.maLoaiQuanHe === 'LQH02' && member.maThanhVienCu) {
    return all.find((m) => m.maThanhVien === member.maThanhVienCu) ?? null;
  }
  const direct = all.find(
    (m) => m.maLoaiQuanHe === 'LQH02' && m.maThanhVienCu === member.maThanhVien
  );
  return direct ?? null;
}

function isMarriedIn(member: ThanhVien): boolean {
  return member.maLoaiQuanHe === 'LQH02' && !member.maCha && !member.maMe;
}

/**
 * Find bloodline anchor: if member married into the tree (no MaCha/MaMe), anchor to their spouse for LCA tracing.
 */
function getBloodAnchor(member: ThanhVien, all: ThanhVien[]): { anchor: ThanhVien; viaSpouse: boolean } {
  if (isMarriedIn(member)) {
    const sp = getSpouse(member, all);
    if (sp) return { anchor: sp, viaSpouse: true };
  }
  return { anchor: member, viaSpouse: false };
}

/**
 * BFS ancestor map from a bloodline member upward through MaCha and MaMe.
 * Stores shortest path from member up to every ancestor.
 */
function collectAncestors(
  start: ThanhVien,
  byId: Map<string, ThanhVien>
): Map<string, ThanhVien[]> {
  const paths = new Map<string, ThanhVien[]>();
  const queue: Array<{ node: ThanhVien; path: ThanhVien[] }> = [{ node: start, path: [start] }];
  paths.set(start.maThanhVien, [start]);

  while (queue.length > 0) {
    const { node, path } = queue.shift()!;
    const parents: ThanhVien[] = [];
    if (node.maCha && byId.has(node.maCha)) parents.push(byId.get(node.maCha)!);
    if (node.maMe && byId.has(node.maMe)) parents.push(byId.get(node.maMe)!);
    // Fallback to MaThanhVienCu if Con relation without explicit MaCha/MaMe
    if (parents.length === 0 && node.maLoaiQuanHe === 'LQH01' && node.maThanhVienCu && byId.has(node.maThanhVienCu)) {
      parents.push(byId.get(node.maThanhVienCu)!);
    }

    for (const p of parents) {
      if (!paths.has(p.maThanhVien)) {
        const nextPath = [...path, p];
        paths.set(p.maThanhVien, nextPath);
        queue.push({ node: p, path: nextPath });
      }
    }
  }
  return paths;
}

function lookupRule(
  rules: QuyTacXungHo[],
  branch: QuyTacXungHo['nhanhQuanHe'],
  diff: number, // doi(target) - doi(caller) -> negative means target is elder generation
  targetGender: 'Nam' | 'Nữ'
): string | null {
  const exact = rules.find(
    (r) => r.nhanhQuanHe === branch && r.khoangCachDoi === diff && r.gioiTinh === targetGender
  );
  return exact ? exact.danhXung : null;
}

function isOlder(a: ThanhVien, b: ThanhVien): boolean {
  return a.ngayGioSinh < b.ngayGioSinh;
}

export function analyzeKinship(
  memberA: ThanhVien,
  memberB: ThanhVien,
  treeMembers: ThanhVien[],
  rules: QuyTacXungHo[]
): KinshipResult | null {
  if (memberA.maThanhVien === memberB.maThanhVien) return null;

  const byId = new Map(treeMembers.map((m) => [m.maThanhVien, m]));

  // Direct Spouse check
  const spouseA = getSpouse(memberA, treeMembers);
  if (spouseA && spouseA.maThanhVien === memberB.maThanhVien) {
    return {
      memberA,
      memberB,
      lca: null,
      lcaGeneration: null,
      generationGap: 0,
      relationBranch: 'Vợ/Chồng',
      relationSummary: 'Quan hệ hôn nhân trực tiếp (Vợ – Chồng)',
      aCallsB: memberB.gioiTinh === 'Nam' ? 'Chồng' : 'Vợ',
      bCallsA: memberA.gioiTinh === 'Nam' ? 'Chồng' : 'Vợ',
      pathAtoLCA: [memberA],
      pathLCAtoB: [memberB],
      isSpouseInvolved: true,
    };
  }

  const { anchor: ancA, viaSpouse: aViaSpouse } = getBloodAnchor(memberA, treeMembers);
  const { anchor: ancB, viaSpouse: bViaSpouse } = getBloodAnchor(memberB, treeMembers);

  const ancestorsA = collectAncestors(ancA, byId);
  const ancestorsB = collectAncestors(ancB, byId);

  // Find Lowest Common Ancestor (highest generation number = deepest in tree, prefer male patriarch if couple)
  let bestLca: ThanhVien | null = null;
  let bestScore = -1;
  for (const [id, pathA] of ancestorsA.entries()) {
    if (ancestorsB.has(id)) {
      const node = byId.get(id)!;
      const pathB = ancestorsB.get(id)!;
      const score = node.doi * 1000 - (pathA.length + pathB.length) * 10 + (node.gioiTinh === 'Nam' ? 1 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestLca = node;
      }
    }
  }

  const gap = Math.abs(memberA.doi - memberB.doi);

  if (!bestLca) {
    return {
      memberA,
      memberB,
      lca: null,
      lcaGeneration: null,
      generationGap: gap,
      relationBranch: aViaSpouse || bViaSpouse ? 'Dâu/Rể' : 'Ngang hàng Nội',
      relationSummary: 'Cùng thuộc phả hệ nhưng chưa xác định được tổ tiên chung trực tiếp',
      aCallsB: memberB.doi < memberA.doi ? (memberB.gioiTinh === 'Nam' ? 'Bác / Chú' : 'Bác / Cô') : 'Họ hàng',
      bCallsA: memberA.doi < memberB.doi ? (memberA.gioiTinh === 'Nam' ? 'Bác / Chú' : 'Bác / Cô') : 'Họ hàng',
      pathAtoLCA: [memberA],
      pathLCAtoB: [memberB],
      isSpouseInvolved: aViaSpouse || bViaSpouse,
    };
  }

  const pathA = ancestorsA.get(bestLca.maThanhVien)!; // [ancA, ..., bestLca]
  const pathB = ancestorsB.get(bestLca.maThanhVien)!; // [ancB, ..., bestLca]
  const distA = pathA.length - 1;
  const distB = pathB.length - 1;

  const isDirectLine = distA === 0 || distB === 0;
  const isSpouseInvolved = aViaSpouse || bViaSpouse;

  // Determine paternal vs maternal branch: check if step down from LCA goes through a female ancestor
  const branchChildOfLcaA = pathA.length >= 2 ? pathA[pathA.length - 2] : null;
  const branchChildOfLcaB = pathB.length >= 2 ? pathB[pathB.length - 2] : null;
  const goesThroughFemale =
    (branchChildOfLcaA && branchChildOfLcaA.gioiTinh === 'Nữ' && distA >= 2) ||
    (branchChildOfLcaB && branchChildOfLcaB.gioiTinh === 'Nữ' && distB >= 2);

  let branch: KinshipResult['relationBranch'];
  if (isSpouseInvolved) {
    branch = 'Dâu/Rể';
  } else if (isDirectLine) {
    branch = 'Trực hệ';
  } else if (goesThroughFemale) {
    branch = 'Ngang hàng Ngoại';
  } else {
    branch = 'Ngang hàng Nội';
  }

  const diffAB = memberB.doi - memberA.doi; // <0 means B is older generation than A
  const diffBA = memberA.doi - memberB.doi;

  const inferTitle = (
    caller: ThanhVien,
    target: ThanhVien,
    diff: number,
    targetViaSpouse: boolean,
    callerViaSpouse: boolean
  ): string => {
    // Same generation (diff === 0)
    if (diff === 0) {
      const targetRef = targetViaSpouse ? getSpouse(target, treeMembers) ?? target : target;
      const callerRef = callerViaSpouse ? getSpouse(caller, treeMembers) ?? caller : caller;
      const targetSenior = isOlder(targetRef, callerRef);

      if (distA === 1 && distB === 1 && !isSpouseInvolved) {
        // Full siblings
        if (targetSenior) return target.gioiTinh === 'Nam' ? 'Anh trai' : 'Chị gái';
        return target.gioiTinh === 'Nam' ? 'Em trai' : 'Em gái';
      }
      if (targetViaSpouse) {
        if (targetSenior) return target.gioiTinh === 'Nam' ? 'Anh rể' : 'Chị dâu';
        return target.gioiTinh === 'Nam' ? 'Em rể' : 'Em dâu';
      }
      if (targetSenior) return target.gioiTinh === 'Nam' ? 'Anh họ' : 'Chị họ';
      return target.gioiTinh === 'Nam' ? 'Em họ' : 'Em họ';
    }

    // Direct bloodline or in-law parents/children
    if (isDirectLine) {
      if (diff === -1) {
        if (callerViaSpouse) return target.gioiTinh === 'Nam' ? 'Cha chồng / Cha vợ' : 'Mẹ chồng / Mẹ vợ';
        return target.gioiTinh === 'Nam' ? 'Cha (Bố)' : 'Mẹ';
      }
      if (diff === 1) {
        if (targetViaSpouse) return target.gioiTinh === 'Nam' ? 'Con rể' : 'Con dâu';
        return target.gioiTinh === 'Nam' ? 'Con trai' : 'Con gái';
      }
      if (diff === -2) {
        const throughMother = pathA.length >= 2 && pathA[1].gioiTinh === 'Nữ';
        if (target.gioiTinh === 'Nam') return throughMother ? 'Ông ngoại' : 'Ông nội';
        return throughMother ? 'Bà ngoại' : 'Bà nội';
      }
      if (diff === 2) {
        if (targetViaSpouse) return target.gioiTinh === 'Nam' ? 'Cháu rể' : 'Cháu dâu';
        return target.gioiTinh === 'Nam' ? 'Cháu trai' : 'Cháu gái';
      }
      if (diff === -3) return target.gioiTinh === 'Nam' ? 'Cụ ông' : 'Cụ bà';
      if (diff === 3) return 'Chắt';
      if (diff <= -4) return target.gioiTinh === 'Nam' ? 'Kỵ ông (Tổ tiên)' : 'Kỵ bà (Tổ tiên)';
      if (diff >= 4) return 'Chút (Chít)';
    }

    // Collateral (uncle/aunt/nephew/niece)
    if (diff === -1) {
      // Compare seniority of target's branch vs caller's parent branch
      const callerParent = pathA.length >= 2 ? pathA[1] : null;
      const targetRef = targetViaSpouse ? getSpouse(target, treeMembers) ?? target : target;
      const targetOlderThanParent = callerParent ? isOlder(targetRef, callerParent) : false;

      if (targetViaSpouse) {
        if (target.gioiTinh === 'Nữ') return targetOlderThanParent ? 'Bác gái' : 'Thím / Mợ';
        return targetOlderThanParent ? 'Bác trai' : 'Chú rể / Dượng';
      }
      if (branch === 'Ngang hàng Ngoại') {
        return target.gioiTinh === 'Nam' ? 'Cậu' : 'Dì';
      }
      if (targetOlderThanParent) {
        return target.gioiTinh === 'Nam' ? 'Bác trai' : 'Bác gái (Cô cả)';
      }
      return target.gioiTinh === 'Nam' ? 'Chú' : 'Cô';
    }

    if (diff === 1) {
      if (targetViaSpouse) return target.gioiTinh === 'Nam' ? 'Cháu rể' : 'Cháu dâu';
      return 'Cháu';
    }

    if (diff === -2) {
      return target.gioiTinh === 'Nam' ? 'Ông bác / Ông chú' : 'Bà bác / Bà cô';
    }

    if (diff === 2) {
      return 'Cháu (cách 2 đời)';
    }

    const ruleMatch = lookupRule(rules, branch, diff, target.gioiTinh);
    if (ruleMatch) return ruleMatch;

    if (diff < 0) return target.gioiTinh === 'Nam' ? `Cụ ông (trên ${Math.abs(diff)} đời)` : `Cụ bà (trên ${Math.abs(diff)} đời)`;
    return `Cháu / Chắt (dưới ${diff} đời)`;
  };

  const aCallsB = inferTitle(memberA, memberB, diffAB, bViaSpouse, aViaSpouse);
  const bCallsA = inferTitle(memberB, memberA, diffBA, aViaSpouse, bViaSpouse);

  let relationSummary = '';
  if (isDirectLine && !isSpouseInvolved) {
    relationSummary =
      diffAB < 0
        ? `Huyết thống trực hệ: ${memberB.hoTen} là bề trên trực tiếp cách ${gap} đời của ${memberA.hoTen}`
        : `Huyết thống trực hệ: ${memberA.hoTen} là bề trên trực tiếp cách ${gap} đời của ${memberB.hoTen}`;
  } else if (isDirectLine && isSpouseInvolved) {
    relationSummary = `Quan hệ thông gia / dâu – rể trực hệ cách ${gap} đời`;
  } else if (gap === 0 && distA === 1 && distB === 1 && !isSpouseInvolved) {
    relationSummary = `Anh chị em ruột (cùng cha/mẹ: ${bestLca.hoTen})`;
  } else if (gap === 0) {
    relationSummary = `Anh chị em họ cùng Đời ${memberA.doi} (nhánh ${branch})`;
  } else {
    relationSummary = `Họ hàng nhánh ${branch}, chênh lệch ${gap} đời qua tổ tiên chung ${bestLca.hoTen}`;
  }

  // Full display paths including married-in endpoints
  const displayPathA = aViaSpouse ? [memberA, ...pathA] : pathA;
  const displayPathB = [...pathB].reverse();
  if (bViaSpouse) displayPathB.push(memberB);

  return {
    memberA,
    memberB,
    lca: bestLca,
    lcaGeneration: bestLca.doi,
    generationGap: gap,
    relationBranch: branch,
    relationSummary,
    aCallsB,
    bCallsA,
    pathAtoLCA: displayPathA,
    pathLCAtoB: displayPathB,
    isSpouseInvolved,
  };
}
