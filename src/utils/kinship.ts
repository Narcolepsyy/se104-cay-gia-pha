import type { ThanhVien } from '../types/models';

/** Kết quả do máy chủ tính (backend/src/utils/kinship.ts). */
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
