import type { KinshipResult } from '../utils/kinship';
import { apiRequest } from './http';

export function resolveKinshipApi(
  treeId: string,
  memberAId: string,
  memberBId: string,
  signal?: AbortSignal
) {
  return apiRequest<KinshipResult>(
    `/trees/${encodeURIComponent(treeId)}/kinship/resolve`,
    {
      method: 'POST',
      body: JSON.stringify({ memberAId, memberBId }),
      signal,
    }
  );
}
