import type { LoaiQuanHe, ThanhVien } from '../types/models';

export interface AnchorSelectionInput {
  isEditingFounder: boolean;
  availableAnchors: ThanhVien[];
  currentAnchorId: string;
  pendingPrefillMemberId: string | null;
  isSyncing: boolean;
}

export interface AnchorSelectionResult {
  anchorId: string;
  pendingPrefillMemberId: string | null;
  staleMemberId: string | null;
}

/**
 * Resolves the active anchor member selection (`maThanhVienCu`) without ever silently
 * falling back to another member (e.g. `availableAnchors[0]` / founder `TV001`).
 *
 * - While `isSyncing` is true, keeps an unresolved prefill or existing selection until fetch completes.
 * - Once synced, clears missing/stale selections to `''` and reports `staleMemberId` so the UI
 *   can show an explicit error instead of attaching to the wrong member.
 */
export function resolveAnchorSelection(input: AnchorSelectionInput): AnchorSelectionResult {
  const { isEditingFounder: editingFounder, availableAnchors, currentAnchorId, pendingPrefillMemberId, isSyncing } =
    input;

  if (editingFounder) {
    return {
      anchorId: '',
      pendingPrefillMemberId: null,
      staleMemberId: null,
    };
  }

  const hasId = (id: string) => availableAnchors.some((m) => m.maThanhVien === id);

  if (pendingPrefillMemberId) {
    if (hasId(pendingPrefillMemberId)) {
      return {
        anchorId: pendingPrefillMemberId,
        pendingPrefillMemberId: null,
        staleMemberId: null,
      };
    }
    if (isSyncing) {
      return {
        anchorId: pendingPrefillMemberId,
        pendingPrefillMemberId,
        staleMemberId: null,
      };
    }
    return {
      anchorId: '',
      pendingPrefillMemberId: null,
      staleMemberId: pendingPrefillMemberId,
    };
  }

  if (!currentAnchorId) {
    return {
      anchorId: '',
      pendingPrefillMemberId: null,
      staleMemberId: null,
    };
  }

  if (hasId(currentAnchorId)) {
    return {
      anchorId: currentAnchorId,
      pendingPrefillMemberId: null,
      staleMemberId: null,
    };
  }

  if (isSyncing) {
    return {
      anchorId: currentAnchorId,
      pendingPrefillMemberId: null,
      staleMemberId: null,
    };
  }

  return {
    anchorId: '',
    pendingPrefillMemberId: null,
    staleMemberId: currentAnchorId,
  };
}

export function isChildRelationCode(
  relationCode: string,
  relations: Pick<LoaiQuanHe, 'maLoaiQuanHe' | 'tenLoaiQuanHe'>[]
): boolean {
  const rel = relations.find((r) => r.maLoaiQuanHe === relationCode);
  return relationCode === 'LQH01' || (rel?.tenLoaiQuanHe.toLowerCase().includes('con') ?? false);
}

export function findRecordedSpousesForMember(
  anchorMember: ThanhVien | null,
  membersInTree: ThanhVien[],
  relations: Pick<LoaiQuanHe, 'maLoaiQuanHe' | 'tenLoaiQuanHe'>[],
  excludeMemberId: string | null = null
): ThanhVien[] {
  if (!anchorMember) return [];
  const spouseRelIds = new Set(
    relations
      .filter((r) => {
        const lower = r.tenLoaiQuanHe.toLowerCase();
        return r.maLoaiQuanHe === 'LQH02' || lower.includes('vợ') || lower.includes('chồng');
      })
      .map((r) => r.maLoaiQuanHe)
  );
  return membersInTree.filter(
    (m) =>
      m.maThanhVien !== excludeMemberId &&
      m.maThanhVien !== anchorMember.maThanhVien &&
      ((m.maLoaiQuanHe !== null &&
        spouseRelIds.has(m.maLoaiQuanHe) &&
        m.maThanhVienCu === anchorMember.maThanhVien) ||
        (anchorMember.maLoaiQuanHe !== null &&
          spouseRelIds.has(anchorMember.maLoaiQuanHe) &&
          anchorMember.maThanhVienCu === m.maThanhVien))
  );
}

export function computeExpectedGeneration(
  anchorDisabled: boolean,
  selectedAnchor: ThanhVien | null,
  isChildRelation: boolean
): number | null {
  if (anchorDisabled) return 1;
  if (!selectedAnchor) return null;
  return selectedAnchor.doi + (isChildRelation ? 1 : 0);
}
