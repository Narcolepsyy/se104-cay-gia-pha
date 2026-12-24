import { fetchTreeGraphApi, type GraphLink, type GraphStats } from '../services/memberApi';
import {
  buildGraphAdjacency,
  buildTreeHierarchy,
  computeLineageIds,
  deriveGraphStats,
  findUnrenderedSpouseLinks,
  type TreeNodeUnit,
} from '../utils/treeGraph';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GitBranch,
  GitCompareArrows,
  Hand,
  Loader2,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { ThanhVien } from '../types/models';
import {
  foldText,
  formatDateVN,
  formatVND,
  formatVNDShort,
  getYearFromIso,
  todayIso,
} from '../utils/format';
import { PrintSheet } from '../components/ui/PrintSheet';
import { MemberProfileDrawer } from '../components/MemberProfileDrawer';
import {
  daysUntilSolarDate,
  firstAnniversaryAfterDeath,
  formatLunarShort,
  getNextAnniversaryInfo,
} from '../utils/lunar';
import { AmbientInkCanvas } from '../components/ui/AmbientInkCanvas';
import { topLayer } from '../hooks/useFocusTrap';
import { isTyping } from '../utils/shortcuts';
import { playBloodlineChime, playSealStamp, playWoodClick } from '../utils/gameAudio';
import { AncestralAvatar, PedigreeLegendBar } from '../components/ui/ArchivalComponents';
import {
  GenderMarkIcon,
  LongevityMedallionIcon,
  MarriageKnotIcon,
  MemorialLotusIcon,
} from '../components/ui/ArchivalIcons';
import { ColumnChart } from '../components/ui/Charts';
import { BrassCorner, CloudDivider } from '../components/ui/HeritageArt';
import { FeedbackBanner } from '../components/ui/Primitives';
import {
  AddButton,
  IconButton,
  PrintButton,
  RetryButton,
  SecondaryButton,
} from '../components/ui/actions';

/** Thẻ của một thành viên trên phả đồ; `compact` chỉ còn họ tên, dùng khi xem toàn cây. */
const ArchivalPlaque: React.FC<{
  member: ThanhVien;
  deathYear?: number;
  occupationName: string;
  compact: boolean;
  isSelected: boolean;
  isHighlighted: boolean;
  /** Người đang được đưa vào giữa màn hình trong số những người tìm thấy */
  isCurrentMatch: boolean;
  isInLineage: boolean;
  isDimmed: boolean;
  isSpouse?: boolean;
  onSelect: (m: ThanhVien) => void;
  onHoverChange: (id: string | null, doi?: number) => void;
}> = React.memo(
  ({
    member,
    deathYear,
    occupationName,
    compact,
    isSelected,
    isHighlighted,
    isCurrentMatch,
    isInLineage,
    isDimmed,
    isSpouse,
    onSelect,
    onHoverChange,
  }) => {
    const birthYear = getYearFromIso(member.ngayGioSinh);
    const deceased = member.trangThai === 'Đã mất';
    const lifespan = `${birthYear} – ${deceased ? deathYear || 'đã mất' : 'nay'}`;

    const cardTone = isCurrentMatch
      ? 'border-action bg-action-soft ring-4 ring-action'
      : isSelected || isInLineage || isHighlighted
        ? 'border-action bg-panel ring-1 ring-action'
        : deceased
          ? 'border-line-strong bg-raised hover:border-action'
          : 'border-line-strong bg-panel hover:border-action';

    return (
      <button
        type="button"
        data-member-id={member.maThanhVien}
        aria-current={isCurrentMatch || undefined}
        title={compact ? `${member.hoTen}, đời ${member.doi}, ${lifespan}` : undefined}
        onClick={() => onSelect(member)}
        onMouseEnter={() => onHoverChange(member.maThanhVien, member.doi)}
        onMouseLeave={() => onHoverChange(null)}
        className={`group seal-press relative rounded-[2px] border ${
          compact ? 'w-[5.4rem] px-1 py-1.5 text-center' : 'w-[14.5rem] px-3 py-2.5 text-left'
        } ${isDimmed ? 'opacity-40' : ''} ${cardTone}`}
      >
        {compact ? (
          <span className="block text-[0.9375rem] font-bold leading-tight text-strong group-hover:text-action">
            {member.hoTen}
          </span>
        ) : (
          <>
            <span className="flex items-center justify-between gap-1 text-xs font-semibold text-muted">
              <span className={isSpouse ? '' : 'text-action'}>
                {isSpouse
                  ? member.gioiTinh === 'Nữ'
                    ? 'Vợ'
                    : 'Chồng'
                  : member.doi === 1
                    ? 'Đời 1, Thủy tổ'
                    : `Đời ${member.doi}`}
              </span>
              <span title={member.gioiTinh}>
                <GenderMarkIcon gender={member.gioiTinh} />
              </span>
            </span>

            <span className="mt-2 flex items-center gap-2.5">
              <AncestralAvatar
                hoTen={member.hoTen}
                gioiTinh={member.gioiTinh}
                trangThai={member.trangThai}
                doi={member.doi}
                isSpouse={isSpouse}
                size="sm"
              />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-bold leading-snug text-strong [overflow-wrap:anywhere] group-hover:text-action">
                  {member.hoTen}
                </span>
                <span className="mt-0.5 block text-xs tabular-nums text-normal">{lifespan}</span>
              </span>
            </span>

            <span className="mt-2 flex items-center justify-between gap-1.5 border-t border-line pt-1.5 text-xs text-muted">
              <span>{occupationName}</span>
              {deceased ? (
                <span className="inline-flex shrink-0 items-center gap-0.5">
                  <MemorialLotusIcon size={12} />
                  Mất
                </span>
              ) : (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-action" title="Còn sống" />
              )}
            </span>
          </>
        )}
      </button>
    );
  }
);
ArchivalPlaque.displayName = 'ArchivalPlaque';

