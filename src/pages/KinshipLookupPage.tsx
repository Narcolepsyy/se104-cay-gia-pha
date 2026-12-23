import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Crown, GitCompareArrows, Sparkles } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { KinshipResult } from '../utils/kinship';
import { resolveKinshipApi } from '../services/kinshipApi';
import {
  FeedbackBanner,
  HeritageCard,
  PageHeader,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';
import { BrassCorner } from '../components/ui/HeritageArt';
import { AncestralAvatar } from '../components/ui/ArchivalComponents';
import { AncestralHallIcon } from '../components/ui/ArchivalIcons';

export const KinshipLookupPage: React.FC = () => {
  const { activeTreeId, treeMembers, prefill, clearPrefill } = useGenealogy();

  const [memberAId, setMemberAId] = useState(
    treeMembers.find((m) => m.maThanhVien === 'TV015')?.maThanhVien ??
      treeMembers[treeMembers.length - 1]?.maThanhVien ??
      ''
  );
  const [memberBId, setMemberBId] = useState(
    treeMembers.find((m) => m.maThanhVien === 'TV012')?.maThanhVien ?? treeMembers[0]?.maThanhVien ?? ''
  );
  const [result, setResult] = useState<KinshipResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prefill?.screen === 'xung-ho' && prefill.memberId) {
      setMemberAId(prefill.memberId);
      const other = treeMembers.find((m) => m.maThanhVien !== prefill.memberId);
      if (other) setMemberBId(other.maThanhVien);
      clearPrefill();
    }
  }, [prefill, clearPrefill, treeMembers]);

  useEffect(() => {
    if (treeMembers.length >= 2) {
      if (!treeMembers.some((m) => m.maThanhVien === memberAId)) {
        setMemberAId(treeMembers[treeMembers.length - 1].maThanhVien);
      }
      if (!treeMembers.some((m) => m.maThanhVien === memberBId)) {
        setMemberBId(treeMembers[0].maThanhVien);
      }
    }
  }, [treeMembers, memberAId, memberBId]);

  const memberA = useMemo(
    () => treeMembers.find((m) => m.maThanhVien === memberAId) ?? null,
    [treeMembers, memberAId]
  );
  const memberB = useMemo(
    () => treeMembers.find((m) => m.maThanhVien === memberBId) ?? null,
    [treeMembers, memberBId]
  );

  const fetchKinship = useCallback(
    async (signal?: AbortSignal) => {
      if (!memberAId || !memberBId || memberAId === memberBId) {
        setResult(null);
        setError(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      const res = await resolveKinshipApi(activeTreeId, memberAId, memberBId, signal);
      if (res.aborted) return;
      if (!res.ok || !res.data) {
        setResult(null);
        setError(res.message);
        setLoading(false);
        return;
      }
      setResult(res.data);
      setLoading(false);
    },
    [activeTreeId, memberAId, memberBId]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchKinship(controller.signal);
    return () => controller.abort();
  }, [fetchKinship]);

  const handleSwap = () => {
    setMemberAId(memberBId);
    setMemberBId(memberAId);
  };

  const samplePairs = useMemo(() => {
    const presets = [
      { a: 'TV015', b: 'TV012', label: 'Gia Hưng ↔ Quốc Bảo (Chú – Cháu)' },
      { a: 'TV015', b: 'TV003', label: 'Gia Hưng ↔ Văn Trưởng (Ông nội – Cháu)' },
      { a: 'TV015', b: 'TV014', label: 'Gia Hưng ↔ Minh Quân (Nhánh Ngoại)' },
      { a: 'TV010', b: 'TV003', label: 'Ngọc Lan ↔ Văn Trưởng (Con dâu – Cha chồng)' },
    ];
    const idSet = new Set(treeMembers.map((m) => m.maThanhVien));
    return presets.filter((p) => idSet.has(p.a) && idSet.has(p.b));
  }, [treeMembers]);

  return (
    <div>
      <PageHeader
        badge="Xưng hô dòng họ"
        title="Tra Cứu Quan Hệ & Xưng Hô Hai Chiều"
        subtitle="Truy vết tự động tổ tiên chung gần nhất trên phả đồ và suy diễn cách xưng hô chuẩn tiếng Việt giữa hai thành viên."
      />

      {/* Selection Bar */}
      <HeritageCard
        className="mb-6"
        title="Chọn Hai Thành Viên Cần Đối Chiếu"
        headerRight={
          <SecondaryButton
            type="button"
            onClick={handleSwap}
            className="text-xs py-1.5 px-3"
            icon={<ArrowLeftRight className="h-3.5 w-3.5 text-[#E5C682]" />}
          >
            Đổi chiều A ↔ B
          </SecondaryButton>
        }
      >
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-11">
          <div className="md:col-span-5">
            <label className="heritage-label">Thành viên A *</label>
            <select
              value={memberAId}
              onChange={(e) => setMemberAId(e.target.value)}
              className="heritage-input font-semibold"
            >
              {treeMembers.map((m) => (
                <option key={m.maThanhVien} value={m.maThanhVien}>
                  {m.maThanhVien} – {m.hoTen} (Đời {m.doi}, {m.gioiTinh})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center pb-1.5 md:col-span-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#C9A45C]/45 bg-[#231B11] text-[#E5C682]">
              <GitCompareArrows className="h-5 w-5" />
            </div>
          </div>

          <div className="md:col-span-5">
            <label className="heritage-label">Thành viên B *</label>
            <select
              value={memberBId}
              onChange={(e) => setMemberBId(e.target.value)}
              className="heritage-input font-semibold"
            >
              {treeMembers.map((m) => (
                <option key={m.maThanhVien} value={m.maThanhVien}>
                  {m.maThanhVien} – {m.hoTen} (Đời {m.doi}, {m.gioiTinh})
                </option>
              ))}
            </select>
          </div>
        </div>

        {samplePairs.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#C9A45C]/18 pt-3.5">
            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A89B87]">
              <Sparkles className="h-3.5 w-3.5 text-[#E5C682]" /> Thử nhanh:
            </span>
            {samplePairs.map((sp) => (
              <button
                key={sp.label}
                type="button"
                onClick={() => {
                  setMemberAId(sp.a);
                  setMemberBId(sp.b);
                }}
                className="rounded-[2px] border border-[#C9A45C]/30 bg-[#1B1713] px-3 py-1 text-xs font-medium text-[#D9CBB5] hover:border-[#E5C682] hover:text-[#FFF8EB] transition"
              >
                {sp.label}
              </button>
            ))}
          </div>
        )}
      </HeritageCard>

      {memberA && memberB && memberA.maThanhVien === memberB.maThanhVien && (
        <FeedbackBanner
          type="info"
          message="Vui lòng chọn hai thành viên khác nhau để phân tích quan hệ họ hàng và cách xưng hô."
        />
      )}

      {error && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-[2px] border border-[#E05259]/50 bg-[#5C1216]/75 px-4 py-3 text-xs text-[#FFE8E9]">
          <span>{error}</span>
          <SecondaryButton
            type="button"
            onClick={() => void fetchKinship()}
            className="py-1 px-3 text-xs"
          >
            Thử lại
          </SecondaryButton>
        </div>
      )}

      {loading && !result && (
        <HeritageCard>
          <p className="py-6 text-center text-sm text-[#A89B87]">
            Đang phân tích tổ tiên chung gần nhất (LCA) và quy tắc xưng hô...
          </p>
        </HeritageCard>
      )}

      {/* Result Plaque (BM9) */}
      {result && (
        <div className={`space-y-6 transition-opacity ${loading ? 'opacity-65' : 'opacity-100'}`}>
          {/* Two-way Engraved Lacquer Addressing Plaques */}
          <div
            key={`${result.memberA.maThanhVien}-${result.memberB.maThanhVien}`}
            className="lacquer-panel animate-unfurl relative grid grid-cols-1 overflow-hidden rounded-[3px] border border-[#C9A45C]/40 divide-y divide-[#C9A45C]/20 md:grid-cols-2 md:divide-x md:divide-y-0"
          >
            <BrassCorner position="tl" />
            <BrassCorner position="tr" />
            <BrassCorner position="bl" />
            <BrassCorner position="br" />

            <div className="relative z-10 py-7 px-7 sm:px-9">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#F2969B]">
                    I. Danh xưng A gọi B
                  </div>
                  <div className="mt-2 text-[13px] text-[#BFB3A0]">
                    <strong className="text-[#FAF4E6]">{result.memberA.hoTen}</strong> (Đời{' '}
                    {result.memberA.doi}) gọi{' '}
                    <strong className="text-[#FAF4E6]">{result.memberB.hoTen}</strong> (Đời{' '}
                    {result.memberB.doi}) là:
                  </div>
                  <div className="animate-seal-in font-heritage mt-3 text-3xl font-bold text-[#F7B2B6]">
                    “{result.aCallsB}”
                  </div>
                </div>
                <AncestralAvatar
                  hoTen={result.memberA.hoTen}
                  gioiTinh={result.memberA.gioiTinh}
                  trangThai={result.memberA.trangThai}
                  doi={result.memberA.doi}
                  size="md"
                />
              </div>
            </div>

            <div className="relative z-10 bg-[#121C1A]/55 py-7 px-7 sm:px-9">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#7BD4C2]">
                    II. Danh xưng B gọi A
                  </div>
                  <div className="mt-2 text-[13px] text-[#BFB3A0]">
                    <strong className="text-[#FAF4E6]">{result.memberB.hoTen}</strong> (Đời{' '}
                    {result.memberB.doi}) gọi{' '}
                    <strong className="text-[#FAF4E6]">{result.memberA.hoTen}</strong> (Đời{' '}
                    {result.memberA.doi}) là:
                  </div>
                  <div className="animate-seal-in font-heritage mt-3 text-3xl font-bold text-[#8FE0CF]">
                    “{result.bCallsA}”
                  </div>
                </div>
                <AncestralAvatar
                  hoTen={result.memberB.hoTen}
                  gioiTinh={result.memberB.gioiTinh}
                  trangThai={result.memberB.trangThai}
                  doi={result.memberB.doi}
                  size="md"
                />
              </div>
            </div>
          </div>

          {/* Structured Metadata & Golden Bloodline Arch */}
          <HeritageCard title="Chi Tiết Phân Tích Huyết Thống & Tổ Tiên Chung">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B] p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9A8C78]">
                  Tổ tiên chung gần nhất
                </div>
                <div className="font-heritage mt-1.5 text-base font-bold text-[#FCF7EA] flex items-center gap-1.5">
                  {result.lca && <AncestralHallIcon size={17} className="text-[#E5C682] shrink-0" />}
                  <span>
                    {result.lca ? result.lca.hoTen : 'Không qua tổ tiên chung (Vợ/Chồng)'}
                  </span>
                </div>
              </div>

              <div className="rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B] p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9A8C78]">
                  Đời của tổ tiên chung
                </div>
                <div className="font-heritage mt-1.5 text-base font-bold text-[#EBD197]">
                  {result.lcaGeneration ? `Đời ${result.lcaGeneration}` : '—'}
                </div>
              </div>

              <div className="rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B] p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9A8C78]">
                  Khoảng cách đời
                </div>
                <div className="font-heritage mt-1.5 text-base font-bold text-[#FAF4E6]">
                  {result.generationGap === 0
                    ? 'Cùng thế hệ (0 đời)'
                    : `Cách ${result.generationGap} đời`}
                </div>
              </div>

              <div className="rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B] p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9A8C78]">
                  Nhánh quan hệ
                </div>
                <div className="mt-1.5">
                  <StatusBadge variant="crimson">{result.relationBranch}</StatusBadge>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-[2px] border border-[#C9A45C]/25 bg-[#0F0D0B]/90 p-4">
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C9B282]">
                Kết luận quan hệ họ hàng
              </div>
              <p className="mt-1 text-sm font-medium text-[#FAF4E6]">{result.relationSummary}</p>

              {/* Animated Golden Bloodline Arch Visualizer */}
              {result.lca && (
                <div className="mt-4 border-t border-[#C9A45C]/20 pt-5">
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#A89B87]">
                      Sơ đồ vòm huyết thống (A → Tổ tiên chung → B)
                    </span>
                    <span className="font-heritage italic text-[11.5px] text-[#E5C682]">
                      {result.pathAtoLCA.length + result.pathLCAtoB.length - 1} mắt xích phả hệ
                    </span>
                  </div>

                  <div className="relative overflow-hidden rounded-[2px] border border-[#C9A45C]/25 bg-gradient-to-b from-[#171310] to-[#0D0B09] px-4 py-6">
                    <svg
                      viewBox="0 0 800 120"
                      fill="none"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-x-6 top-6 h-24 w-[calc(100%-48px)] opacity-85"
                      aria-hidden="true"
                    >
                      <path
                        key={`arch-${result.memberA.maThanhVien}-${result.memberB.maThanhVien}`}
                        d="M 40 96 Q 220 12, 400 22 Q 580 12, 760 96"
                        stroke="#E5C682"
                        strokeWidth="1.8"
                        strokeDasharray="4 4"
                        className="animate-arch-draw"
                      />
                    </svg>

                    {/* Apex LCA Temple Crest */}
                    <div className="relative z-10 mb-5 flex justify-center">
                      <div className="inline-flex items-center gap-2.5 rounded-[2px] border border-[#E5C682]/75 bg-[#251C10] px-4 py-2 shadow-[0_0_24px_rgba(229,198,130,0.2)]">
                        <AncestralHallIcon size={20} className="text-[#F2969B]" />
                        <div>
                          <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#E5C682]">
                            Tổ tiên chung gần nhất
                          </div>
                          <div className="font-heritage text-sm font-bold text-[#FCF7EA]">
                            {result.lca.hoTen} · Đời {result.lca.doi}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Ascending & Descending Chain */}
                    <div className="relative z-10 flex flex-wrap items-center justify-center gap-2">
                      {result.pathAtoLCA.map((node, i) => {
                        const isLca = node.maThanhVien === result.lca?.maThanhVien;
                        return (
                          <React.Fragment key={`a-${node.maThanhVien}-${i}`}>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 text-xs font-semibold transition ${
                                isLca
                                  ? 'border-[#E5C682]/75 bg-[#2B2112] text-[#F5DC9F]'
                                  : i === 0
                                    ? 'btn-solid-crimson border-[#E5C682]/55 bg-[#9B1F24] text-[#FFF8EB]'
                                    : 'border-[#C9A45C]/30 bg-[#1B1713] text-[#FAF4E6]'
                              }`}
                            >
                              {isLca && <Crown className="h-3.5 w-3.5 text-[#E5C682]" />}
                              {node.hoTen} (Đời {node.doi})
                            </span>
                            {(!isLca || result.pathLCAtoB.length > 1) && (
                              <ArrowRight className="h-3.5 w-3.5 text-[#D4B16A]" />
                            )}
                          </React.Fragment>
                        );
                      })}
                      {result.pathLCAtoB.slice(1).map((node, i, arr) => {
                        const isEnd = i === arr.length - 1;
                        return (
                          <React.Fragment key={`b-${node.maThanhVien}-${i}`}>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 text-xs font-semibold ${
                                isEnd
                                  ? 'btn-solid-jade border-[#52AC9C]/80 bg-[#183C35] text-[#C8F5EB]'
                                  : 'border-[#C9A45C]/30 bg-[#1B1713] text-[#FAF4E6]'
                              }`}
                            >
                              {node.hoTen} (Đời {node.doi})
                            </span>
                            {!isEnd && <ArrowRight className="h-3.5 w-3.5 text-[#D4B16A]" />}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </HeritageCard>
        </div>
      )}
    </div>
  );
};
