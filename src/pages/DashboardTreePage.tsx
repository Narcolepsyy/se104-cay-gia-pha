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
  Award,
  CalendarHeart,
  Flower2,
  GitBranch,
  GitCompareArrows,
  Heart,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { ThanhVien } from '../types/models';
import { formatDateTimeVN, formatDateVN, formatVND, getYearFromIso } from '../utils/format';
import { formatLunarShort, getNextAnniversaryInfo } from '../utils/lunar';
import { FeedbackBanner, PrimaryButton, SecondaryButton, StatusBadge } from '../components/ui/Primitives';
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
      className={`group seal-press relative w-[202px] rounded-[2px] border text-left transition-all duration-200 px-3 py-2.5 plaque-shadow backdrop-blur-xs ${isDimmed ? 'opacity-40 scale-[0.98]' : 'opacity-100'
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

      <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] uppercase tracking-[0.12em]">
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
          className={`inline-flex items-center gap-0.5 ${isLight ? 'text-[#7A6C5C]' : 'text-[#9E907C]'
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
            className={`font-heritage truncate text-[13.5px] font-bold ${isLight
              ? 'text-[#1B1714] group-hover:text-[#9B1F24]'
              : 'text-[#FAF4E6] group-hover:text-[#F8E2B0]'
              }`}
          >
            {member.hoTen}
          </div>
          <div
            className={`mt-0.5 font-mono text-[10.5px] ${isLight ? 'text-[#5C5043]' : 'text-[#B5A894]'
              }`}
          >
            {birthYear} — {deceased ? deathYear || 'Đã mất' : 'Nay'}
          </div>
        </div>
      </div>

      <div
        className={`mt-2 flex items-center justify-between gap-1.5 border-t pt-1.5 text-[10.5px] ${isLight ? 'border-[#E3D7C2]' : 'border-[#C9A45C]/18'
          }`}
      >
        <span className={`truncate ${isLight ? 'text-[#6A5E50]' : 'text-[#9E907C]'}`}>
          {occupationName}
        </span>
        {deceased ? (
          <span
            className={`inline-flex shrink-0 items-center gap-0.5 font-heritage italic text-[10.5px] ${isLight ? 'text-[#9B1F24]' : 'text-[#EE888D]'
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
  const [zoom, setZoom] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 0.54 : 0.75
  );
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

  // Game-feel keyboard shortcuts: [ / ] zoom, Esc close drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === 'Escape' && selectedMemberId) {
        setSelectedMemberId(null);
        return;
      }
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '[') {
        playWoodClick();
        setZoom((z) => Math.max(0.35, +(z - 0.08).toFixed(2)));
      } else if (e.key === ']') {
        playWoodClick();
        setZoom((z) => Math.min(1.4, +(z + 0.08).toFixed(2)));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedMemberId]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!activeTreeId || graphLoading || graphError || treeMembers.length === 0) return;
    if (centeredTreeRef.current === activeTreeId) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    centeredTreeRef.current = activeTreeId;
    const raf = requestAnimationFrame(() => {
      const overflowX = el.scrollWidth - el.clientWidth;
      if (overflowX > 0) {
        el.scrollLeft = Math.round(overflowX / 2);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [activeTreeId, graphLoading, graphError, treeMembers.length]);

  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
  });
  const [isDragging, setIsDragging] = useState(false);

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, select, input')) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    dragStateRef.current = {
      dragging: true,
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
    el.scrollLeft = dragStateRef.current.scrollLeft - (e.pageX - dragStateRef.current.startX);
    el.scrollTop = dragStateRef.current.scrollTop - (e.pageY - dragStateRef.current.startY);
  };

  const handleCanvasMouseUp = () => {
    dragStateRef.current.dragging = false;
    setIsDragging(false);
  };

  const occupationById = useMemo(
    () => new Map(db.ngheNghiep.map((n) => [n.maNgheNghiep, n.tenNgheNghiep])),
    [db.ngheNghiep]
  );
  const hometownById = useMemo(
    () => new Map(db.queQuan.map((q) => [q.maQueQuan, q.tenQueQuan])),
    [db.queQuan]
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
        const info = getNextAnniversaryInfo(e.ngayAmLich!, e.thangAmLich!);
        return {
          event: e,
          member: memberById.get(e.maNhanVatChinh),
          host: memberById.get(e.maNguoiChuTri),
          ...info,
        };
      })
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [treeEvents, memberById]);

  const urgentGioCount = upcomingGio.filter((g) => g.daysRemaining <= soNgayNhacGio).length;
  const longevityEvents = useMemo(
    () => treeEvents.filter((e) => e.loaiSuKien === 'Mừng thọ'),
    [treeEvents]
  );

  const livingCount = effectiveStats.living;
  const deceasedCount = effectiveStats.deceased;
  const selectedMember = selectedMemberId ? memberById.get(selectedMemberId) ?? null : null;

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

  const detailInfo = useMemo(() => {
    if (!selectedMember) return null;
    const father = selectedMember.maCha ? memberById.get(selectedMember.maCha) : null;
    const mother = selectedMember.maMe ? memberById.get(selectedMember.maMe) : null;
    const spouses = (adjacency.spousesById.get(selectedMember.maThanhVien) ?? [])
      .map((id) => memberById.get(id))
      .filter((m): m is ThanhVien => !!m);
    const children = (adjacency.childrenById.get(selectedMember.maThanhVien) ?? [])
      .map((id) => memberById.get(id))
      .filter((m): m is ThanhVien => !!m);
    const achievements = treeAchievements.filter((a) => a.maThanhVien === selectedMember.maThanhVien);
    const death = deathByMemberId.get(selectedMember.maThanhVien);
    const gioEvent = treeEvents.find(
      (e) => e.loaiSuKien === 'Giỗ' && e.maNhanVatChinh === selectedMember.maThanhVien
    );
    return { father, mother, spouses, children, achievements, death, gioEvent };
  }, [selectedMember, memberById, adjacency, treeAchievements, deathByMemberId, treeEvents]);

  return (
    <div className={`flex flex-1 flex-col min-w-0 ${isLight ? 'bg-[#F3EDE0]' : 'bg-[#0E1112]'}`}>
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
              className={`hidden h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[2px] border font-heritage text-[9.5px] font-bold leading-tight tracking-wider sm:flex ${isLight
                ? 'border-[#B58932] bg-[#FFFDF8] text-[#9B1F24]'
                : 'border-[#D4B16A]/65 bg-gradient-to-b from-[#2A1416] to-[#1A0D0E] text-[#F2DA9F]'
                }`}
            >
              <span>{clanShortSeal.top}</span>
              <span>{clanShortSeal.bottom}</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#D4B16A]">
                <span>LƯU TRỮ PHẢ HỆ · {activeTree?.loaiCay ?? 'HỌ NỘI'}</span>
                <span className="opacity-45">/</span>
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
                Tiếp nhận TV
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
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A8C78]">
            01. Tổng số thành viên
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-heritage text-2xl font-bold text-[#FCF7EA]">
              {graphLoading ? '—' : String(effectiveStats.total).padStart(2, '0')}
            </span>
            <span className="text-[11.5px] text-[#ABA08E]">
              {graphLoading
                ? 'Đang tải...'
                : `(${livingCount} còn sống · ${deceasedCount} đã mất)`}
            </span>
          </div>
        </div>

        <div className="px-5 py-3.5 sm:px-6">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A8C78]">
            02. Chiều sâu phả hệ
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-heritage text-2xl font-bold text-[#FCF7EA]">
              {graphLoading ? '—' : effectiveStats.generations}
            </span>
            <span className="text-[11.5px] text-[#ABA08E]">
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
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A8C78]">
              03. Công quỹ dòng họ
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="font-heritage text-xl font-bold text-[#EBD197] sm:text-2xl">
                {formatVND(fundSummary.balance)}
              </span>
              <span className="text-[11px] text-[#ABA08E]">
                Thu {Math.round(fundSummary.totalIn / 1_000_000)}Tr · Chi{' '}
                {(fundSummary.totalOut / 1_000_000).toFixed(1)}Tr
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
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A8C78]">
              {showFund ? '04' : '03'}. Lịch giỗ cận kề
            </div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-heritage text-2xl font-bold text-[#F28E93]">
                {String(urgentGioCount).padStart(2, '0')}
              </span>
              <span className="text-[11.5px] text-[#ABA08E]">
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
            <div className="flex items-center gap-2 font-heritage text-[12px] font-bold uppercase tracking-[0.14em] text-[#E5C682]">
              <span className="h-2 w-2 rotate-45 bg-[#C83238] shadow-[0_0_8px_#C83238]" />
              <span>Phả Đồ Huyết Thống · {activeTree?.tenCayGiaPha}</span>
            </div>

            <div
              className={`flex items-center rounded-[2px] border text-[11px] font-mono backdrop-blur-xs ${isLight
                ? 'border-[#C9B38B] bg-[#FAF6EC]/92 text-[#54483C]'
                : 'border-[#C9A45C]/35 bg-[#151210]/90 text-[#CFC4B2]'
                }`}
            >
              <button
                type="button"
                onClick={() => {
                  playWoodClick();
                  setZoom((z) => Math.max(0.35, +(z - 0.08).toFixed(2)));
                }}
                className="px-2 py-1 hover:opacity-80"
                title="Thu nhỏ (Phím [)"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="px-2 py-1 font-semibold text-[#E5C682]">
                TỈ LỆ {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  playWoodClick();
                  setZoom((z) => Math.min(1.4, +(z + 0.08).toFixed(2)));
                }}
                className={`border-r px-2 py-1 hover:opacity-80 ${isLight ? 'border-[#D9CBB0]' : 'border-[#C9A45C]/25'
                  }`}
                title="Phóng to (Phím ])"
              >
                <Plus className="h-3 w-3" />
              </button>
              <select
                aria-label="Phạm vi đời hiển thị"
                value={maxGenFilter === null ? 'all' : String(maxGenFilter)}
                onChange={(e) =>
                  setMaxGenFilter(e.target.value === 'all' ? null : Number(e.target.value))
                }
                className="bg-transparent px-2.5 py-1 font-mono text-[10.5px] uppercase focus:outline-none"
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

          {/* Drag-to-Pan Handscroll Tree Area */}
          <div
            ref={scrollContainerRef}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseUp}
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
                  Đồng bộ thành viên, liên kết huyết thống và thống kê từ máy chủ API.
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
                className={`flex items-center gap-2.5 rounded-[2px] border px-4 py-1.5 text-[11.5px] shadow-xl backdrop-blur-md whitespace-nowrap ${isLight
                  ? 'border-[#9B1F24]/55 bg-[#FAF6EC]/96 text-[#1B1714]'
                  : 'border-[#E5C682]/60 bg-[#171310]/94 text-[#FAF4E6]'
                  }`}
              >
                <Sparkles className={`h-3.5 w-3.5 ${isLight ? 'text-[#9B1F24]' : 'text-[#E5C682]'}`} />
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D4B16A]">
                  Huyết thống trực hệ:
                </span>
                <strong className="font-heritage">{hoveredMember.hoTen}</strong>
                <span className="opacity-50">·</span>
                <span>Đời {hoveredMember.doi}</span>
                <span className="opacity-50">·</span>
                <span className="font-mono text-[10.5px] text-[#7BD4C2]">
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
                    <h2 className="flex items-center gap-1.5 font-heritage text-[13px] font-bold uppercase tracking-[0.12em] text-[#FCF7EA]">
                      <MemorialLotusIcon size={16} className={isLight ? 'text-[#9B1F24]' : 'text-[#E05259]'} />
                      <span>Lịch Giỗ Âm Lịch</span>
                    </h2>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#D4B16A]">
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
                              <span className="font-heritage text-[12.5px] font-bold text-[#F2969B]">
                                {formatLunarShort(event.ngayAmLich, event.thangAmLich)}
                              </span>
                              <span
                                className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-medium ${isUrgent
                                  ? isLight
                                    ? 'animate-incense-pulse border-[#9B1F24]/50 bg-[#FCEEEF] text-[#9B1F24]'
                                    : 'animate-incense-pulse border-[#E5A93C]/65 bg-[#33220E] text-[#F5CB76]'
                                  : isLight
                                    ? 'border-[#D8CBB2] text-[#7A6C5C]'
                                    : 'border-[#C9A45C]/25 text-[#9E907C]'
                                  }`}
                              >
                                {daysRemaining === 0 ? 'Hôm nay' : `Còn ${daysRemaining} ngày`}
                              </span>
                            </div>
                            <div className="font-heritage mt-1 text-[13.5px] font-bold text-[#FAF4E6]">
                              Giỗ {member?.hoTen ?? event.tenSuKien}
                            </div>
                            <div className="mt-0.5 text-[11.5px] text-[#B5A894]">
                              Dương lịch: {formatDateVN(solarIso)} · {event.diaDiem}
                            </div>
                            <div className="mt-0.5 font-mono text-[10.5px] text-[#8E816F]">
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
                      className={`mt-4 w-full rounded-[2px] border py-1.5 text-center font-mono text-[10.5px] uppercase tracking-[0.14em] transition ${isLight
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
                    <h2 className="flex items-center gap-1.5 font-heritage text-[13px] font-bold uppercase tracking-[0.12em] text-[#FCF7EA]">
                      <LongevityMedallionIcon size={16} className="text-[#E5C682]" />
                      <span>Lễ Mừng Thọ</span>
                    </h2>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#D4B16A]">
                      70–100 tuổi
                    </span>
                  </div>

                  {longevityEvents.length === 0 ? (
                    <p className="text-xs text-[#918473]">Chưa có cụ chạm mốc mừng thọ năm nay.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {longevityEvents.slice(0, 2).map((ev) => {
                        const person = memberById.get(ev.maNhanVatChinh);
                        const milestone = db.mocTuoiMungTho.find((m) => m.maMocTuoi === ev.maMocTuoi);
                        return (
                          <div
                            key={ev.maSuKien}
                            className="rounded-[2px] border border-[#C9A45C]/35 bg-[#221A10]/80 p-3.5"
                          >
                            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#EBD197]">
                              {milestone
                                ? `${milestone.danhHieuMungTho} · ${milestone.tuoiMungTho} tuổi`
                                : 'Mừng thọ đầu xuân'}
                            </div>
                            <div className="font-heritage mt-1 text-[14px] font-bold text-[#FAF4E6]">
                              {person?.hoTen ?? ev.tenSuKien}
                            </div>
                            <p className="mt-1 text-[11.5px] leading-relaxed text-[#BFB3A0]">
                              Dự kiến tổ chức ngày {formatDateVN(ev.ngayDienRa)} (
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
                <h2 className="font-heritage mb-2 text-[13px] font-bold uppercase tracking-[0.12em] text-[#FCF7EA]">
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
                <blockquote className="border-l-2 border-[#52AC9C] pl-3.5 font-heritage italic text-[12px] leading-relaxed text-[#C8BCA8]">
                  “{activeTree.moTaLoiBat}”
                </blockquote>
                <div className="mt-2.5 text-right font-mono text-[10px] uppercase tracking-[0.14em] text-[#9E907C]">
                  — {activeTree.tenCayGiaPha}
                </div>
              </div>
            )}
          </div>

          <div
            className={`border-t px-5 py-2.5 text-center font-mono text-[10px] uppercase tracking-[0.16em] ${isLight
              ? 'border-[#E2D6BF] text-[#8A7B68]'
              : 'border-[#C9A45C]/18 text-[#857868]'
              }`}
          >
            Thư Tàng Gia Phả Việt
          </div>
        </aside>
      </div>

      {/* Dual-Realm Slide-Over Profile Dossier Drawer */}
      {selectedMember && detailInfo && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setSelectedMemberId(null)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Hồ sơ thành viên ${selectedMember.hoTen}`}
            className="lacquer-panel relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#C9A45C]/40 shadow-2xl"
          >
            <div
              className={`flex items-start justify-between border-b px-6 py-4 ${isLight
                ? 'border-[#DCD0B8] bg-[#F2EADA]'
                : 'border-[#C9A45C]/22 bg-[#110E0C]'
                }`}
            >
              <div className="flex items-start gap-3.5">
                <AncestralAvatar
                  hoTen={selectedMember.hoTen}
                  gioiTinh={selectedMember.gioiTinh}
                  trangThai={selectedMember.trangThai}
                  doi={selectedMember.doi}
                  size="lg"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge variant="crimson">Đời {selectedMember.doi}</StatusBadge>
                    <StatusBadge
                      variant={selectedMember.trangThai === 'Còn sống' ? 'living' : 'deceased'}
                    >
                      {selectedMember.trangThai}
                    </StatusBadge>
                    <span className="font-mono text-xs text-[#9E907C]">
                      {selectedMember.maThanhVien}
                    </span>
                  </div>
                  <h3 className="font-heritage mt-1.5 text-xl font-bold text-[#FCF7EA]">
                    {selectedMember.hoTen}
                  </h3>
                  <p className="text-xs text-[#B5A894]">
                    {selectedMember.gioiTinh} · {occupationById.get(selectedMember.maNgheNghiep)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hồ sơ thành viên"
                onClick={() => setSelectedMemberId(null)}
                className="p-1 text-[#A89B87] hover:text-[#FAF4E6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div className="grid grid-cols-2 gap-3 rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B]/80 p-4 text-xs">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#9A8C78]">
                    Ngày giờ sinh
                  </span>
                  <div className="mt-0.5 font-semibold text-[#FAF4E6]">
                    {formatDateTimeVN(selectedMember.ngayGioSinh)}
                  </div>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#9A8C78]">
                    Quê quán
                  </span>
                  <div className="mt-0.5 font-semibold text-[#FAF4E6]">
                    {hometownById.get(selectedMember.maQueQuan) ?? '—'}
                  </div>
                </div>
                <div className="col-span-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#9A8C78]">
                    Địa chỉ cư trú
                  </span>
                  <div className="mt-0.5 font-semibold text-[#FAF4E6]">
                    {selectedMember.diaChi || 'Chưa cập nhật'}
                  </div>
                </div>
              </div>

              {detailInfo.death && (
                <div className="rounded-[2px] border border-[#B3232A]/45 border-l-2 border-l-[#E05259] bg-[#261214]/85 p-4 text-xs text-[#E8D8D8] space-y-1.5">
                  <div className="flex items-center gap-1.5 font-heritage font-bold text-[#FAF4E6]">
                    <Flower2 className="h-3.5 w-3.5 text-[#E05259]" /> Hồ sơ qua đời &amp; ngày giỗ
                  </div>
                  <div>
                    Ngày giờ mất (DL): <strong>{formatDateTimeVN(detailInfo.death.ngayGioMat)}</strong>
                  </div>
                  {detailInfo.gioEvent && (
                    <div>
                      Ngày giỗ Âm lịch:{' '}
                      <strong className="text-[#F2969B]">
                        {formatLunarShort(
                          detailInfo.gioEvent.ngayAmLich,
                          detailInfo.gioEvent.thangAmLich
                        )}
                      </strong>
                    </div>
                  )}
                  <div>
                    Nguyên nhân:{' '}
                    {db.nguyenNhanMat.find((n) => n.maNguyenNhan === detailInfo.death?.maNguyenNhan)
                      ?.tenNguyenNhan ?? '—'}
                  </div>
                  <div>
                    Nơi an táng:{' '}
                    {db.diaDiemMaiTang.find((d) => d.maDiaDiem === detailInfo.death?.maDiaDiem)
                      ?.tenDiaDiem ?? '—'}
                  </div>
                </div>
              )}

              <div>
                <h4 className="font-mono mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C9B282]">
                  Quan hệ huyết thống &amp; hôn nhân
                </h4>
                <div className="rounded-[2px] border border-[#C9A45C]/25 divide-y divide-[#C9A45C]/15 text-xs bg-[#100E0C]/85">
                  <div className="flex justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[#9E907C]">Cha / Mẹ:</span>
                    <span className="font-semibold text-right text-[#FAF4E6]">
                      {detailInfo.father || detailInfo.mother
                        ? [detailInfo.father?.hoTen, detailInfo.mother?.hoTen]
                          .filter(Boolean)
                          .join(' & ')
                        : selectedMember.doi === 1
                          ? 'Thủy tổ Đời 1'
                          : 'Thành viên kết hôn'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[#9E907C]">Vợ / Chồng:</span>
                    <span className="font-semibold text-right text-[#FAF4E6]">
                      {detailInfo.spouses.length > 0
                        ? detailInfo.spouses.map((s) => s.hoTen).join(', ')
                        : 'Chưa ghi nhận'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[#9E907C]">Con cái ({detailInfo.children.length}):</span>
                    <span className="font-semibold text-right text-[#FAF4E6]">
                      {detailInfo.children.length > 0
                        ? detailInfo.children.map((c) => c.hoTen).join(', ')
                        : 'Chưa có'}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-mono mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C9B282]">
                  Thành tích đã ghi nhận ({detailInfo.achievements.length})
                </h4>
                {detailInfo.achievements.length === 0 ? (
                  <p className="text-xs text-[#918473]">Chưa có hồ sơ thành tích.</p>
                ) : (
                  <ul className="space-y-2">
                    {detailInfo.achievements.map((a) => {
                      const type = db.loaiThanhTich.find(
                        (t) => t.maLoaiThanhTich === a.maLoaiThanhTich
                      );
                      return (
                        <li
                          key={a.maGhiNhan}
                          className="rounded-[2px] border border-[#C9A45C]/25 border-l-2 border-l-[#E5C682] bg-[#161310] p-2.5 text-xs"
                        >
                          <div className="font-semibold text-[#EBD197]">
                            {type?.tenLoaiThanhTich}
                          </div>
                          <div className="mt-0.5 text-[#FAF4E6]">{a.noiDungThanhTich}</div>
                          <div className="mt-1 font-mono text-[10.5px] text-[#9A8C78]">
                            {formatDateVN(a.ngayPhatSinh)}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div
              className={`border-t p-4 space-y-2 ${isLight
                ? 'border-[#DCD0B8] bg-[#F2EADA]'
                : 'border-[#C9A45C]/22 bg-[#110E0C]'
                }`}
            >
              {(canWrite('tiep-nhan') || canWrite('thanh-tich') || canWrite('ket-thuc')) && (
                <div className="grid grid-cols-2 gap-2">
                  {canWrite('tiep-nhan') && (
                    <>
                      <PrimaryButton
                        className="text-xs py-2"
                        icon={<UserPlus className="h-3.5 w-3.5" />}
                        onClick={() =>
                          navigate('tiep-nhan', {
                            screen: 'tiep-nhan',
                            memberId: selectedMember.maThanhVien,
                            relationCode: 'LQH01',
                          })
                        }
                      >
                        + Thêm Con
                      </PrimaryButton>
                      <SecondaryButton
                        className="text-xs py-2"
                        icon={<Heart className="h-3.5 w-3.5 text-[#E05259]" />}
                        onClick={() =>
                          navigate('tiep-nhan', {
                            screen: 'tiep-nhan',
                            memberId: selectedMember.maThanhVien,
                            relationCode: 'LQH02',
                          })
                        }
                      >
                        + Vợ/Chồng
                      </SecondaryButton>
                    </>
                  )}
                  {canWrite('thanh-tich') && (
                    <SecondaryButton
                      className="text-xs py-2"
                      icon={<Award className="h-3.5 w-3.5 text-[#E5C682]" />}
                      onClick={() =>
                        navigate('thanh-tich', {
                          screen: 'thanh-tich',
                          memberId: selectedMember.maThanhVien,
                        })
                      }
                    >
                      Ghi thành tích
                    </SecondaryButton>
                  )}
                  {canWrite('ket-thuc') && selectedMember.trangThai === 'Còn sống' && (
                    <SecondaryButton
                      className="text-xs py-2"
                      icon={<CalendarHeart className="h-3.5 w-3.5 text-[#B5A894]" />}
                      onClick={() =>
                        navigate('ket-thuc', {
                          screen: 'ket-thuc',
                          memberId: selectedMember.maThanhVien,
                        })
                      }
                    >
                      Ghi kết thúc
                    </SecondaryButton>
                  )}
                </div>
              )}
              {canAccess('xung-ho') && (
                <SecondaryButton
                  className="w-full text-xs py-2"
                  icon={<GitCompareArrows className="h-3.5 w-3.5 text-[#E5C682]" />}
                  onClick={() =>
                    navigate('xung-ho', {
                      screen: 'xung-ho',
                      memberId: selectedMember.maThanhVien,
                    })
                  }
                >
                  Tra cứu xưng hô hai chiều
                </SecondaryButton>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