const Stat: React.FC<{
  label: string;
  value: React.ReactNode;
  note: string;
  onOpen?: () => void;
}> = ({ label, value, note, onOpen }) => {
  const Box = onOpen ? 'button' : 'div';
  return (
    <Box
      {...(onOpen && { type: 'button' as const, onClick: onOpen })}
      className={`flex flex-col items-start justify-start border-line px-5 py-2.5 text-left sm:px-6 ${onOpen ? 'hover:bg-raised' : ''}`}
    >
      <span className="text-sm text-muted">{label}</span>
      <span className="text-xl font-bold tabular-nums text-strong">{value}</span>
      <span className="text-sm text-normal">{note}</span>
    </Box>
  );
};

const MIN_ZOOM = 0.35;
/** Mức nhỏ nhất mà chữ trên thẻ còn đọc được, dùng khi mới mở cây. */
const READABLE_ZOOM = 0.93;
const MAX_ZOOM = 1.4;

export const DashboardTreePage: React.FC = () => {
  const {
    db,
    activeTree,
    treeDeaths,
    treeEvents,
    treeAchievements,
    fundSummary,
    soNgayNhacGio,
    navigate,
    canAccess,
    canWrite,
    theme,
  } = useGenealogy();

  const [treeMembers, setTreeMembers] = useState<ThanhVien[]>([]);
  const [graphLinks, setGraphLinks] = useState<GraphLink[]>([]);
  const [graphStats, setGraphStats] = useState<GraphStats | null>(null);
  const [graphLoading, setGraphLoading] = useState<boolean>(false);
  const [graphError, setGraphError] = useState<string>('');
  const [errorHidden, setErrorHidden] = useState(false);
  const [retryKey, setRetryKey] = useState<number>(0);

  const [searchText, setSearchText] = useState('');
  const [maxGenFilter, setMaxGenFilter] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  /** Xem toàn cây: thẻ thu gọn, ẩn cột bên phải để cả cây vừa một màn hình. */
  const [overview, setOverview] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const centeredTreeRef = useRef<string | null>(null);

  const showFund = canAccess('quy-dong-ho') && Boolean(activeTree?.thuocQuanLy);
  const statCount = 2 + Number(showFund) + Number(canAccess('su-kien'));
  const statColumns = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' }[statCount];
  const activeTreeId = activeTree?.maCayGiaPha ?? null;

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    setSelectedMemberId(null);
    setHoveredMemberId(null);
    setMaxGenFilter(null);
    setTreeMembers([]);
    setGraphLinks([]);
    setGraphStats(null);
    setGraphError('');
    setErrorHidden(false);
    setOverview(false);
    centeredTreeRef.current = null;

    if (!activeTreeId) {
      setGraphLoading(false);
      return;
    }

    const controller = new AbortController();
    setGraphLoading(true);

    void fetchTreeGraphApi(activeTreeId, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted || requestId !== requestIdRef.current || result.aborted) {
        return;
      }
      setGraphLoading(false);
      if (result.ok && Array.isArray(result.data?.members) && Array.isArray(result.data?.links)) {
        setTreeMembers(result.data.members);
        setGraphLinks(result.data.links);
        setGraphStats(result.data.stats ?? deriveGraphStats(result.data.members));
      } else {
        setGraphError(result.message || 'Không thể tải dữ liệu sơ đồ gia phả.');
      }
    });

    return () => {
      controller.abort();
    };
  }, [activeTreeId, retryKey]);

  const isLight = theme === 'light';

  const effectiveStats = useMemo(
    () => graphStats ?? deriveGraphStats(treeMembers),
    [graphStats, treeMembers]
  );

  const maxAvailableGen = useMemo(() => {
    if (effectiveStats.byGeneration.length > 0) {
      return effectiveStats.byGeneration[effectiveStats.byGeneration.length - 1].generation;
    }
    return treeMembers.reduce((mx, m) => Math.max(mx, m.doi), 1);
  }, [effectiveStats.byGeneration, treeMembers]);

  const stepZoom = (direction: 1 | -1) => {
    playWoodClick();
    setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(z + direction * 0.08).toFixed(2))));
  };

  // Phím tắt [ và ] để thu phóng phả đồ
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || topLayer()) return;
      if (e.key === '[') stepZoom(-1);
      else if (e.key === ']') stepZoom(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  /** Tỉ lệ để cả cây vừa chiều ngang khung, không nhỏ hơn `minZoom`. */
  const fittingZoom = (minZoom: number) => {
    const frame = scrollContainerRef.current;
    const tree = treeContentRef.current;
    if (!frame || !tree) return 1;
    const frameStyle = getComputedStyle(frame);
    const free =
      frame.clientWidth - parseFloat(frameStyle.paddingLeft) - parseFloat(frameStyle.paddingRight);
    const treeWidth = tree.getBoundingClientRect().width / zoom;
    return Math.min(1, Math.max(minZoom, Math.floor((free / treeWidth) * 100) / 100));
  };

  const toggleOverview = () => {
    playWoodClick();
    setOverview((prev) => !prev);
  };

  // Đổi kiểu thẻ xong mới đo được cây rộng bao nhiêu
  useLayoutEffect(() => {
    if (treeMembers.length === 0) return;
    setZoom(fittingZoom(overview ? MIN_ZOOM : READABLE_ZOOM));
    setCenterRequest((n) => n + 1);
  }, [overview]);

  /** Đưa cặp Thủy tổ về giữa khung nhìn. */
  const centerFounder = () => {
    const frame = scrollContainerRef.current;
    const couple = treeContentRef.current?.querySelector('[data-member-id]')?.parentElement;
    if (!frame || !couple) return;
    const frameBox = frame.getBoundingClientRect();
    const coupleBox = couple.getBoundingClientRect();
    frame.scrollLeft += coupleBox.left + coupleBox.width / 2 - (frameBox.left + frameBox.width / 2);
  };

  // Thu phóng thì giữ nguyên chỗ đang nhìn ở giữa khung
  const previousZoomRef = useRef(zoom);
  useLayoutEffect(() => {
    const frame = scrollContainerRef.current;
    if (frame) {
      const half = frame.clientWidth / 2;
      frame.scrollLeft = ((frame.scrollLeft + half) * zoom) / previousZoomRef.current - half;
    }
    previousZoomRef.current = zoom;
  }, [zoom]);

  const [centerRequest, setCenterRequest] = useState(0);
  useLayoutEffect(() => {
    if (centerRequest > 0) centerFounder();
  }, [centerRequest]);

  // Lần mở đầu: thu vừa khung nhưng chữ vẫn phải đọc được, Thủy tổ ở giữa
  useEffect(() => {
    if (!activeTreeId || graphLoading || graphError || treeMembers.length === 0) return;
    if (centeredTreeRef.current === activeTreeId) return;
    centeredTreeRef.current = activeTreeId;
    setZoom(fittingZoom(READABLE_ZOOM));
    setCenterRequest((n) => n + 1);
  }, [activeTreeId, graphLoading, graphError, treeMembers.length]);

  // Phần cây còn khuất hai bên, để hiện nút xem tiếp và câu chỉ dẫn kéo
  const [hiddenSides, setHiddenSides] = useState({ left: false, right: false });
  const measureHiddenSides = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setHiddenSides((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);
  useEffect(() => {
    measureHiddenSides();
    window.addEventListener('resize', measureHiddenSides);
    return () => window.removeEventListener('resize', measureHiddenSides);
  });

  const panSideways = (direction: 1 | -1) => {
    const el = scrollContainerRef.current;
    el?.scrollBy({ left: direction * el.clientWidth * 0.7, behavior: 'smooth' });
  };

  const dragStateRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
  });
  const [isDragging, setIsDragging] = useState(false);

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    dragStateRef.current = {
      dragging: true,
      moved: false,
      startX: e.pageX,
      startY: e.pageY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
    setIsDragging(true);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.dragging) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    e.preventDefault();
    const dx = e.pageX - dragStateRef.current.startX;
    const dy = e.pageY - dragStateRef.current.startY;
    if (Math.abs(dx) + Math.abs(dy) > 5) dragStateRef.current.moved = true;
    el.scrollLeft = dragStateRef.current.scrollLeft - dx;
    el.scrollTop = dragStateRef.current.scrollTop - dy;
  };

  /** Kéo bắt đầu từ một thẻ thành viên thì thả ra không mở hồ sơ của người đó. */
  const handleCanvasClick = (e: React.MouseEvent) => {
    if (!dragStateRef.current.moved) return;
    dragStateRef.current.moved = false;
    e.stopPropagation();
    e.preventDefault();
  };

  const handleCanvasMouseUp = () => {
    dragStateRef.current.dragging = false;
    setIsDragging(false);
  };

  const occupationById = useMemo(
    () => new Map(db.ngheNghiep.map((n) => [n.maNgheNghiep, n.tenNgheNghiep])),
    [db.ngheNghiep]
  );
  const deathByMemberId = useMemo(
    () => new Map(treeDeaths.map((k) => [k.maThanhVien, k])),
    [treeDeaths]
  );
  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );

  const adjacency = useMemo(
    () => buildGraphAdjacency(treeMembers, graphLinks),
    [treeMembers, graphLinks]
  );

  const activeLineageIds = useMemo(
    () => computeLineageIds(hoveredMemberId, adjacency, memberById),
    [hoveredMemberId, adjacency, memberById]
  );

  const hoveredMember = hoveredMemberId ? (memberById.get(hoveredMemberId) ?? null) : null;

  const effectiveMaxGen =
    maxGenFilter === null ? maxAvailableGen : Math.min(maxGenFilter, maxAvailableGen);
  const treeUnits = useMemo(
    () => buildTreeHierarchy(treeMembers, effectiveMaxGen, graphLinks, adjacency),
    [treeMembers, effectiveMaxGen, graphLinks, adjacency]
  );

  const crossBranchSpouseLinks = useMemo(
    () => findUnrenderedSpouseLinks(treeUnits, graphLinks),
    [treeUnits, graphLinks]
  );

  const treeContentRef = useRef<HTMLDivElement>(null);
  const searchBarRef = useRef<HTMLElement>(null);
  const [crossSpouseSegments, setCrossSpouseSegments] = useState<
    Array<{
      key: string;
      source: string;
      target: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }>
  >([]);

  useLayoutEffect(() => {
    if (crossBranchSpouseLinks.length === 0) {
      setCrossSpouseSegments((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const container = treeContentRef.current;
    if (!container) return;

    const measure = () => {
      const getTopCenter = (memberId: string) => {
        const el = container.querySelector(
          `[data-member-id="${CSS.escape ? CSS.escape(memberId) : memberId}"]`
        ) as HTMLElement | null;
        if (!el) return null;
        let x = el.offsetLeft + el.offsetWidth / 2;
        let y = el.offsetTop;
        let parent = el.offsetParent as HTMLElement | null;
        while (parent && parent !== container) {
          x += parent.offsetLeft;
          y += parent.offsetTop;
          parent = parent.offsetParent as HTMLElement | null;
        }
        if (parent !== container) return null;
        return { x, y };
      };

      const next: Array<{
        key: string;
        source: string;
        target: string;
        x1: number;
        y1: number;
        x2: number;
        y2: number;
      }> = [];
      for (const link of crossBranchSpouseLinks) {
        const p1 = getTopCenter(link.source);
        const p2 = getTopCenter(link.target);
        if (!p1 || !p2) continue;
        next.push({
          key: `${link.source}__${link.target}`,
          source: link.source,
          target: link.target,
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
        });
      }
      setCrossSpouseSegments(next);
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
  }, [crossBranchSpouseLinks, treeUnits]);

  const searchKey = foldText(searchText);
  const matches = useMemo(
    () => (searchKey ? treeMembers.filter((m) => foldText(m.hoTen).includes(searchKey)) : []),
    [treeMembers, searchKey]
  );
  const matchedIds = useMemo(() => new Set(matches.map((m) => m.maThanhVien)), [matches]);
  const [matchIndex, setMatchIndex] = useState(0);
  const matchPosition = ((matchIndex % matches.length) + matches.length) % matches.length;
  const currentMatch = matches[matchPosition] ?? null;
  const stepMatch = (direction: 1 | -1) => setMatchIndex((index) => index + direction);

  // Người vừa tìm thấy thuộc đời đang ẩn thì mở lại đủ đời; người dùng tự chọn đời sau đó thì giữ nguyên
  useEffect(() => {
    if (!currentMatch) return;
    setMaxGenFilter((max) => (max !== null && currentMatch.doi > max ? null : max));
  }, [currentMatch, matchIndex, searchKey]);

  // Đưa người vừa tìm thấy vào giữa màn hình; mỗi phím gõ thêm lại đợi ngừng gõ rồi mới cuộn
  useEffect(() => {
    if (!currentMatch) return;
    const timer = window.setTimeout(() => {
      const card = treeContentRef.current?.querySelector<HTMLElement>(
        `[data-member-id="${CSS.escape(currentMatch.maThanhVien)}"]`
      );
      if (!card) return;
      // Chừa chỗ cho khung tìm kiếm đang dính phía trên, nhất là trên màn hình nhỏ
      card.style.scrollMarginTop = `${searchBarRef.current?.offsetHeight ?? 0}px`;
      card.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [currentMatch, matchIndex, searchText, effectiveMaxGen, overview]);

  const upcomingGio = useMemo(() => {
    return treeEvents
      .filter((e) => e.loaiSuKien === 'Giỗ' && e.ngayAmLich && e.thangAmLich)
      .map((e) => {
        const death = deathByMemberId.get(e.maNhanVatChinh);
        const next = getNextAnniversaryInfo(e.ngayAmLich!, e.thangAmLich!).solarIso;
        const first =
          death && firstAnniversaryAfterDeath(e.ngayAmLich!, e.thangAmLich!, death.ngayGioMat);
        const solarIso = first && first > next ? first : next;
        return {
          event: e,
          member: memberById.get(e.maNhanVatChinh),
          host: memberById.get(e.maNguoiChuTri),
          solarIso,
          daysRemaining: daysUntilSolarDate(solarIso),
        };
      })
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [treeEvents, memberById, deathByMemberId]);

  const urgentGioCount = upcomingGio.filter((g) => g.daysRemaining <= soNgayNhacGio).length;
  const longevityEvents = useMemo(
    () =>
      treeEvents
        .filter((e) => e.loaiSuKien === 'Mừng thọ')
        .map((event) => ({ event, days: daysUntilSolarDate(event.ngayDienRa) }))
        // Lễ sắp tới đứng trước, sau đó đến lễ vừa tổ chức gần nhất
        .sort(
          (a, b) => Number(a.days < 0) - Number(b.days < 0) || Math.abs(a.days) - Math.abs(b.days)
        ),
    [treeEvents]
  );

  const milestoneAges = db.mocTuoiMungTho.map((m) => m.tuoiMungTho);
  const longevityRange =
    milestoneAges.length > 0
      ? `Từ ${Math.min(...milestoneAges)} đến ${Math.max(...milestoneAges)} tuổi`
      : 'Chưa có mốc tuổi';

  const livingCount = effectiveStats.living;
  const deceasedCount = effectiveStats.deceased;

  const handlePlaqueHover = useCallback((id: string | null, doi?: number) => {
    setHoveredMemberId(id);
    if (id && doi) playBloodlineChime(doi);
  }, []);

  const handleSelectPlaque = useCallback((m: ThanhVien) => {
    playSealStamp();
    setSelectedMemberId(m.maThanhVien);
  }, []);

  /** Các dòng của bản in: mỗi thành viên trong dòng họ một dòng, con đứng ngay dưới cha mẹ. */
  const printRows = (units: TreeNodeUnit[]): TreeNodeUnit[] =>
    units.flatMap((unit) => [unit, ...printRows(unit.children)]);
  const withLifespan = (m: ThanhVien) => {
    const death = deathByMemberId.get(m.maThanhVien);
    const end = death
      ? getYearFromIso(death.ngayGioMat)
      : m.trangThai === 'Đã mất'
        ? 'đã mất'
        : 'nay';
    return `${m.hoTen} (${getYearFromIso(m.ngayGioSinh)} – ${end})`;
  };

  const renderUnit = (unit: TreeNodeUnit): React.ReactNode => {
    const deathPrimary = deathByMemberId.get(unit.primary.maThanhVien);
    const primaryInLineage = activeLineageIds
      ? activeLineageIds.has(unit.primary.maThanhVien)
      : false;
    const primaryDimmed = activeLineageIds ? !primaryInLineage : false;
    return (
      <div key={unit.primary.maThanhVien} className="flex flex-col items-center">
        <div className="flex items-center">
          <ArchivalPlaque
            member={unit.primary}
            deathYear={deathPrimary ? getYearFromIso(deathPrimary.ngayGioMat) : undefined}
            occupationName={occupationById.get(unit.primary.maNgheNghiep) ?? ''}
            isSelected={selectedMemberId === unit.primary.maThanhVien}
            isHighlighted={matchedIds.has(unit.primary.maThanhVien)}
            isCurrentMatch={currentMatch?.maThanhVien === unit.primary.maThanhVien}
            isInLineage={primaryInLineage}
            isDimmed={primaryDimmed}
            compact={overview}
            onSelect={handleSelectPlaque}
            onHoverChange={handlePlaqueHover}
          />
          {unit.spouses.map((sp) => {
            const deathSp = deathByMemberId.get(sp.maThanhVien);
            const spInLineage = activeLineageIds ? activeLineageIds.has(sp.maThanhVien) : false;
            const spDimmed = activeLineageIds ? !spInLineage : false;
            return (
              <React.Fragment key={sp.maThanhVien}>
                <div className="flex items-center" title="Vợ chồng">
                  <div
                    className={`h-[1.5px] ${overview ? 'w-0.5' : 'w-2.5'} ${
                      primaryInLineage && spInLineage ? 'bg-action' : 'bg-gold'
                    }`}
                  />
                  <MarriageKnotIcon
                    size={overview ? 14 : 24}
                    className={`shrink-0 transition-opacity ${
                      primaryDimmed && spDimmed ? 'opacity-35' : 'opacity-100'
                    }`}
                  />
                  <div
                    className={`h-[1.5px] ${overview ? 'w-0.5' : 'w-2.5'} ${
                      primaryInLineage && spInLineage ? 'bg-action' : 'bg-gold'
                    }`}
                  />
                </div>
                <ArchivalPlaque
                  member={sp}
                  deathYear={deathSp ? getYearFromIso(deathSp.ngayGioMat) : undefined}
                  occupationName={occupationById.get(sp.maNgheNghiep) ?? ''}
                  isSelected={selectedMemberId === sp.maThanhVien}
                  isHighlighted={matchedIds.has(sp.maThanhVien)}
                  isCurrentMatch={currentMatch?.maThanhVien === sp.maThanhVien}
                  isInLineage={spInLineage}
                  isDimmed={spDimmed}
                  isSpouse
                  compact={overview}
                  onSelect={handleSelectPlaque}
                  onHoverChange={handlePlaqueHover}
                />
              </React.Fragment>
            );
          })}
        </div>

        {unit.children.length > 0 && (
          <div className="flex flex-col items-center">
            <div className={`w-px bg-gold ${overview ? 'h-4' : 'h-7'}`} />
            <div
              className={`relative flex items-start justify-center ${overview ? 'gap-2' : 'gap-6'}`}
            >
              {unit.children.map((child, idx) => {
                const isOnly = unit.children.length === 1;
                const isFirst = idx === 0;
                const isLast = idx === unit.children.length - 1;
                return (
                  <div
                    key={child.primary.maThanhVien}
                    className="relative flex flex-col items-center"
                  >
                    {!isOnly && (
                      <div
                        className="absolute top-0 h-px bg-gold"
                        style={{
                          left: isFirst ? '50%' : overview ? '-4px' : '-12px',
                          right: isLast ? '50%' : overview ? '-4px' : '-12px',
                        }}
                      />
                    )}
                    <div className={`w-px bg-gold ${overview ? 'h-4' : 'h-7'}`} />
                    {renderUnit(child)}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-1 flex-col min-w-0 bg-page">
      {!selectedMemberId && (
        <PrintSheet
          title="PHẢ ĐỒ HUYẾT THỐNG"
          subtitle={activeTree?.tenCayGiaPha}
          criteria={[
            `${effectiveStats.total} thành viên, ${effectiveStats.generations} đời. Ngày in: ${formatDateVN(todayIso())}`,
          ]}
        >
          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: '9%' }}>Đời</th>
                <th>Thành viên</th>
                <th style={{ width: '40%' }}>Vợ, chồng</th>
              </tr>
            </thead>
            <tbody>
              {printRows(treeUnits).map(({ primary, spouses }) => (
                <tr key={primary.maThanhVien}>
                  <td style={{ textAlign: 'center' }}>{primary.doi}</td>
                  <td>
                    <div style={{ marginLeft: `${(primary.doi - 1) * 14}pt` }}>
                      {withLifespan(primary)}
                    </div>
                  </td>
                  <td>{spouses.map(withLifespan).join('; ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </PrintSheet>
      )}
      {graphError && !errorHidden && (
        <div className="px-5 pt-4 sm:px-7 [&>div]:mb-0">
          <FeedbackBanner
            type="error"
            message={graphError}
            onRetry={() => setRetryKey((k) => k + 1)}
            onClose={() => setErrorHidden(true)}
          />
        </div>
      )}
      <section
        ref={searchBarRef}
        className={`no-print flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line bg-panel px-5 py-3 sm:px-7 ${
          searchKey ? 'sticky top-[3.15rem] z-20' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="text-xs text-muted">
            Phả đồ trực quan, {activeTree?.loaiCay ?? 'Họ Nội'}, mã cây {activeTree?.maCayGiaPha}
          </div>
          <h1 className="truncate text-2xl font-bold tracking-tight text-strong">
            {activeTree?.tenCayGiaPha ?? 'Phả đồ trực quan'}
          </h1>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              aria-label="Tìm thành viên trên phả đồ"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setMatchIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || matches.length === 0) return;
                e.preventDefault();
                stepMatch(e.shiftKey ? -1 : 1);
              }}
              placeholder="Tìm trên phả đồ"
              className="heritage-input !pl-8"
            />
          </div>
          {canAccess('xung-ho') && (
            <SecondaryButton
              icon={<GitCompareArrows className="h-4 w-4" />}
              onClick={() => navigate('xung-ho')}
            >
              Tra cứu xưng hô
            </SecondaryButton>
          )}
          <PrintButton onClick={() => window.print()} />
          {canWrite('tiep-nhan') && (
            <AddButton onClick={() => navigate('tiep-nhan')}>Thêm thành viên</AddButton>
          )}
        </div>
        {searchKey && !graphLoading && !graphError && (
          <div
            role="status"
            className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[2px] border border-l-4 border-line border-l-action bg-action-soft px-4 py-2 text-sm text-strong"
          >
            {currentMatch ? (
              <>
                <span className="min-w-0 flex-1 basis-52">
                  Tìm thấy <strong>{matches.length}</strong> thành viên khớp với “{searchText.trim()}
                  ”. Đang xem <strong>{currentMatch.hoTen}</strong>, đời {currentMatch.doi}
                  {matches.length > 1 && ` (người thứ ${matchPosition + 1}/${matches.length})`}.
                  {currentMatch.doi > effectiveMaxGen &&
                    ` Người này đang ẩn vì phả đồ chỉ hiện đến đời ${effectiveMaxGen}.`}
                </span>
                {matches.length > 1 && (
                  <div className="flex gap-1.5">
                    <SecondaryButton
                      compact
                      title="Người trước (Shift+Enter trong ô tìm)"
                      icon={<ChevronLeft className="h-4 w-4" />}
                      onClick={() => stepMatch(-1)}
                    >
                      Người trước
                    </SecondaryButton>
                    <SecondaryButton
                      compact
                      title="Người kế tiếp (Enter trong ô tìm)"
                      icon={<ChevronRight className="h-4 w-4" />}
                      onClick={() => stepMatch(1)}
                    >
                      Người kế tiếp
                    </SecondaryButton>
                  </div>
                )}
              </>
            ) : (
              <span>Không có thành viên nào trên phả đồ khớp với “{searchText.trim()}”.</span>
            )}
          </div>
        )}
      </section>

      <section
        className={`no-print grid grid-cols-2 border-b ${statColumns} divide-x divide-line border-line bg-panel max-sm:[&>*:nth-child(n+3)]:border-t`}
      >
        <Stat
          label="Tổng số thành viên"
          value={graphLoading || graphError ? '—' : effectiveStats.total}
          note={
            graphLoading
              ? 'Đang tải...'
              : graphError
                ? 'Chưa tải được'
                : `${livingCount} còn sống, ${deceasedCount} đã mất`
          }
        />
        <Stat
          label="Số đời"
          value={graphLoading || graphError ? '—' : effectiveStats.generations}
          note={`${treeAchievements.length} thành tích đã ghi`}
        />
        {showFund && (
          <Stat
            label="Số dư quỹ dòng họ"
            value={formatVND(fundSummary.balance)}
            note={`Thu ${formatVNDShort(fundSummary.totalIn)}, chi ${formatVNDShort(fundSummary.totalOut)}`}
            onOpen={() => navigate('quy-dong-ho')}
          />
        )}
        {canAccess('su-kien') && (
          <Stat
            label="Lịch giỗ cận kề"
            value={urgentGioCount}
            note={`ngày giỗ trong ${soNgayNhacGio} ngày tới`}
            onOpen={() => navigate('su-kien')}
          />
        )}
      </section>
      <div className="flex flex-1 flex-col xl:flex-row min-h-0">
        <section className="handscroll-canvas relative flex min-w-0 flex-1 flex-col justify-between overflow-hidden">
          <img
            src={isLight ? '/art/login-game-stage-light.jpg' : '/art/login-game-stage.jpg'}
            alt=""
            aria-hidden="true"
            className="animate-mist-drift pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover object-bottom opacity-[0.12]"
          />
          <AmbientInkCanvas
            theme={isLight ? 'paper' : 'twilight'}
            count={10}
            className="pointer-events-none absolute inset-0 z-[1] h-full w-full opacity-75"
          />
          <BrassCorner position="tl" />
          <BrassCorner position="tr" />

          <div className="no-print relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 pb-2 pt-4">
            <h2 className="text-sm font-bold text-strong">Phả đồ huyết thống</h2>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <select
                aria-label="Phạm vi đời hiển thị"
                value={maxGenFilter === null ? 'all' : String(maxGenFilter)}
                onChange={(e) =>
                  setMaxGenFilter(e.target.value === 'all' ? null : Number(e.target.value))
                }
                className="heritage-input !min-h-8 !w-auto !py-1"
              >
                <option value="all">Hiện cả {maxAvailableGen} đời</option>
                {Array.from({ length: maxAvailableGen }, (_, i) => i + 1).map((g) => (
                  <option key={g} value={String(g)}>
                    Đời 1 đến đời {g}
                  </option>
                ))}
              </select>
              <IconButton icon={ZoomOut} label="Thu nhỏ (phím [)" onClick={() => stepZoom(-1)} />
              <span className="w-11 text-center tabular-nums text-normal">
                {Math.round(zoom * 100)}%
              </span>
              <IconButton icon={ZoomIn} label="Phóng to (phím ])" onClick={() => stepZoom(1)} />
              <SecondaryButton compact aria-pressed={overview} onClick={toggleOverview}>
                {overview ? 'Xem thẻ chi tiết' : 'Xem toàn cây'}
              </SecondaryButton>
            </div>
          </div>

          {(hiddenSides.left || hiddenSides.right) && (
            <div className="no-print relative z-10 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-6 text-sm text-normal">
              <p className="flex min-w-0 flex-1 basis-52 items-center gap-1.5">
                <Hand className="h-4 w-4 shrink-0" />
                Cây còn các nhánh hai bên: giữ chuột và kéo ngang để xem, hoặc bấm “Xem toàn cây”.
              </p>
              <div className="flex gap-1.5">
                <IconButton
                  icon={ChevronLeft}
                  label="Xem nhánh bên trái"
                  disabled={!hiddenSides.left}
                  onClick={() => panSideways(-1)}
                />
                <IconButton
                  icon={ChevronRight}
                  label="Xem nhánh bên phải"
                  disabled={!hiddenSides.right}
                  onClick={() => panSideways(1)}
                />
              </div>
            </div>
          )}
          <div
            ref={scrollContainerRef}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseUp}
            onClickCapture={handleCanvasClick}
            onScroll={measureHiddenSides}
            className={`relative z-10 flex-1 overflow-auto px-6 py-7 min-h-[520px] ${
              isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
            }`}
          >
            {graphLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col items-center justify-center py-24 text-center"
              >
                <Loader2 className="h-8 w-8 animate-spin text-action" />
                <p className="mt-3 text-base font-semibold text-strong">
                  Đang tải sơ đồ gia phả...
                </p>
                <p className="mt-1 text-sm text-muted">Vui lòng chờ trong giây lát.</p>
              </div>
            ) : graphError ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <GitBranch className="h-9 w-9 text-muted" />
                <p className="mt-3 text-lg font-semibold text-strong">Chưa tải được phả đồ</p>
                <p className="mt-1 max-w-md text-sm text-muted">{graphError}</p>
                <RetryButton className="mt-4" onClick={() => setRetryKey((k) => k + 1)} />
              </div>
            ) : treeUnits.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <GitBranch className="h-9 w-9 text-muted" />
                <p className="mt-3 text-lg font-semibold text-strong">
                  Cây gia phả chưa có thành viên
                </p>
                <p className="mt-1 text-sm text-muted">
                  Hãy thêm Thủy tổ (đời 1) ở màn hình Tiếp nhận thành viên.
                </p>
                {canWrite('tiep-nhan') && (
                  <AddButton className="mt-4" onClick={() => navigate('tiep-nhan')}>
                    Thêm Thủy tổ
                  </AddButton>
                )}
              </div>
            ) : (
              <div className="flex min-w-max justify-center pb-10">
                <div ref={treeContentRef} className="relative inline-flex gap-10" style={{ zoom }}>
                  {crossSpouseSegments.length > 0 && (
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible"
                    >
                      {crossSpouseSegments.map((seg) => {
                        const bothInLineage =
                          activeLineageIds !== null &&
                          activeLineageIds.has(seg.source) &&
                          activeLineageIds.has(seg.target);
                        const dimmed =
                          activeLineageIds !== null &&
                          !activeLineageIds.has(seg.source) &&
                          !activeLineageIds.has(seg.target);
                        const midX = (seg.x1 + seg.x2) / 2;
                        const arcLift = Math.min(
                          48,
                          Math.max(18, Math.abs(seg.x2 - seg.x1) * 0.08)
                        );
                        const ctrlY = Math.min(seg.y1, seg.y2) - arcLift;
                        const knotY = 0.25 * seg.y1 + 0.5 * ctrlY + 0.25 * seg.y2;
                        const stroke = bothInLineage ? 'var(--action)' : 'var(--gold)';
                        return (
                          <g
                            key={seg.key}
                            data-spouse-edge={`${seg.source}:${seg.target}`}
                            opacity={dimmed ? 0.25 : bothInLineage ? 1 : 0.72}
                          >
                            <path
                              d={`M ${seg.x1} ${seg.y1} Q ${midX} ${ctrlY} ${seg.x2} ${seg.y2}`}
                              fill="none"
                              stroke={stroke}
                              strokeWidth={bothInLineage ? 2.2 : 1.5}
                              strokeDasharray="6 4"
                            />
                            <polygon
                              points={`${midX},${knotY - 5} ${midX + 5},${knotY} ${midX},${knotY + 5} ${midX - 5},${knotY}`}
                              fill={stroke}
                            />
                          </g>
                        );
                      })}
                    </svg>
                  )}
                  {treeUnits.map(renderUnit)}
                </div>
              </div>
            )}
          </div>

          {hoveredMember && activeLineageIds && (
            <div className="animate-unfurl pointer-events-none absolute bottom-12 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-[2px] border border-action bg-panel px-4 py-1.5 text-sm text-strong">
              <strong>{hoveredMember.hoTen}</strong>, đời {hoveredMember.doi}:{' '}
              {activeLineageIds.size - 1} người cùng dòng cha mẹ và con đang được làm nổi
            </div>
          )}

          <PedigreeLegendBar />
        </section>

        {/* Cột phải nhường chỗ khi xem toàn cây */}
        <aside
          className={`${overview ? 'xl:hidden' : ''} w-full shrink-0 border-t xl:w-[328px] xl:border-l xl:border-t-0 flex flex-col justify-between border-line bg-panel`}
        >
          <div className="divide-y divide-line">
            {effectiveStats.byGeneration.length > 0 && (
              <div className="px-5 py-4">
                <ColumnChart
                  title="Thành viên theo đời"
                  unit="người"
                  wholeNumbers
                  series={[{ name: 'Thành viên', color: 1 }]}
                  groups={effectiveStats.byGeneration.map((row) => ({
                    label: `Đời ${row.generation}`,
                    values: [row.count],
                  }))}
                />
              </div>
            )}
            {canAccess('su-kien') && (
              <div className="p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-sm font-bold text-strong">
                    <MemorialLotusIcon size={16} className="text-muted" />
                    <span>Lịch giỗ âm lịch</span>
                  </h2>
                  <span className="text-sm text-muted">Nhắc {soNgayNhacGio} ngày</span>
                </div>

                {upcomingGio.length === 0 ? (
                  <p className="text-sm text-muted">Chưa có lịch giỗ trong phả hệ.</p>
                ) : (
                  <div className="space-y-4">
                    {upcomingGio
                      .slice(0, 3)
                      .map(({ event, member, host, solarIso, daysRemaining }) => {
                        const isUrgent = daysRemaining <= soNgayNhacGio;
                        return (
                          <div
                            key={event.maSuKien}
                            className="pb-3 border-b last:border-b-0 last:pb-0 border-line"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-strong">
                                {formatLunarShort(event.ngayAmLich, event.thangAmLich)}
                              </span>
                              <span
                                className={`rounded-[2px] border px-1.5 py-0.5 text-xs font-medium ${
                                  isUrgent
                                    ? 'border-warning/40 bg-warning-soft text-warning'
                                    : 'border-line text-muted'
                                }`}
                              >
                                {daysRemaining === 0 ? 'Hôm nay' : `Còn ${daysRemaining} ngày`}
                              </span>
                            </div>
                            <div className="mt-1 text-sm font-bold text-strong">
                              Giỗ {member?.hoTen ?? event.tenSuKien}
                            </div>
                            <div className="mt-0.5 text-sm text-normal">
                              Dương lịch: {formatDateVN(solarIso)}, {event.diaDiem}
                            </div>
                            <div className="mt-0.5 text-sm text-muted">
                              Chủ trì: {host?.hoTen ?? 'Chưa phân công'}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}

                {canAccess('su-kien') && (
                  <SecondaryButton
                    compact
                    className="mt-4 w-full"
                    onClick={() => navigate('su-kien')}
                  >
                    Xem toàn bộ lịch sự kiện
                  </SecondaryButton>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      <section className="no-print grid grid-cols-1 divide-y divide-line border-t border-line bg-panel xl:grid-cols-2 xl:divide-x xl:divide-y-0">
        {canAccess('su-kien') && (
          <div className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-strong">
                <LongevityMedallionIcon size={16} className="text-muted" />
                <span>Lễ mừng thọ</span>
              </h2>
              <span className="text-sm text-muted">{longevityRange}</span>
            </div>

            {longevityEvents.length === 0 ? (
              <p className="text-sm text-muted">Chưa có lễ mừng thọ nào trong lịch.</p>
            ) : (
              <div className="space-y-2.5">
                {longevityEvents.slice(0, 2).map(({ event: ev, days }) => {
                  const person = memberById.get(ev.maNhanVatChinh);
                  const milestone = db.mocTuoiMungTho.find((m) => m.maMocTuoi === ev.maMocTuoi);
                  return (
                    <div
                      key={ev.maSuKien}
                      className="rounded-[2px] border border-line bg-warning-soft p-3.5"
                    >
                      <div className="text-sm font-semibold text-warning">
                        {milestone
                          ? `${milestone.danhHieuMungTho}, ${milestone.tuoiMungTho} tuổi`
                          : 'Mừng thọ đầu xuân'}
                      </div>
                      <div className="mt-1 text-sm font-bold text-strong">
                        {person?.hoTen ?? ev.tenSuKien}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-normal">
                        {days < 0 ? 'Đã tổ chức' : 'Dự kiến tổ chức'} ngày{' '}
                        {formatDateVN(ev.ngayDienRa)} (
                        {formatLunarShort(ev.ngayAmLich, ev.thangAmLich)}) tại {ev.diaDiem}.
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {activeTree?.moTaLoiBat && (
          <div className="p-5">
            <h2 className="mb-2 text-sm font-bold text-strong">Lời bạt dòng họ</h2>
            <CloudDivider className="mb-3" />
            <div className="relative mb-3 overflow-hidden rounded-[2px] border border-line">
              <img
                src={isLight ? '/art/login-game-stage-light.jpg' : '/art/login-game-stage.jpg'}
                alt="Từ đường dòng họ"
                className="h-24 w-full object-cover object-[24%_58%]"
              />
            </div>
            <blockquote className="border-l-2 border-action pl-3.5 text-sm leading-relaxed text-normal">
              “{activeTree.moTaLoiBat}”
            </blockquote>
          </div>
        )}
      </section>

      {selectedMemberId && (
        <MemberProfileDrawer
          memberId={selectedMemberId}
          onClose={() => setSelectedMemberId(null)}
          onOpenMember={setSelectedMemberId}
        />
      )}
    </div>
  );
};
