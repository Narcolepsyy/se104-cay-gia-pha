import { requestJson } from './memberApi';

export type DemographicsRow = { nam: number; soLuongSinh: number; soLuongKetHon: number; soLuongMat: number };
export type AchievementReportRow = { nam: number; maLoaiThanhTich: string; tenLoaiThanhTich: string; soLuong: number };
const path = (treeId: string, fromYear: number, toYear: number, kind: string) =>
  `/trees/${encodeURIComponent(treeId)}/reports/${kind}?fromYear=${fromYear}&toYear=${toYear}`;
export const fetchDemographicsReport = (treeId: string, fromYear: number, toYear: number, signal: AbortSignal) =>
  requestJson<DemographicsRow[]>(path(treeId, fromYear, toYear, 'demographics'), { signal });
export const fetchAchievementsReport = (treeId: string, fromYear: number, toYear: number, signal: AbortSignal) =>
  requestJson<AchievementReportRow[]>(path(treeId, fromYear, toYear, 'achievements'), { signal });
