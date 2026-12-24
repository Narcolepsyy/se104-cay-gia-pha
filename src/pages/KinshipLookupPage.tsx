import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Crown, GitCompareArrows, UserPlus } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { KinshipResult } from '../utils/kinship';
import { resolveKinshipApi } from '../services/kinshipApi';
import { useEntryState } from '../hooks/useEntryState';
import { formatDateVN, todayIso } from '../utils/format';
import { PrintSheet } from '../components/ui/PrintSheet';
import { AncestralAvatar } from '../components/ui/ArchivalComponents';
import { AncestralHallIcon } from '../components/ui/ArchivalIcons';
import { Field, RequiredNote } from '../components/ui/Field';
import { BrassCorner } from '../components/ui/HeritageArt';
import { FeedbackBanner, HeritageCard, PageHeader, StatusBadge } from '../components/ui/Primitives';
import { PrintButton, SecondaryButton } from '../components/ui/actions';

export const KinshipLookupPage: React.FC = () => {
  const { activeTree, activeTreeId, treeMembers, prefill, clearPrefill, navigate, canWrite } =
    useGenealogy();
  const enoughMembers = treeMembers.length >= 2;

  const [memberAId, setMemberAId] = useEntryState(
    'xung-ho-a',
    treeMembers.find((m) => m.maThanhVien === 'TV015')?.maThanhVien ??
      treeMembers[treeMembers.length - 1]?.maThanhVien ??
      ''
  );
  const [memberBId, setMemberBId] = useEntryState(
    'xung-ho-b',
    treeMembers.find((m) => m.maThanhVien === 'TV012')?.maThanhVien ??
      treeMembers[0]?.maThanhVien ??
      ''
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
    if (enoughMembers) {
      if (!treeMembers.some((m) => m.maThanhVien === memberAId)) {
        setMemberAId(treeMembers[treeMembers.length - 1].maThanhVien);
      }
      if (!treeMembers.some((m) => m.maThanhVien === memberBId)) {
        setMemberBId(treeMembers[0].maThanhVien);
      }
    }
  }, [treeMembers, enoughMembers, memberAId, memberBId]);

  const fetchKinship = useCallback(
    async (signal?: AbortSignal) => {
      if (!enoughMembers || !memberAId || !memberBId || memberAId === memberBId) {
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
    [activeTreeId, enoughMembers, memberAId, memberBId]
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
      { a: 'TV015', b: 'TV012', label: 'Gia Hưng và Quốc Bảo (chú, cháu)' },
      { a: 'TV015', b: 'TV003', label: 'Gia Hưng và Văn Trưởng (ông nội, cháu)' },
      { a: 'TV015', b: 'TV014', label: 'Gia Hưng và Minh Quân (nhánh ngoại)' },
      { a: 'TV010', b: 'TV003', label: 'Ngọc Lan và Văn Trưởng (con dâu, cha chồng)' },
    ];
    const idSet = new Set(treeMembers.map((m) => m.maThanhVien));
    return presets.filter((p) => idSet.has(p.a) && idSet.has(p.b));
  }, [treeMembers]);

  return (
    <div>
      <PageHeader
        badge="Xưng hô dòng họ"
        title="Tra cứu quan hệ và xưng hô"
        subtitle="Tìm tổ tiên chung gần nhất trên phả đồ và cách xưng hô hai chiều giữa hai thành viên."
        actions={<PrintButton onClick={() => window.print()} disabled={!result} />}
      />
      <HeritageCard
        className="mb-6"
        title="Chọn hai thành viên"
        headerRight={
          <SecondaryButton
            onClick={handleSwap}
            disabled={!enoughMembers}
            compact
            icon={<ArrowLeftRight className="h-4 w-4" />}
          >
            Đổi chỗ A và B
          </SecondaryButton>
        }
      >
        {!enoughMembers && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-normal">
              {treeMembers.length === 0
                ? 'Cây gia phả này chưa có thành viên nào.'
                : `Cây gia phả này mới có một thành viên là ${treeMembers[0].hoTen}.`}{' '}
              Cần ít nhất hai thành viên để tra cứu cách xưng hô.
            </p>
            {canWrite('tiep-nhan') && (
              <SecondaryButton
                icon={<UserPlus className="h-4 w-4" />}
                onClick={() => navigate('tiep-nhan')}
              >
                Tiếp nhận thành viên
              </SecondaryButton>
            )}
          </div>
        )}
        <div
          className={`grid-cols-1 items-start gap-4 md:grid-cols-11 ${enoughMembers ? 'grid' : 'hidden'}`}
        >
          <Field className="md:col-span-5" label="Thành viên A" required>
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
          </Field>

          <div className="flex justify-center md:col-span-1 md:pt-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[2px] border border-line bg-raised text-muted">
              <GitCompareArrows className="h-5 w-5" />
            </div>
          </div>

          <Field
            className="md:col-span-5"
            label="Thành viên B"
            required
            error={
              memberBId && memberAId === memberBId
                ? 'Hai thành viên phải khác nhau. Vui lòng chọn người khác.'
                : undefined
            }
          >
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
          </Field>
        </div>

        {enoughMembers && <RequiredNote />}

        {samplePairs.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
            <span className="inline-flex items-center text-sm text-muted">Thử nhanh:</span>
            {samplePairs.map((sp) => (
              <SecondaryButton
                key={sp.label}
                compact
                onClick={() => {
                  setMemberAId(sp.a);
                  setMemberBId(sp.b);
                }}
              >
                {sp.label}
              </SecondaryButton>
            ))}
          </div>
        )}
      </HeritageCard>

      {error && (
        <FeedbackBanner
          type="error"
          message={error}
          onRetry={() => void fetchKinship()}
          onClose={() => setError(null)}
        />
      )}

      {loading && !result && (
        <HeritageCard>
          <p className="py-6 text-center text-sm text-muted">
            Đang tìm tổ tiên chung và cách xưng hô...
          </p>
        </HeritageCard>
      )}
      {result && (
        <div className={`space-y-6 transition-opacity ${loading ? 'opacity-65' : 'opacity-100'}`}>
          <div
            key={`${result.memberA.maThanhVien}-${result.memberB.maThanhVien}`}
            className="lacquer-panel animate-unfurl relative grid grid-cols-1 overflow-hidden rounded-[3px] border border-line divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0"
          >
            <BrassCorner position="tl" />
            <BrassCorner position="tr" />
            <BrassCorner position="bl" />
            <BrassCorner position="br" />

            <div className="relative z-10 px-7 py-5 sm:px-9">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-muted">A gọi B</div>
                  <div className="mt-2 text-sm text-normal">
                    <strong className="text-strong">{result.memberA.hoTen}</strong> (Đời{' '}
                    {result.memberA.doi}) gọi{' '}
                    <strong className="text-strong">{result.memberB.hoTen}</strong> (Đời{' '}
                    {result.memberB.doi}) là:
                  </div>
                  <div className="animate-seal-in mt-3 text-3xl font-bold text-action">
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

            <div className="relative z-10 px-7 py-5 sm:px-9">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-muted">B gọi A</div>
                  <div className="mt-2 text-sm text-normal">
                    <strong className="text-strong">{result.memberB.hoTen}</strong> (Đời{' '}
                    {result.memberB.doi}) gọi{' '}
                    <strong className="text-strong">{result.memberA.hoTen}</strong> (Đời{' '}
                    {result.memberA.doi}) là:
                  </div>
                  <div className="animate-seal-in mt-3 text-3xl font-bold text-action">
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
          <HeritageCard title="Quan hệ và tổ tiên chung">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[2px] border border-line bg-well p-4">
                <div className="text-sm text-muted">Tổ tiên chung gần nhất</div>
                <div className="mt-1.5 text-base font-bold text-strong flex items-center gap-1.5">
                  {result.lca && <AncestralHallIcon size={17} className="text-muted shrink-0" />}
                  <span>
                    {result.lca ? result.lca.hoTen : 'Không qua tổ tiên chung (Vợ/Chồng)'}
                  </span>
                </div>
              </div>

              <div className="rounded-[2px] border border-line bg-well p-4">
                <div className="text-sm text-muted">Đời của tổ tiên chung</div>
                <div className="mt-1.5 text-base font-bold text-strong">
                  {result.lcaGeneration ? `Đời ${result.lcaGeneration}` : '—'}
                </div>
              </div>

              <div className="rounded-[2px] border border-line bg-well p-4">
                <div className="text-sm text-muted">Khoảng cách đời</div>
                <div className="mt-1.5 text-base font-bold text-strong">
                  {result.generationGap === 0
                    ? 'Cùng thế hệ (0 đời)'
                    : `Cách ${result.generationGap} đời`}
                </div>
              </div>

              <div className="rounded-[2px] border border-line bg-well p-4">
                <div className="text-sm text-muted">Nhánh quan hệ</div>
                <div className="mt-1.5">
                  <StatusBadge variant="neutral">{result.relationBranch}</StatusBadge>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-[2px] border border-line bg-well p-4">
              <div className="text-sm font-semibold text-muted">Kết luận quan hệ họ hàng</div>
              <p className="mt-1 text-sm font-medium text-strong">{result.relationSummary}</p>
              {result.lca && (
                <div className="mt-4 border-t border-line pt-5">
                  <div className="mb-3 flex items-center justify-between text-sm">
                    <span className="text-sm font-semibold text-muted">
                      Đường nối từ A qua tổ tiên chung đến B
                    </span>
                    <span className="text-sm text-muted">
                      {result.pathAtoLCA.length + result.pathLCAtoB.length - 1} người trên đường nối
                    </span>
                  </div>

                  <div className="rounded-[2px] border border-line bg-panel px-4 py-5">
                    <div className="flex flex-wrap items-center gap-2">
                      {result.pathAtoLCA.map((node, i) => {
                        const isLca = node.maThanhVien === result.lca?.maThanhVien;
                        return (
                          <React.Fragment key={`a-${node.maThanhVien}-${i}`}>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 text-sm font-semibold ${
                                isLca
                                  ? 'border-line-strong bg-raised text-strong'
                                  : i === 0
                                    ? 'border-action-fill bg-action-fill text-on-fill'
                                    : 'border-line bg-field text-strong'
                              }`}
                            >
                              {isLca && <Crown className="h-4 w-4 text-muted" />}
                              {node.hoTen} (Đời {node.doi})
                            </span>
                            {(!isLca || result.pathLCAtoB.length > 1) && (
                              <ArrowRight className="h-3.5 w-3.5 text-muted" />
                            )}
                          </React.Fragment>
                        );
                      })}
                      {result.pathLCAtoB.slice(1).map((node, i, arr) => {
                        const isEnd = i === arr.length - 1;
                        return (
                          <React.Fragment key={`b-${node.maThanhVien}-${i}`}>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 text-sm font-semibold ${
                                isEnd
                                  ? 'border-action-fill bg-action-fill text-on-fill'
                                  : 'border-line bg-field text-strong'
                              }`}
                            >
                              {node.hoTen} (Đời {node.doi})
                            </span>
                            {!isEnd && <ArrowRight className="h-3.5 w-3.5 text-muted" />}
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

      {result && (
        <PrintSheet title="PHIẾU TRA CỨU QUAN HỆ THÀNH VIÊN" subtitle={activeTree?.tenCayGiaPha}>
          <table className="print-table">
            <tbody>
              <tr>
                <td>
                  Thành viên A: {result.memberA.hoTen} (đời {result.memberA.doi})
                </td>
                <td>
                  Thành viên B: {result.memberB.hoTen} (đời {result.memberB.doi})
                </td>
              </tr>
              <tr>
                <td>Tổ tiên chung gần nhất: {result.lca?.hoTen ?? 'Không có'}</td>
                <td>Đời của tổ tiên chung: {result.lcaGeneration ?? '—'}</td>
              </tr>
              <tr>
                <td>Khoảng cách đời: {result.generationGap}</td>
                <td>Nhánh quan hệ: {result.relationBranch}</td>
              </tr>
              <tr>
                <td>
                  A gọi B là: <strong>{result.aCallsB}</strong>
                </td>
                <td>
                  B gọi A là: <strong>{result.bCallsA}</strong>
                </td>
              </tr>
              <tr>
                <td colSpan={2}>Kết luận: {result.relationSummary}</td>
              </tr>
            </tbody>
          </table>
          <p className="print-footer">Ngày in: {formatDateVN(todayIso())}</p>
        </PrintSheet>
      )}
    </div>
  );
};
