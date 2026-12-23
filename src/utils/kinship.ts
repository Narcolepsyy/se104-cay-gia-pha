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
 * BFS ancestor map from a member upward through maCha and maMe.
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
    // Fallback to maThanhVienCu if Con relation without explicit maCha/maMe
    if (
      parents.length === 0 &&
      node.maLoaiQuanHe === 'LQH01' &&
      node.maThanhVienCu &&
      byId.has(node.maThanhVienCu)
    ) {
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

function findBestLca(
  ancestorsA: Map<string, ThanhVien[]>,
  ancestorsB: Map<string, ThanhVien[]>,
  byId: Map<string, ThanhVien>
): ThanhVien | null {
  let bestLca: ThanhVien | null = null;
  let bestScore = -1;
  for (const [id, pathA] of ancestorsA.entries()) {
    if (ancestorsB.has(id)) {
      const node = byId.get(id)!;
      const pathB = ancestorsB.get(id)!;
      const score =
        node.doi * 1000 - (pathA.length + pathB.length) * 10 + (node.gioiTinh === 'Nam' ? 1 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestLca = node;
      }
    }
  }
  return bestLca;
}

function lookupRule(
  rules: QuyTacXungHo[],
  branch: QuyTacXungHo['nhanhQuanHe'],
  diff: number, // doi(target) - doi(caller) -> negative means target is elder generation
  targetGender: 'Nam' | 'Nữ'
): string | null {
  const exact = rules.find(
    (r) =>
      r.nhanhQuanHe === branch &&
      r.khoangCachDoi === diff &&
      r.gioiTinh === targetGender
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

  // Direct Spouse check (in either direction)
  const spouseA = getSpouse(memberA, treeMembers);
  const spouseB = getSpouse(memberB, treeMembers);
  const isDirectSpouse =
    (spouseA && spouseA.maThanhVien === memberB.maThanhVien) ||
    (spouseB && spouseB.maThanhVien === memberA.maThanhVien) ||
    (memberA.maLoaiQuanHe === 'LQH02' && memberA.maThanhVienCu === memberB.maThanhVien) ||
    (memberB.maLoaiQuanHe === 'LQH02' && memberB.maThanhVienCu === memberA.maThanhVien);

  if (isDirectSpouse) {
    const aCallsB =
      lookupRule(rules, 'Vợ/Chồng', 0, memberB.gioiTinh) ??
      (memberB.gioiTinh === 'Nam' ? 'Chồng' : 'Vợ');
    const bCallsA =
      lookupRule(rules, 'Vợ/Chồng', 0, memberA.gioiTinh) ??
      (memberA.gioiTinh === 'Nam' ? 'Chồng' : 'Vợ');
    return {
      memberA,
      memberB,
      lca: null,
      lcaGeneration: null,
      generationGap: 0,
      relationBranch: 'Vợ/Chồng',
      relationSummary: 'Quan hệ hôn nhân trực tiếp (Vợ – Chồng)',
      aCallsB,
      bCallsA,
      pathAtoLCA: [memberA],
      pathLCAtoB: [memberB],
      isSpouseInvolved: true,
    };
  }

  // 4-step LCA resolution cascade:
  // 1. Direct (A, B) — preserves biological bloodline for married-in mother/grandmother
  // 2. (spouse(A), B) if A married into tree
  // 3. (A, spouse(B)) if B married into tree
  // 4. (spouse(A), spouse(B)) if both married into tree
  const candidates: Array<{
    ancA: ThanhVien;
    ancB: ThanhVien;
    aViaSpouse: boolean;
    bViaSpouse: boolean;
  }> = [{ ancA: memberA, ancB: memberB, aViaSpouse: false, bViaSpouse: false }];

  if (isMarriedIn(memberA) && spouseA) {
    candidates.push({ ancA: spouseA, ancB: memberB, aViaSpouse: true, bViaSpouse: false });
  }
  if (isMarriedIn(memberB) && spouseB) {
    candidates.push({ ancA: memberA, ancB: spouseB, aViaSpouse: false, bViaSpouse: true });
  }
  if (isMarriedIn(memberA) && spouseA && isMarriedIn(memberB) && spouseB) {
    candidates.push({ ancA: spouseA, ancB: spouseB, aViaSpouse: true, bViaSpouse: true });
  }

  let bestLca: ThanhVien | null = null;
  let chosenA = memberA;
  let chosenB = memberB;
  let aViaSpouse = false;
  let bViaSpouse = false;
  let ancestorsA = new Map<string, ThanhVien[]>();
  let ancestorsB = new Map<string, ThanhVien[]>();

  for (const cand of candidates) {
    const mapA = collectAncestors(cand.ancA, byId);
    const mapB = collectAncestors(cand.ancB, byId);
    const lca = findBestLca(mapA, mapB, byId);
    if (lca) {
      bestLca = lca;
      chosenA = cand.ancA;
      chosenB = cand.ancB;
      aViaSpouse = cand.aViaSpouse;
      bViaSpouse = cand.bViaSpouse;
      ancestorsA = mapA;
      ancestorsB = mapB;
      break;
    }
  }

  const gap = Math.abs(memberA.doi - memberB.doi);

  if (!bestLca) {
    const fallbackViaSpouse = isMarriedIn(memberA) || isMarriedIn(memberB);
    return {
      memberA,
      memberB,
      lca: null,
      lcaGeneration: null,
      generationGap: gap,
      relationBranch: fallbackViaSpouse ? 'Dâu/Rể' : 'Ngang hàng Nội',
      relationSummary: 'Cùng thuộc phả hệ nhưng chưa xác định được tổ tiên chung trực tiếp',
      aCallsB:
        memberB.doi < memberA.doi
          ? memberB.gioiTinh === 'Nam'
            ? 'Bác / Chú'
            : 'Bác / Cô'
          : 'Họ hàng',
      bCallsA:
        memberA.doi < memberB.doi
          ? memberA.gioiTinh === 'Nam'
            ? 'Bác / Chú'
            : 'Bác / Cô'
          : 'Họ hàng',
      pathAtoLCA: [memberA],
      pathLCAtoB: [memberB],
      isSpouseInvolved: fallbackViaSpouse,
    };
  }

  const pathA = ancestorsA.get(bestLca.maThanhVien)!; // [chosenA, ..., bestLca]
  const pathB = ancestorsB.get(bestLca.maThanhVien)!; // [chosenB, ..., bestLca]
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
    callerAnchor: ThanhVien,
    target: ThanhVien,
    targetAnchor: ThanhVien,
    callerPath: ThanhVien[],
    targetPath: ThanhVien[],
    diff: number,
    targetViaSpouse: boolean,
    callerViaSpouse: boolean
  ): string => {
    const callerDist = callerPath.length - 1;
    const targetDist = targetPath.length - 1;

    // Same generation (diff === 0)
    if (diff === 0) {
      const targetSenior = isOlder(targetAnchor, callerAnchor);

      if (callerDist === 1 && targetDist === 1 && !callerViaSpouse && !targetViaSpouse) {
        // Full siblings
        if (targetSenior) return target.gioiTinh === 'Nam' ? 'Anh trai' : 'Chị gái';
        return target.gioiTinh === 'Nam' ? 'Em trai' : 'Em gái';
      }
      if (targetViaSpouse) {
        if (targetSenior) return target.gioiTinh === 'Nam' ? 'Anh rể' : 'Chị dâu';
        return target.gioiTinh === 'Nam' ? 'Em rể' : 'Em dâu';
      }
      if (callerViaSpouse && callerDist === 1 && targetDist === 1) {
        const spouseSuffix = callerAnchor.gioiTinh === 'Nam' ? 'chồng' : 'vợ';
        if (targetSenior) {
          return target.gioiTinh === 'Nam' ? `Anh ${spouseSuffix}` : `Chị ${spouseSuffix}`;
        }
        return target.gioiTinh === 'Nam' ? `Em trai ${spouseSuffix}` : `Em gái ${spouseSuffix}`;
      }
      const customRule = lookupRule(rules, branch, 0, target.gioiTinh);
      if (customRule && !customRule.includes('/')) return customRule;
      if (targetSenior) return target.gioiTinh === 'Nam' ? 'Anh họ' : 'Chị họ';
      return 'Em họ';
    }

    // Direct bloodline or in-law parents/children
    if (isDirectLine) {
      if (diff === -1) {
        if (callerViaSpouse) {
          return callerAnchor.gioiTinh === 'Nam'
            ? target.gioiTinh === 'Nam'
              ? 'Cha chồng'
              : 'Mẹ chồng'
            : target.gioiTinh === 'Nam'
              ? 'Cha vợ'
              : 'Mẹ vợ';
        }
        return (
          lookupRule(rules, 'Trực hệ', -1, target.gioiTinh) ??
          (target.gioiTinh === 'Nam' ? 'Cha (Bố)' : 'Mẹ')
        );
      }
      if (diff === 1) {
        if (targetViaSpouse) {
          return (
            lookupRule(rules, 'Dâu/Rể', 1, target.gioiTinh) ??
            (target.gioiTinh === 'Nam' ? 'Con rể' : 'Con dâu')
          );
        }
        return (
          lookupRule(rules, 'Trực hệ', 1, target.gioiTinh) ??
          (target.gioiTinh === 'Nam' ? 'Con trai' : 'Con gái')
        );
      }
      if (diff === -2) {
        const throughMother = callerPath.length >= 2 && callerPath[1].gioiTinh === 'Nữ';
        if (throughMother) {
          return target.gioiTinh === 'Nam' ? 'Ông ngoại' : 'Bà ngoại';
        }
        return (
          lookupRule(rules, 'Trực hệ', -2, target.gioiTinh) ??
          (target.gioiTinh === 'Nam' ? 'Ông nội' : 'Bà nội')
        );
      }
      if (diff === 2) {
        if (targetViaSpouse) {
          return target.gioiTinh === 'Nam' ? 'Cháu rể' : 'Cháu dâu';
        }
        return (
          lookupRule(rules, 'Trực hệ', 2, target.gioiTinh) ??
          (target.gioiTinh === 'Nam' ? 'Cháu trai' : 'Cháu gái')
        );
      }
      if (diff === -3) {
        return (
          lookupRule(rules, 'Trực hệ', -3, target.gioiTinh) ??
          (target.gioiTinh === 'Nam' ? 'Cụ ông' : 'Cụ bà')
        );
      }
      if (diff === 3) return 'Chắt';
      if (diff <= -4) {
        return target.gioiTinh === 'Nam' ? 'Kỵ ông (Tổ tiên)' : 'Kỵ bà (Tổ tiên)';
      }
      if (diff >= 4) return 'Chút (Chít)';
    }

    // Collateral (uncle/aunt/nephew/niece) — uses callerPath symmetrically
    if (diff === -1) {
      const callerParent = callerPath.length >= 2 ? callerPath[1] : null;
      const isMaternalCaller =
        callerParent?.gioiTinh === 'Nữ' || branch === 'Ngang hàng Ngoại';
      const targetOlderThanParent = callerParent
        ? isOlder(targetAnchor, callerParent)
        : false;

      if (targetViaSpouse) {
        if (target.gioiTinh === 'Nữ') {
          if (isMaternalCaller) return 'Mợ';
          return targetOlderThanParent ? 'Bác gái' : 'Thím';
        }
        if (isMaternalCaller) return 'Dượng';
        return targetOlderThanParent ? 'Bác trai' : 'Dượng';
      }
      if (isMaternalCaller) {
        return (
          lookupRule(rules, 'Ngang hàng Ngoại', -1, target.gioiTinh) ??
          (target.gioiTinh === 'Nam' ? 'Cậu' : 'Dì')
        );
      }
      const customPaternal = lookupRule(rules, 'Ngang hàng Nội', -1, target.gioiTinh);
      if (customPaternal && !customPaternal.includes('/')) {
        return customPaternal;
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

    if (diff < 0) {
      return target.gioiTinh === 'Nam'
        ? `Cụ ông (trên ${Math.abs(diff)} đời)`
        : `Cụ bà (trên ${Math.abs(diff)} đời)`;
    }
    return `Cháu / Chắt (dưới ${diff} đời)`;
  };

  const aCallsB = inferTitle(
    chosenA,
    memberB,
    chosenB,
    pathA,
    pathB,
    diffAB,
    bViaSpouse,
    aViaSpouse
  );
  const bCallsA = inferTitle(
    chosenB,
    memberA,
    chosenA,
    pathB,
    pathA,
    diffBA,
    aViaSpouse,
    bViaSpouse
  );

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
