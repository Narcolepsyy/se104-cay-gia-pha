import type { GenealogyDatabase, LoiMoi } from '../types/models';
import { apiClient } from './apiClient';

export interface BootstrapPayload {
  database: GenealogyDatabase;
  loiMoi: LoiMoi[];
}

/** `openTreeId`: cây công khai của người khác đang mở, nếu có. */
export function fetchBootstrapApi(openTreeId: string | null) {
  const query = openTreeId ? `?tree=${encodeURIComponent(openTreeId)}` : '';
  return apiClient.get<BootstrapPayload>(`/bootstrap${query}`);
}
