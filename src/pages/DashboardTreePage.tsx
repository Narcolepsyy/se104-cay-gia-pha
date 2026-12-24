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
  Minus,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { ThanhVien } from '../types/models';
import { formatDateVN, formatVND, formatVNDShort, getYearFromIso, todayIso } from '../utils/format';
import { PrintSheet } from '../components/ui/PrintSheet';
import { MemberProfileDrawer } from '../components/MemberProfileDrawer';
import {
  daysUntilSolarDate,
  firstAnniversaryAfterDeath,
  formatLunarShort,
  getNextAnniversaryInfo,
} from '../utils/lunar';
import { FeedbackBanner, PrimaryButton, SecondaryButton } from '../components/ui/Primitives';
import { BrassCorner, CloudDivider } from '../components/ui/HeritageArt';
import {
  GenderMarkIcon,
  LongevityMedallionIcon,
  MarriageKnotIcon,
  MemorialLotusIcon,
} from '../components/ui/ArchivalIcons';
import { AncestralAvatar, PedigreeLegendBar } from '../components/ui/ArchivalComponents';
import { AmbientInkCanvas } from '../components/ui/AmbientInkCanvas';
import { playBloodlineChime, playSealStamp, playWoodClick } from '../utils/gameAudio';

/* Dual-Realm Ancestral Tablet (Kim Bài / Linh Bài) with Bloodline Illumination & Pentatonic Hover */
const ArchivalPlaque: React.FC<{
  member: ThanhVien;
  deathYear?: number;
  occupationName: string;
  isSelected: boolean;
  isHighlighted: boolean;
  isInLineage: boolean;
  isDimmed: boolean;
  isSpouse?: boolean;
  isLight: boolean;
  onSelect: (m: ThanhVien) => void;
  onHoverChange: (id: string | null, doi?: number) => void;
}> = React.memo(({
  member,
  deathYear,
  occupationName,
  isSelected,
  isHighlighted,
  isInLineage,
  isDimmed,
  isSpouse,
  isLight,
  onSelect,
  onHoverChange,
}) => {
  const birthYear = getYearFromIso(member.ngayGioSinh);
  const deceased = member.trangThai === 'Đã mất';

  const cardTone = isLight
    ? isSelected
      ? 'border-[#9B1F24] bg-[#FFFBF3] ring-1 ring-[#9B1F24]/45 -translate-y-0.5 shadow-[0_8px_22px_rgba(155,31,36,0.16)]'
      : isInLineage
        ? 'border-[#9B1F24] bg-[#FFF9EC] ring-1 ring-[#A67C2E]/50 -translate-y-0.5 shadow-[0_8px_22px_rgba(166,124,46,0.2)]'
        : isHighlighted
          ? 'border-[#B8862B] bg-[#FFF5DA] ring-1 ring-[#B8862B]/55'
          : deceased
            ? 'border-[#C5B9A7] bg-[#F2EBE0]/95 hover:border-[#9B1F24]'
            : member.doi === 1 && !isSpouse
              ? 'border-[#B58932] bg-[#FFFDF7]/95 hover:border-[#9B1F24]'
              : 'border-[#CBB898] bg-[#FCF9F2]/95 hover:border-[#245C52]'
    : isSelected
      ? 'border-[#E5C682] bg-[#241B15]/95 ring-1 ring-[#E5C682]/60 -translate-y-0.5 shadow-[0_0_24px_rgba(229,198,130,0.28)]'
      : isInLineage
        ? 'border-[#E5C682] bg-[#251A14]/95 ring-1 ring-[#B3232A]/60 -translate-y-0.5 shadow-[0_0_26px_rgba(229,198,130,0.28)]'
        : isHighlighted
          ? 'border-[#F3C56B] bg-[#2B2212]/95 ring-1 ring-[#F3C56B]/60 shadow-[0_0_20px_rgba(243,197,107,0.25)]'
          : deceased
            ? 'border-[#5D5246]/70 bg-[#171412]/92 hover:border-[#D4B16A]/80'
            : member.doi === 1 && !isSpouse
              ? 'border-[#D4B16A]/75 bg-[#201614]/94 hover:border-[#F2DA9F]'
              : 'border-[#C9A45C]/35 bg-[#181512]/92 hover:border-[#52AC9C]/80';

  return (
    <button
      type="button"
      data-member-id={member.maThanhVien}
      onClick={() => onSelect(member)}
      onMouseEnter={() => onHoverChange(member.maThanhVien, member.doi)}
      onMouseLeave={() => onHoverChange(null)}
      className={`group seal-press relative w-[14.5rem] rounded-[2px] border text-left transition-all duration-200 px-3 py-2.5 plaque-shadow backdrop-blur-xs ${isDimmed ? 'opacity-40 scale-[0.98]' : 'opacity-100'
        } ${cardTone}`}
    >
      {member.doi === 1 && !isSpouse && (
        <>
          <span
            className={`pointer-events-none absolute left-1 top-1 h-2 w-2 border-l border-t ${isLight ? 'border-[#A67C2E]' : 'border-[#E5C682]'
              }`}
          />
          <span
            className={`pointer-events-none absolute right-1 top-1 h-2 w-2 border-r border-t ${isLight ? 'border-[#A67C2E]' : 'border-[#E5C682]'
              }`}
          />
          <span
            className={`pointer-events-none absolute bottom-1 left-1 h-2 w-2 border-b border-l ${isLight ? 'border-[#A67C2E]' : 'border-[#E5C682]'
              }`}
          />
          <span
            className={`pointer-events-none absolute bottom-1 right-1 h-2 w-2 border-b border-r ${isLight ? 'border-[#A67C2E]' : 'border-[#E5C682]'
              }`}
          />
        </>
      )}

      <div className="flex items-center justify-between gap-1 text-2xs uppercase tracking-[0.12em]">
        <span
          className={
            isSpouse
              ? isLight
                ? 'font-semibold text-[#8A621B]'
                : 'font-semibold text-[#D9B467]'
              : member.doi === 1
                ? isLight
                  ? 'font-bold text-[#9B1F24]'
                  : 'font-bold text-[#F2A0A5]'
                : isLight
                  ? 'font-bold text-[#245C52]'
                  : 'font-bold text-[#7BD4C2]'
          }
        >
          {isSpouse
            ? member.gioiTinh === 'Nữ'
              ? 'PHỐI NGẪU · VỢ'
              : 'PHỐI NGẪU · CHỒNG'
            : member.doi === 1
              ? 'ĐỜI 1 · THỦY TỔ'
              : `ĐỜI ${member.doi}`}
        </span>
        <span
          className={`inline-flex items-center gap-0.5 ${isLight ? 'text-[#6B5E50]' : 'text-[#9E907C]'
            }`}
          title={member.gioiTinh}
        >
          <GenderMarkIcon gender={member.gioiTinh} />
        </span>
      </div>

      <div className="mt-2 flex items-center gap-2.5">
        <AncestralAvatar
          hoTen={member.hoTen}
          gioiTinh={member.gioiTinh}
          trangThai={member.trangThai}
          doi={member.doi}
          isSpouse={isSpouse}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div
            className={`font-heritage line-clamp-2 text-[0.9rem] font-bold leading-snug [overflow-wrap:anywhere] ${isLight
              ? 'text-[#1B1714] group-hover:text-[#9B1F24]'
              : 'text-[#FAF4E6] group-hover:text-[#F8E2B0]'
              }`}
          >
            {member.hoTen}
          </div>
          <div
            className={`mt-0.5 text-2xs ${isLight ? 'text-[#5C5043]' : 'text-[#B5A894]'
              }`}
          >
            {birthYear} — {deceased ? deathYear || 'Đã mất' : 'Nay'}
          </div>
        </div>
      </div>

      <div
        className={`mt-2 flex items-center justify-between gap-1.5 border-t pt-1.5 text-2xs ${isLight ? 'border-[#E3D7C2]' : 'border-[#C9A45C]/18'
          }`}
      >
        <span className={isLight ? 'text-[#6A5E50]' : 'text-[#9E907C]'}>
          {occupationName}
        </span>
        {deceased ? (
          <span
            className={`inline-flex shrink-0 items-center gap-0.5 font-heritage italic text-2xs ${isLight ? 'text-[#9B1F24]' : 'text-[#EE888D]'
              }`}
          >
            <MemorialLotusIcon size={12} />
            <span>Mất</span>
          </span>
        ) : (
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${isLight
              ? 'bg-[#245C52]'
              : 'bg-[#52AC9C] shadow-[0_0_6px_rgba(82,172,156,0.75)]'
              }`}
            title="Còn sống"
          />
        )}
      </div>
    </button>
  );
});
ArchivalPlaque.displayName = 'ArchivalPlaque';

const MIN_ZOOM = 0.35;
/** Mức nhỏ nhất mà chữ trên thẻ còn đọc được, dùng khi mới mở cây. */
const READABLE_ZOOM = 0.85;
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
  const [retryKey, setRetryKey] = useState<number>(0);

  const [searchText, setSearchText] = useState('');
  const [maxGenFilter, setMaxGenFilter] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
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
      if (
        result.ok &&
        Array.isArray(result.data?.members) &&
        Array.isArray(result.data?.links)
      ) {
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

  const closeProfile = useCallback(() => setSelectedMemberId(null), []);

  // Phím tắt [ và ] để thu phóng phả đồ
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '[') {
        playWoodClick();
        setZoom((z) => Math.max(MIN_ZOOM, +(z - 0.08).toFixed(2)));
      } else if (e.key === ']') {
        playWoodClick();
        setZoom((z) => Math.min(MAX_ZOOM, +(z + 0.08).toFixed(2)));
      }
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

  const fitToFrame = () => {
    playWoodClick();
    setZoom(fittingZoom(MIN_ZOOM));
  };

  /** Đưa cặp Thủy tổ về giữa khung nhìn. */
  const centerFounder = () => {
    const frame = scrollContainerRef.current;
    const couple = treeContentRef.current?.querySelector('[data-member-id]')?.parentElement;
    if (!frame || !couple) return;
    const frameBox = frame.getBoundingClientRect();
    const coupleBox = couple.getBoundingClientRect();
    frame.scrollLeft +=
      coupleBox.left + coupleBox.width / 2 - (frameBox.left + frameBox.width / 2);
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
    setHiddenSides((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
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

  const hoveredMember = hoveredMemberId ? memberById.get(hoveredMemberId) ?? null : null;

  const effectiveMaxGen = maxGenFilter === null ? maxAvailableGen : Math.min(maxGenFilter, maxAvailableGen);
  const treeUnits = useMemo(
    () => buildTreeHierarchy(treeMembers, effectiveMaxGen, graphLinks, adjacency),
    [treeMembers, effectiveMaxGen, graphLinks, adjacency]
  );

  const crossBranchSpouseLinks = useMemo(
    () => findUnrenderedSpouseLinks(treeUnits, graphLinks),
    [treeUnits, graphLinks]
  );

  const treeContentRef = useRef<HTMLDivElement>(null);
  const [crossSpouseSegments, setCrossSpouseSegments] = useState<
    Array<{ key: string; source: string; target: string; x1: number; y1: number; x2: number; y2: number }>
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

  const normalizedSearch = searchText.trim().toLowerCase();
  const matchedIds = useMemo(() => {
    if (!normalizedSearch) return new Set<string>();
    return new Set(
      treeMembers
        .filter((m) => m.hoTen.toLowerCase().includes(normalizedSearch))
        .map((m) => m.maThanhVien)
    );
  }, [treeMembers, normalizedSearch]);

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
        .sort((a, b) => Number(a.days < 0) - Number(b.days < 0) || Math.abs(a.days) - Math.abs(b.days)),
    [treeEvents]
  );

  const milestoneAges = db.mocTuoiMungTho.map((m) => m.tuoiMungTho);
  const longevityRange =
    milestoneAges.length > 0
      ? `Từ ${Math.min(...milestoneAges)} đến ${Math.max(...milestoneAges)} tuổi`
      : 'Chưa có mốc tuổi';

  const livingCount = effectiveStats.living;
  const deceasedCount = effectiveStats.deceased;

  const clanShortSeal = useMemo(() => {
    const name = activeTree?.tenCayGiaPha ?? 'Gia Phả';
    const parts = name.split('–');
    const right = (parts[1] || parts[0]).replace(/Chi\s+/i, '').trim().split(/\s+/);
    return {
      top: (right[0] || 'GIA').slice(0, 4).toUpperCase(),
      bottom: (right[1] || 'PHẢ').slice(0, 4).toUpperCase(),
    };
  }, [activeTree]);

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
    const end = death ? getYearFromIso(death.ngayGioMat) : m.trangThai === 'Đã mất' ? 'đã mất' : 'nay';
    return `${m.hoTen} (${getYearFromIso(m.ngayGioSinh)} – ${end})`;
  };

  const renderUnit = (unit: TreeNodeUnit): React.ReactNode => {
    const deathPrimary = deathByMemberId.get(unit.primary.maThanhVien);
    const primaryInLineage = activeLineageIds ? activeLineageIds.has(unit.primary.maThanhVien) : false;
    const primaryDimmed = activeLineageIds ? !primaryInLineage : false;
    const lineColor = isLight ? 'bg-[#B0842C]/70' : 'bg-[#C9A45C]/55';
    return (
      <div key={unit.primary.maThanhVien} className="flex flex-col items-center">
        <div className="flex items-center">
          <ArchivalPlaque
            member={unit.primary}
            deathYear={deathPrimary ? getYearFromIso(deathPrimary.ngayGioMat) : undefined}
            occupationName={occupationById.get(unit.primary.maNgheNghiep) ?? ''}
            isSelected={selectedMemberId === unit.primary.maThanhVien}
            isHighlighted={matchedIds.has(unit.primary.maThanhVien)}
            isInLineage={primaryInLineage}
            isDimmed={primaryDimmed}
            isLight={isLight}
            onSelect={handleSelectPlaque}
            onHoverChange={handlePlaqueHover}
          />
          {unit.spouses.map((sp) => {
            const deathSp = deathByMemberId.get(sp.maThanhVien);
            const spInLineage = activeLineageIds ? activeLineageIds.has(sp.maThanhVien) : false;
            const spDimmed = activeLineageIds ? !spInLineage : false;
            return (
              <React.Fragment key={sp.maThanhVien}>
                <div className="flex items-center" title="Quan hệ hôn nhân (Vợ – Chồng)">
                  <div
                    className={`h-[1.5px] w-2.5 transition-colors ${primaryInLineage && spInLineage
                      ? isLight
                        ? 'bg-[#9B1F24]'
                        : 'bg-[#F2DA9F]'
                      : lineColor
                      }`}
                  />
                  <MarriageKnotIcon
                    size={24}
                    className={`shrink-0 transition-opacity ${primaryDimmed && spDimmed ? 'opacity-35' : 'opacity-100'
                      }`}
                  />
                  <div
                    className={`h-[1.5px] w-2.5 transition-colors ${primaryInLineage && spInLineage
                      ? isLight
                        ? 'bg-[#9B1F24]'
                        : 'bg-[#F2DA9F]'
                      : lineColor
                      }`}
                  />
                </div>
                <ArchivalPlaque
                  member={sp}
                  deathYear={deathSp ? getYearFromIso(deathSp.ngayGioMat) : undefined}
                  occupationName={occupationById.get(sp.maNgheNghiep) ?? ''}
                  isSelected={selectedMemberId === sp.maThanhVien}
                  isHighlighted={matchedIds.has(sp.maThanhVien)}
                  isInLineage={spInLineage}
                  isDimmed={spDimmed}
                  isSpouse
                  isLight={isLight}
                  onSelect={handleSelectPlaque}
                  onHoverChange={handlePlaqueHover}
                />
              </React.Fragment>
            );
          })}
        </div>

        {unit.children.length > 0 && (
          <div className="flex flex-col items-center">
            <div className={`h-7 w-px ${lineColor}`} />
            <div className="relative flex items-start justify-center gap-6">
              {unit.children.map((child, idx) => {
                const isOnly = unit.children.length === 1;
                const isFirst = idx === 0;
                const isLast = idx === unit.children.length - 1;
                return (
                  <div key={child.primary.maThanhVien} className="relative flex flex-col items-center">
                    {!isOnly && (
                      <div
                        className={`absolute top-0 h-px ${lineColor}`}
                        style={{
                          left: isFirst ? '50%' : '-12px',
                          right: isLast ? '50%' : '-12px',
                        }}
                      />
                    )}
                    <div className={`h-7 w-px ${lineColor}`} />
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
    <div className={`flex flex-1 flex-col min-w-0 ${isLight ? 'bg-[#F3EDE0]' : 'bg-[#0E1112]'}`}>
      {!selectedMemberId && (
        <PrintSheet>
          <h1 className="print-title">PHẢ ĐỒ HUYẾT THỐNG</h1>
          <p className="print-subtitle">{activeTree?.tenCayGiaPha}</p>
          <p className="print-criteria">
            {effectiveStats.total} thành viên, {effectiveStats.generations} đời. Ngày in:{' '}
            {formatDateVN(todayIso())}
          </p>
          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: '9%' }}>Đời</th>
                <th>Thành viên</th>
                <th style={{ width: '40%' }}>Vợ / Chồng</th>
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
      {graphError && (
        <div className="px-5 pt-4 sm:px-7">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[240px] [&>div]:mb-0">
              <FeedbackBanner type="error" message={graphError} />
            </div>
            <SecondaryButton
              type="button"
              className="py-1.5 text-xs"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => setRetryKey((k) => k + 1)}
            >
              Thử lại
            </SecondaryButton>
          </div>
        </div>
      )}
      {/* Masthead Header */}
      <section
        className={`no-print border-b px-5 py-4 sm:px-7 ${isLight ? 'border-[#D9CBB0] bg-[#FAF6EC]' : 'border-[#C9A45C]/22 bg-[#14110F]'
          }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`hidden h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[2px] border font-heritage text-2xs font-bold leading-tight tracking-wider sm:flex ${isLight
                ? 'border-[#B58932] bg-[#FFFDF8] text-[#9B1F24]'
                : 'border-[#D4B16A]/65 bg-gradient-to-b from-[#2A1416] to-[#1A0D0E] text-[#F2DA9F]'
                }`}
            >
              <span>{clanShortSeal.top}</span>
              <span>{clanShortSeal.bottom}</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-2xs uppercase tracking-[0.18em] text-[#D4B16A]">
                <span>LƯU TRỮ PHẢ HỆ · {activeTree?.loaiCay ?? 'HỌ NỘI'}</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#9E907C]">MÃ CÂY: {activeTree?.maCayGiaPha ?? 'CGP01'}</span>
              </div>
              <h1 className="font-heritage mt-0.5 truncate text-xl font-bold uppercase tracking-tight text-[#FCF7EA] sm:text-2xl">
                {activeTree?.tenCayGiaPha ?? 'Phả Đồ Trực Quan'}
              </h1>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9E907C]" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Tìm nhanh thành viên..."
                className="heritage-input py-1.5 pl-8 pr-3 text-xs"
              />
            </div>

            {canAccess('xung-ho') && (
              <SecondaryButton
                className="py-1.5 text-xs"
                icon={<GitCompareArrows className="h-3.5 w-3.5 text-[#D9B467]" />}
                onClick={() => navigate('xung-ho')}
              >
                Tra cứu xưng hô
              </SecondaryButton>
            )}
            {canWrite('tiep-nhan') && (
              <PrimaryButton
                className="py-1.5 text-xs"
                icon={<UserPlus className="h-3.5 w-3.5 text-[#F3D89A]" />}
                onClick={() => navigate('tiep-nhan')}
              >
                Tiếp nhận thành viên
              </PrimaryButton>
            )}
          </div>
        </div>
      </section>

      {/* Hairline-Divided 4-Column Telemetry Strip */}
      <section
        className={`grid grid-cols-2 border-b divide-y ${statColumns} sm:divide-y-0 sm:divide-x ${isLight
          ? 'border-[#D9CBB0] bg-[#FBF8F1] divide-[#E2D6BF]'
          : 'border-[#C9A45C]/20 bg-[#12100E] divide-[#C9A45C]/15'
          }`}
      >
        <div className="px-5 py-3.5 sm:px-6">
          <div className="text-2xs font-semibold uppercase tracking-[0.16em] text-[#9A8C78]">
            01. Tổng số thành viên
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-heritage text-2xl font-bold text-[#FCF7EA]">
              {graphLoading ? '—' : effectiveStats.total}
            </span>
            <span className="text-xs text-[#A89B87]">
              {graphLoading
                ? 'Đang tải...'
                : `(${livingCount} còn sống · ${deceasedCount} đã mất)`}
            </span>
          </div>
        </div>

        <div className="px-5 py-3.5 sm:px-6">
          <div className="text-2xs font-semibold uppercase tracking-[0.16em] text-[#9A8C78]">
            02. Chiều sâu phả hệ
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-heritage text-2xl font-bold text-[#FCF7EA]">
              {graphLoading ? '—' : effectiveStats.generations}
            </span>
            <span className="text-xs text-[#A89B87]">
              Thế hệ · {treeAchievements.length} thành tích
            </span>
          </div>
        </div>

        {showFund && (
          <button
            type="button"
            onClick={() => navigate('quy-dong-ho')}
            className={`px-5 py-3.5 text-left transition sm:px-6 ${isLight ? 'hover:bg-[#F3ECE0]' : 'hover:bg-[#1A1613]'
              }`}
          >
            <div className="text-2xs font-semibold uppercase tracking-[0.16em] text-[#9A8C78]">
              03. Công quỹ dòng họ
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="font-heritage text-xl font-bold text-[#EBD197] sm:text-2xl">
                {formatVND(fundSummary.balance)}
              </span>
              <span className="text-2xs text-[#A89B87]">
                Thu {formatVNDShort(fundSummary.totalIn)} · Chi {formatVNDShort(fundSummary.totalOut)}
              </span>
            </div>
          </button>
        )}

        {canAccess('su-kien') && (
          <button
            type="button"
            onClick={() => navigate('su-kien')}
            className={`px-5 py-3.5 text-left transition sm:px-6 ${isLight ? 'hover:bg-[#F3ECE0]' : 'hover:bg-[#1A1613]'
              }`}
          >
            <div className="text-2xs font-semibold uppercase tracking-[0.16em] text-[#9A8C78]">
              {showFund ? '04' : '03'}. Lịch giỗ cận kề
            </div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-heritage text-2xl font-bold text-[#F28E93]">
                {urgentGioCount}
              </span>
              <span className="text-xs text-[#A89B87]">
                Ngày giỗ trong {soNgayNhacGio} ngày tới
              </span>
            </div>
          </button>
        )}
      </section>

      {/* Main Split Exhibition Workspace */}
      <div className="flex flex-1 flex-col xl:flex-row min-h-0">
        {/* Left/Center: Dual-Realm Handscroll Pedigree Canvas */}
        <section className="handscroll-canvas relative flex min-w-0 flex-1 flex-col justify-between overflow-hidden">
          <div className="scroll-roller-bar relative z-20 h-[5px] w-full" />

          {/* Dual-Realm Atmospheric Ancestral Hall Backdrop */}
          <img
            src={isLight ? '/art/login-game-stage-light.jpg' : '/art/login-game-stage.jpg'}
            alt=""
            aria-hidden="true"
            className={`animate-mist-drift pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-bottom select-none ${isLight ? 'opacity-[0.22]' : 'opacity-[0.17]'
              }`}
          />
          <div
            className={`pointer-events-none absolute inset-0 z-0 bg-gradient-to-b ${isLight
              ? 'from-[#EFE8D8]/85 via-[#EFE8D8]/55 to-[#EFE8D8]/88'
              : 'from-[#0F1213]/82 via-[#0F1213]/58 to-[#0F1213]/88'
              }`}
          />
          <AmbientInkCanvas
            theme={isLight ? 'paper' : 'twilight'}
            count={10}
            className="pointer-events-none absolute inset-0 z-[1] h-full w-full opacity-75"
          />
          <BrassCorner position="tl" className="top-3 left-3 opacity-55" />
          <BrassCorner position="tr" className="top-3 right-3 opacity-55" />

          {/* Canvas Floating Header Controls */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-2">
            <div className="flex items-center gap-2 font-heritage text-xs font-bold uppercase tracking-[0.14em] text-[#E5C682]">
              <span className="h-2 w-2 rotate-45 bg-[#C83238] shadow-[0_0_8px_#C83238]" />
              <span>Phả Đồ Huyết Thống · {activeTree?.tenCayGiaPha}</span>
            </div>

            <div
              className={`flex items-center rounded-[2px] border text-2xs backdrop-blur-xs ${isLight
                ? 'border-[#C9B38B] bg-[#FAF6EC]/92 text-[#54483C]'
                : 'border-[#C9A45C]/35 bg-[#151210]/90 text-[#CFC4B2]'
                }`}
            >
              <button
                type="button"
                onClick={() => {
                  playWoodClick();
                  setZoom((z) => Math.max(MIN_ZOOM, +(z - 0.08).toFixed(2)));
                }}
                className="px-2 py-1 hover:opacity-80"
                title="Thu nhỏ (Phím [)"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="px-2 py-1 font-semibold text-[#E5C682]">
                Tỉ lệ {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  playWoodClick();
                  setZoom((z) => Math.min(MAX_ZOOM, +(z + 0.08).toFixed(2)));
                }}
                className={`border-r px-2 py-1 hover:opacity-80 ${isLight ? 'border-[#D9CBB0]' : 'border-[#C9A45C]/25'
                  }`}
                title="Phóng to (Phím ])"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={fitToFrame}
                className={`border-r px-2.5 py-1 hover:opacity-80 ${isLight ? 'border-[#D9CBB0]' : 'border-[#C9A45C]/25'
                  }`}
                title="Thu nhỏ để thấy cả cây"
              >
                Xem toàn cây
              </button>
              <select
                aria-label="Phạm vi đời hiển thị"
                value={maxGenFilter === null ? 'all' : String(maxGenFilter)}
                onChange={(e) =>
                  setMaxGenFilter(e.target.value === 'all' ? null : Number(e.target.value))
                }
                className="bg-transparent px-2.5 py-1 text-2xs focus:outline-none"
              >
                <option value="all" className={isLight ? 'bg-[#FFFDF8] text-[#1B1714]' : 'bg-[#161310] text-[#FAF4E6]'}>
                  Hiển thị: {maxAvailableGen} thế hệ
                </option>
                {Array.from({ length: maxAvailableGen }, (_, i) => i + 1).map((g) => (
                  <option
                    key={g}
                    value={String(g)}
                    className={isLight ? 'bg-[#FFFDF8] text-[#1B1714]' : 'bg-[#161310] text-[#FAF4E6]'}
                  >
                    Đời 1 → Đời {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {normalizedSearch && (
            <div className="relative z-10 mx-6 mt-1 border-l-2 border-[#E5C682] bg-[#292012]/90 px-3 py-1.5 text-xs text-[#F4DFB0]">
              Tìm thấy <strong>{matchedIds.size}</strong> thành viên khớp với “{searchText}” (được đánh dấu phát sáng viền vàng đồng trên phả đồ).
            </div>
          )}

          {(hiddenSides.left || hiddenSides.right) && (
            <>
              <p
                className={`no-print relative z-10 flex items-center gap-1.5 px-6 text-xs font-semibold ${isLight ? 'text-[#7D5614]' : 'text-[#E5C682]'}`}
              >
                <Hand className="h-3.5 w-3.5 shrink-0" />
                Cây còn các nhánh hai bên: giữ chuột và kéo ngang để xem, hoặc bấm “Xem toàn cây”.
              </p>
              {([-1, 1] as const).map((direction) => {
                const isLeft = direction === -1;
                if (!(isLeft ? hiddenSides.left : hiddenSides.right)) return null;
                const label = isLeft ? 'Xem nhánh bên trái' : 'Xem nhánh bên phải';
                return (
                  <button
                    key={direction}
                    type="button"
                    title={label}
                    aria-label={label}
                    onClick={() => panSideways(direction)}
                    className={`no-print absolute top-60 z-20 flex h-14 w-8 items-center justify-center rounded-[2px] border shadow-lg transition ${isLeft ? 'left-1.5' : 'right-1.5'} ${isLight
                      ? 'border-[#B58932] bg-[#FFFDF8] text-[#9B1F24] hover:bg-[#F4ECE0]'
                      : 'border-[#D4B16A]/65 bg-[#1B1713] text-[#F2DA9F] hover:bg-[#2A1416]'
                      }`}
                  >
                    {isLeft ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                  </button>
                );
              })}
            </>
          )}

          {/* Drag-to-Pan Handscroll Tree Area */}
          <div
            ref={scrollContainerRef}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseUp}
            onClickCapture={handleCanvasClick}
            onScroll={measureHiddenSides}
            className={`relative z-10 flex-1 overflow-auto px-6 py-7 min-h-[520px] ${isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
              }`}
          >
            {graphLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col items-center justify-center py-24 text-center"
              >
                <Loader2 className={`h-8 w-8 animate-spin ${isLight ? 'text-[#9B1F24]' : 'text-[#E5C682]'}`} />
                <p
                  className={`font-heritage mt-3 text-base font-semibold ${isLight ? 'text-[#2A221B]' : 'text-[#FAF4E6]'}`}
                >
                  Đang tải sơ đồ gia phả...
                </p>
                <p className={`mt-1 text-xs ${isLight ? 'text-[#6A5E50]' : 'text-[#A89B87]'}`}>
                  Vui lòng chờ trong giây lát.
                </p>
              </div>
            ) : graphError ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <GitBranch className={`h-9 w-9 ${isLight ? 'text-[#9B1F24]' : 'text-[#E05259]'}`} />
                <p
                  className={`font-heritage mt-3 text-lg font-semibold ${isLight ? 'text-[#2A221B]' : 'text-[#FAF4E6]'}`}
                >
                  Không thể tải phả đồ
                </p>
                <p className={`mt-1 max-w-md text-xs ${isLight ? 'text-[#6A5E50]' : 'text-[#A89B87]'}`}>
                  {graphError}
                </p>
                <SecondaryButton
                  type="button"
                  className="mt-4"
                  icon={<RefreshCw className="h-4 w-4" />}
                  onClick={() => setRetryKey((k) => k + 1)}
                >
                  Thử tải lại
                </SecondaryButton>
              </div>
            ) : treeUnits.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <GitBranch className="h-9 w-9 text-[#C9A45C]" />
                <p className={`font-heritage mt-3 text-lg font-semibold ${isLight ? 'text-[#2A221B]' : 'text-[#FAF4E6]'}`}>
                  Cây gia phả chưa có thành viên
                </p>
                <p className={`mt-1 text-xs ${isLight ? 'text-[#6A5E50]' : 'text-[#A89B87]'}`}>
                  Khởi tạo Thủy tổ (Đời 1) tại mục Tiếp nhận thành viên.
                </p>
                {canWrite('tiep-nhan') && (
                  <PrimaryButton
                    className="mt-4"
                    icon={<UserPlus className="h-4 w-4" />}
                    onClick={() => navigate('tiep-nhan')}
                  >
                    Tiếp nhận Thủy tổ (Đời 1)
                  </PrimaryButton>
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
                        const arcLift = Math.min(48, Math.max(18, Math.abs(seg.x2 - seg.x1) * 0.08));
                        const ctrlY = Math.min(seg.y1, seg.y2) - arcLift;
                        const knotY = 0.25 * seg.y1 + 0.5 * ctrlY + 0.25 * seg.y2;
                        const stroke = bothInLineage
                          ? isLight
                            ? '#9B1F24'
                            : '#F2DA9F'
                          : isLight
                            ? '#B0842C'
                            : '#C9A45C';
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

          {/* Live Game-HUD Floating Bloodline Telemetry Strip when hovering any member */}
          {hoveredMember && activeLineageIds && (
            <div className="pointer-events-none absolute bottom-12 left-1/2 z-20 -translate-x-1/2 animate-unfurl">
              <div
                className={`flex items-center gap-2.5 rounded-[2px] border px-4 py-1.5 text-xs shadow-xl backdrop-blur-md whitespace-nowrap ${isLight
                  ? 'border-[#9B1F24]/55 bg-[#FAF6EC]/96 text-[#1B1714]'
                  : 'border-[#E5C682]/60 bg-[#171310]/94 text-[#FAF4E6]'
                  }`}
              >
                <Sparkles className={`h-3.5 w-3.5 ${isLight ? 'text-[#9B1F24]' : 'text-[#E5C682]'}`} />
                <span className="text-2xs uppercase tracking-[0.14em] text-[#D4B16A]">
                  Huyết thống trực hệ:
                </span>
                <strong className="font-heritage">{hoveredMember.hoTen}</strong>
                <span className="opacity-50">·</span>
                <span>Đời {hoveredMember.doi}</span>
                <span className="opacity-50">·</span>
                <span className="text-2xs text-[#7BD4C2]">
                  {activeLineageIds.size} thân nhân liên kết
                </span>
              </div>
            </div>
          )}

          {/* Archival Legend Footer Bar */}
          <PedigreeLegendBar />
        </section>

        {/* Right Column: Editorial Almanac Margin */}
        <aside
          className={`w-full shrink-0 border-t xl:w-[328px] xl:border-l xl:border-t-0 flex flex-col justify-between ${isLight
            ? 'border-[#D9CBB0] bg-[#FAF6EC]'
            : 'border-[#C9A45C]/22 bg-[#13100E]'
            }`}
        >
          <div className={isLight ? 'divide-y divide-[#E2D6BF]' : 'divide-y divide-[#C9A45C]/18'}>
            {canAccess('su-kien') && (
              <>
                {/* Section 1: Lunar Anniversaries */}
                <div className="p-5">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 font-heritage text-[0.87rem] font-bold uppercase tracking-[0.12em] text-[#FCF7EA]">
                      <MemorialLotusIcon size={16} className={isLight ? 'text-[#9B1F24]' : 'text-[#E05259]'} />
                      <span>Lịch Giỗ Âm Lịch</span>
                    </h2>
                    <span className="text-2xs uppercase tracking-wider text-[#D4B16A]">
                      Nhắc {soNgayNhacGio} ngày
                    </span>
                  </div>

                  {upcomingGio.length === 0 ? (
                    <p className="text-xs text-[#918473]">Chưa có lịch giỗ trong phả hệ.</p>
                  ) : (
                    <div className="space-y-4">
                      {upcomingGio.slice(0, 4).map(({ event, member, host, solarIso, daysRemaining }) => {
                        const isUrgent = daysRemaining <= soNgayNhacGio;
                        return (
                          <div
                            key={event.maSuKien}
                            className={`pb-3 border-b last:border-b-0 last:pb-0 ${isLight ? 'border-[#E8DEC9]' : 'border-[#C9A45C]/14'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-heritage text-[0.835rem] font-bold text-[#F2969B]">
                                {formatLunarShort(event.ngayAmLich, event.thangAmLich)}
                              </span>
                              <span
                                className={`rounded-[2px] border px-1.5 py-0.5 text-2xs font-medium ${isUrgent
                                  ? isLight
                                    ? 'animate-incense-pulse border-[#9B1F24]/50 bg-[#FCEEEF] text-[#9B1F24]'
                                    : 'animate-incense-pulse border-[#E5A93C]/65 bg-[#33220E] text-[#F5CB76]'
                                  : isLight
                                    ? 'border-[#D8CBB2] text-[#6A5E50]'
                                    : 'border-[#C9A45C]/25 text-[#9E907C]'
                                  }`}
                              >
                                {daysRemaining === 0 ? 'Hôm nay' : `Còn ${daysRemaining} ngày`}
                              </span>
                            </div>
                            <div className="font-heritage mt-1 text-[0.9rem] font-bold text-[#FAF4E6]">
                              Giỗ {member?.hoTen ?? event.tenSuKien}
                            </div>
                            <div className="mt-0.5 text-xs text-[#B5A894]">
                              Dương lịch: {formatDateVN(solarIso)} · {event.diaDiem}
                            </div>
                            <div className="mt-0.5 text-2xs text-[#8E816F]">
                              Chủ trì: {host?.hoTen ?? 'Chưa phân công'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {canAccess('su-kien') && (
                    <button
                      type="button"
                      onClick={() => navigate('su-kien')}
                      className={`mt-4 w-full rounded-[2px] border py-1.5 text-center text-2xs uppercase tracking-[0.14em] transition ${isLight
                        ? 'border-[#C9B38B] bg-[#FFFDF8] text-[#5C5043] hover:border-[#9B1F24] hover:text-[#9B1F24]'
                        : 'border-[#C9A45C]/30 bg-[#1B1713] text-[#D9C8AA] hover:border-[#E5C682] hover:text-[#FFF8EB]'
                        }`}
                    >
                      Xem toàn bộ lịch sự kiện
                    </button>
                  )}
                </div>

                {/* Section 2: Longevity Celebration */}
                <div className="p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 font-heritage text-[0.87rem] font-bold uppercase tracking-[0.12em] text-[#FCF7EA]">
                      <LongevityMedallionIcon size={16} className="text-[#E5C682]" />
                      <span>Lễ Mừng Thọ</span>
                    </h2>
                    <span className="text-2xs uppercase tracking-wider text-[#D4B16A]">
                      {longevityRange}
                    </span>
                  </div>

                  {longevityEvents.length === 0 ? (
                    <p className="text-xs text-[#918473]">Chưa có lễ mừng thọ nào trong lịch.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {longevityEvents.slice(0, 2).map(({ event: ev, days }) => {
                        const person = memberById.get(ev.maNhanVatChinh);
                        const milestone = db.mocTuoiMungTho.find((m) => m.maMocTuoi === ev.maMocTuoi);
                        return (
                          <div
                            key={ev.maSuKien}
                            className="rounded-[2px] border border-[#C9A45C]/35 bg-[#221A10]/80 p-3.5"
                          >
                            <div className="text-2xs font-semibold uppercase tracking-[0.14em] text-[#EBD197]">
                              {milestone
                                ? `${milestone.danhHieuMungTho} · ${milestone.tuoiMungTho} tuổi`
                                : 'Mừng thọ đầu xuân'}
                            </div>
                            <div className="font-heritage mt-1 text-[0.935rem] font-bold text-[#FAF4E6]">
                              {person?.hoTen ?? ev.tenSuKien}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#BFB3A0]">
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
              </>
            )}

            {/* Section 3: Family Chronicle Quote + Dual-Realm Ancestral Hall Vignette */}
            {activeTree?.moTaLoiBat && (
              <div className="p-5">
                <h2 className="font-heritage mb-2 text-[0.87rem] font-bold uppercase tracking-[0.12em] text-[#FCF7EA]">
                  Lời Bạt &amp; Gia Huấn
                </h2>
                <CloudDivider className="mb-3" />
                <div className="relative mb-3 overflow-hidden rounded-[2px] border border-[#C9A45C]/30">
                  <img
                    src={isLight ? '/art/login-game-stage-light.jpg' : '/art/login-game-stage.jpg'}
                    alt="Từ đường dòng họ"
                    className="h-24 w-full object-cover object-[24%_58%]"
                  />
                  <div
                    className={`pointer-events-none absolute inset-0 bg-gradient-to-t via-transparent to-transparent ${isLight ? 'from-[#FAF6EC]/65' : 'from-[#13100E]/85'
                      }`}
                  />
                </div>
                <blockquote className="border-l-2 border-[#52AC9C] pl-3.5 font-heritage italic text-xs leading-relaxed text-[#C8BCA8]">
                  “{activeTree.moTaLoiBat}”
                </blockquote>
                <div className="mt-2.5 text-right text-2xs uppercase tracking-[0.14em] text-[#9E907C]">
                  — {activeTree.tenCayGiaPha}
                </div>
              </div>
            )}
          </div>

          <div
            className={`border-t px-5 py-2.5 text-center text-2xs uppercase tracking-[0.16em] ${isLight
              ? 'border-[#E2D6BF] text-[#6B5E50]'
              : 'border-[#C9A45C]/18 text-[#9E907C]'
              }`}
          >
            Thư Tàng Gia Phả Việt
          </div>
        </aside>
      </div>

      {selectedMemberId && (
        <MemberProfileDrawer
          memberId={selectedMemberId}
          onClose={closeProfile}
          onOpenMember={setSelectedMemberId}
        />
      )}
    </div>
  );
};
