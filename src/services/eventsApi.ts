import type { LoaiSuKienType, MocTuoiMungTho, SuKien } from '../types/models';
import { requestJson } from './memberApi';

export interface EventMemberBrief {
  maThanhVien: string;
  hoTen: string;
  doi: number;
  gioiTinh: 'Nam' | 'Nữ';
  trangThai: 'Còn sống' | 'Đã mất';
}

export interface ApiEventItem extends SuKien {
  displaySolarDate: string;
  nextAnniversary: {
    solarIso: string;
    daysRemaining: number;
    isUrgent: boolean;
  } | null;
  nhanVatChinh?: EventMemberBrief | null;
  nguoiChuTri?: EventMemberBrief | null;
  mocTuoi?: MocTuoiMungTho | null;
  ketThuc?: { maKetThuc: string; ngayGioMat: string } | null;
}

export interface EventsListPayload {
  treeId: string;
  year: number;
  asOf: string;
  todayLunar: { day: number; month: number; year: number; leap: boolean };
  soNgayNhacGioTruoc: number;
  events: ApiEventItem[];
  total: number;
}

export interface LongevityCandidate {
  member: {
    maThanhVien: string;
    hoTen: string;
    doi: number;
    gioiTinh: 'Nam' | 'Nữ';
    ngayGioSinh: string;
  };
  age: number;
  milestone: MocTuoiMungTho;
  hasEvent: boolean;
  existingEventId: string | null;
  suggestedHost: {
    maThanhVien: string;
    hoTen: string;
    doi: number;
  } | null;
  suggestedSolarDate: string;
}

export interface UpcomingEventsPayload {
  treeId: string;
  year: number;
  asOf: string;
  todayLunar: { day: number; month: number; year: number; leap: boolean };
  soNgayNhacGioTruoc: number;
  milestones: MocTuoiMungTho[];
  upcomingAnniversaries: ApiEventItem[];
  upcomingCelebrations: Array<ApiEventItem & { daysRemaining: number }>;
  longevityCandidates: LongevityCandidate[];
}

export function listEventsApi(
  treeId: string,
  params?: {
    year?: number;
    loaiSuKien?: 'all' | LoaiSuKienType;
    thangAmLich?: string | number;
    onlyUpcoming?: boolean;
    asOf?: string;
  },
  signal?: AbortSignal
) {
  const qs = new URLSearchParams();
  if (params?.year) qs.set('year', String(params.year));
  if (params?.loaiSuKien && params.loaiSuKien !== 'all') qs.set('loaiSuKien', params.loaiSuKien);
  if (params?.thangAmLich && params.thangAmLich !== 'all') {
    qs.set('thangAmLich', String(params.thangAmLich));
  }
  if (params?.onlyUpcoming) qs.set('onlyUpcoming', 'true');
  if (params?.asOf) qs.set('asOf', params.asOf);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return requestJson<EventsListPayload>(
    `/trees/${encodeURIComponent(treeId)}/events${suffix}`,
    { signal }
  );
}

export function getUpcomingEventsApi(
  treeId: string,
  params?: { year?: number; asOf?: string; withinDays?: number },
  signal?: AbortSignal
) {
  const qs = new URLSearchParams();
  if (params?.year) qs.set('year', String(params.year));
  if (params?.asOf) qs.set('asOf', params.asOf);
  if (params?.withinDays) qs.set('withinDays', String(params.withinDays));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return requestJson<UpcomingEventsPayload>(
    `/trees/${encodeURIComponent(treeId)}/events/upcoming${suffix}`,
    { signal }
  );
}

export function createEventApi(
  treeId: string,
  input: {
    tenSuKien: string;
    loaiSuKien: LoaiSuKienType;
    maNhanVatChinh: string;
    maNguoiChuTri: string;
    ngayDienRa: string;
    ngayAmLich?: number | null;
    thangAmLich?: number | null;
    maMocTuoi?: string | null;
    diaDiem?: string;
    ghiChu?: string;
  }
) {
  return requestJson<ApiEventItem>(`/trees/${encodeURIComponent(treeId)}/events`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateEventApi(
  treeId: string,
  eventId: string,
  input: {
    tenSuKien?: string;
    loaiSuKien?: LoaiSuKienType;
    maNhanVatChinh?: string;
    maNguoiChuTri?: string;
    ngayDienRa?: string;
    diaDiem?: string;
    ghiChu?: string;
  }
) {
  return requestJson<ApiEventItem>(
    `/trees/${encodeURIComponent(treeId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(input),
    }
  );
}

export function deleteEventApi(treeId: string, eventId: string) {
  return requestJson<{ maSuKien: string }>(
    `/trees/${encodeURIComponent(treeId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
    }
  );
}

export function scanLongevityEventsApi(treeId: string, year: number) {
  return requestJson<{
    year: number;
    createdCount: number;
    createdEvents: ApiEventItem[];
  }>(`/trees/${encodeURIComponent(treeId)}/events/scan-longevity`, {
    method: 'POST',
    body: JSON.stringify({ year }),
  });
}
