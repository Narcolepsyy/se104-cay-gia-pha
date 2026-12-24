import type { PhieuChiQuy, PhieuThuQuy } from '../types/models';
import { requestJson } from './memberApi';

export type FundPayload = { memberId: string; reasonId: string; date: string; amount: number; note: string; achievementId?: string };
const base = (treeId: string) => `/trees/${encodeURIComponent(treeId)}/fund`;
export const fetchFundReceipts = (treeId: string, signal?: AbortSignal) => requestJson<PhieuThuQuy[]>(`${base(treeId)}/receipts`, { signal });
export const fetchFundDisbursements = (treeId: string, signal?: AbortSignal) => requestJson<PhieuChiQuy[]>(`${base(treeId)}/disbursements`, { signal });
export const fetchFundSummary = (treeId: string, signal?: AbortSignal) => requestJson<{ totalIn: number; totalOut: number; balance: number; byType: unknown[] }>(`${base(treeId)}/summary`, { signal });
export const createFundReceipt = (treeId: string, payload: FundPayload) => requestJson<PhieuThuQuy>(`${base(treeId)}/receipts`, { method: 'POST', body: JSON.stringify(payload) });
export const createFundDisbursement = (treeId: string, payload: FundPayload) => requestJson<PhieuChiQuy>(`${base(treeId)}/disbursements`, { method: 'POST', body: JSON.stringify(payload) });
export const deleteFundReceipt = (treeId: string, id: string) => requestJson(`${base(treeId)}/receipts/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const deleteFundDisbursement = (treeId: string, id: string) => requestJson(`${base(treeId)}/disbursements/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const updateFundReceipt = (treeId: string, id: string, payload: FundPayload) => requestJson<PhieuThuQuy>(`${base(treeId)}/receipts/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
export const updateFundDisbursement = (treeId: string, id: string, payload: FundPayload) => requestJson<PhieuChiQuy>(`${base(treeId)}/disbursements/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
