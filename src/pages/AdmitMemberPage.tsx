import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GitBranch, Pencil, RotateCcw, Save, Search, UserPlus, X } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { ThanhVien } from '../types/models';
import {
  createMemberApi,
  deleteMemberApi,
  fetchTreeMembersApi,
  updateMemberApi,
} from '../services/memberApi';
import {
  computeExpectedGeneration,
  findRecordedSpousesForMember,
  isChildRelationCode,
  resolveAnchorSelection,
} from '../utils/admitSelection';
import { formatDateVN, todayIso } from '../utils/format';
import {
  FeedbackBanner,
  HeritageCard,
  IconButton,
  InlineDeleteConfirm,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';

interface FeedbackState {
  type: 'success' | 'error' | 'info';
  message: string;
  details?: string[];
}

const PAGE_SIZE = 50;

export const AdmitMemberPage: React.FC = () => {
  const {
    db,
    activeTreeId,
    prefill,
    clearPrefill,
    upsertMemberLocal,
    removeMemberLocal,
    replaceTreeMembersLocal,
    navigate,
    canAccess,
  } = useGenealogy();

  const initialPrefill = prefill?.screen === 'tiep-nhan' ? prefill : null;

  const [selectedTreeId, setSelectedTreeId] = useState(activeTreeId);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [maThanhVienCu, setMaThanhVienCu] = useState<string>(initialPrefill?.memberId ?? '');
  const [pendingPrefillMemberId, setPendingPrefillMemberId] = useState<string | null>(
    initialPrefill?.memberId ?? null
  );
  const [staleAnchorId, setStaleAnchorId] = useState<string | null>(null);
  const [maLoaiQuanHe, setMaLoaiQuanHe] = useState(
    initialPrefill?.relationCode ?? db.loaiQuanHe[0]?.maLoaiQuanHe ?? 'LQH01'
  );
  const [maChaMeConLai, setMaChaMeConLai] = useState('');
  const [ngayPhatSinh, setNgayPhatSinh] = useState(todayIso());
  const [hoTen, setHoTen] = useState('');
  const [gioiTinh, setGioiTinh] = useState<'Nam' | 'Nữ'>('Nam');
  const [ngayGioSinh, setNgayGioSinh] = useState(`${todayIso()}T08:00`);
  const [maQueQuan, setMaQueQuan] = useState(db.queQuan[0]?.maQueQuan ?? '');
  const [maNgheNghiep, setMaNgheNghiep] = useState(db.ngheNghiep[0]?.maNgheNghiep ?? '');
  const [diaChi, setDiaChi] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(true);
  const [hasSyncedTreeId, setHasSyncedTreeId] = useState<string | null>(null);
  const [deletingMemberId, setDeletingMemberId] = useState<string | null>(null);
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const skipAutoOtherParentRef = useRef(false);
  const fetchRequestIdRef = useRef(0);
  const prevActiveTreeIdRef = useRef(activeTreeId);

  useEffect(() => {
    if (prevActiveTreeIdRef.current !== activeTreeId) {
      prevActiveTreeIdRef.current = activeTreeId;
      setSelectedTreeId(activeTreeId);
      setEditingMemberId(null);
      setPendingPrefillMemberId(null);
      setMaThanhVienCu('');
      setMaChaMeConLai('');
      setStaleAnchorId(null);
      setFieldErrors({});
      setFeedback(null);
    }
  }, [activeTreeId]);

  useEffect(() => {
    const requestId = ++fetchRequestIdRef.current;
    const controller = new AbortController();
    setApiConnected(null);
    setIsSyncing(true);
    fetchTreeMembersApi(selectedTreeId, { signal: controller.signal }).then((res) => {
      if (controller.signal.aborted || requestId !== fetchRequestIdRef.current || res.aborted) {
        return;
      }
      setIsSyncing(false);
      setHasSyncedTreeId(selectedTreeId);
      if (res.ok && Array.isArray(res.data)) {
        setApiConnected(true);
        replaceTreeMembersLocal(selectedTreeId, res.data);
      } else {
        setApiConnected(res.networkError ? false : null);
        setFeedback({
          type: 'error',
          message: res.ok ? 'Dữ liệu thành viên từ API không hợp lệ.' : res.message,
          details: res.details,
        });
      }
    });
    return () => {
      controller.abort();
    };
  }, [selectedTreeId]);

  const membersInTree = useMemo(
    () => db.thanhVien.filter((m) => m.maCayGiaPha === selectedTreeId),
    [db.thanhVien, selectedTreeId]
  );

  const editingMember = useMemo(
    () => (editingMemberId ? membersInTree.find((m) => m.maThanhVien === editingMemberId) ?? null : null),
    [membersInTree, editingMemberId]
  );

  const isEditingFounder = Boolean(
    editingMember && editingMember.maThanhVienCu === null && editingMember.maLoaiQuanHe === null
  );

  const anchorDisabled = membersInTree.length === 0 || isEditingFounder;

  const availableAnchors = useMemo(
    () =>
      editingMemberId
        ? membersInTree.filter((m) => m.maThanhVien !== editingMemberId)
        : membersInTree,
    [membersInTree, editingMemberId]
  );

  useEffect(() => {
    if (prefill?.screen === 'tiep-nhan') {
      if (prefill.memberId) {
        setPendingPrefillMemberId(prefill.memberId);
        setMaThanhVienCu(prefill.memberId);
        setStaleAnchorId(null);
      }
      if (prefill.relationCode) {
        setMaLoaiQuanHe(prefill.relationCode);
      }
      setFieldErrors((prev) => {
        if (!prev.maThanhVienCu) return prev;
        const next = { ...prev };
        delete next.maThanhVienCu;
        return next;
      });
      clearPrefill();
    }
  }, [prefill, clearPrefill]);

  const isCurrentTreeSyncing = isSyncing || hasSyncedTreeId !== selectedTreeId;

  useEffect(() => {
    const resolved = resolveAnchorSelection({
      isEditingFounder,
      availableAnchors,
      currentAnchorId: maThanhVienCu,
      pendingPrefillMemberId,
      isSyncing: isCurrentTreeSyncing,
    });

    if (resolved.anchorId !== maThanhVienCu) {
      setMaThanhVienCu(resolved.anchorId);
    }
    if (resolved.pendingPrefillMemberId !== pendingPrefillMemberId) {
      setPendingPrefillMemberId(resolved.pendingPrefillMemberId);
    }
    if (resolved.staleMemberId) {
      setStaleAnchorId(resolved.staleMemberId);
      setFieldErrors((prev) => ({
        ...prev,
        maThanhVienCu: `Thành viên cũ "${resolved.staleMemberId}" không tồn tại trong cây ${selectedTreeId}. Vui lòng chọn lại thành viên hợp lệ.`,
      }));
    } else if (resolved.anchorId && staleAnchorId) {
      setStaleAnchorId(null);
    }
  }, [
    isEditingFounder,
    availableAnchors,
    maThanhVienCu,
    pendingPrefillMemberId,
    isCurrentTreeSyncing,
    selectedTreeId,
    staleAnchorId,
  ]);

  const selectedOldMember = useMemo(
    () => availableAnchors.find((m) => m.maThanhVien === maThanhVienCu) ?? null,
    [availableAnchors, maThanhVienCu]
  );

  const isChildRelation = useMemo(
    () => (anchorDisabled ? false : isChildRelationCode(maLoaiQuanHe, db.loaiQuanHe)),
    [db.loaiQuanHe, maLoaiQuanHe, anchorDisabled]
  );

  const recordedSpousesOfOld = useMemo(
    () =>
      findRecordedSpousesForMember(
        selectedOldMember,
        membersInTree,
        db.loaiQuanHe,
        editingMemberId
      ),
    [membersInTree, selectedOldMember, db.loaiQuanHe, editingMemberId]
  );

  useEffect(() => {
    if (skipAutoOtherParentRef.current) {
      skipAutoOtherParentRef.current = false;
      return;
    }
    if (isChildRelation && recordedSpousesOfOld.length > 0) {
      setMaChaMeConLai(recordedSpousesOfOld[0].maThanhVien);
    } else {
      setMaChaMeConLai('');
    }
  }, [isChildRelation, recordedSpousesOfOld]);

  const computedDoi = useMemo(
    () => computeExpectedGeneration(anchorDisabled, selectedOldMember, isChildRelation),
    [anchorDisabled, selectedOldMember, isChildRelation]
  );

  const inferredParentsPreview = useMemo(() => {
    if (!isChildRelation || !selectedOldMember) return null;
    const other = maChaMeConLai
      ? membersInTree.find((m) => m.maThanhVien === maChaMeConLai) ?? null
      : null;
    if (selectedOldMember.gioiTinh === 'Nam') {
      return { cha: selectedOldMember.hoTen, me: other?.hoTen ?? 'Chưa ghi nhận' };
    }
    return { cha: other?.hoTen ?? 'Chưa ghi nhận', me: selectedOldMember.hoTen };
  }, [isChildRelation, selectedOldMember, maChaMeConLai, membersInTree]);

  const handleReset = () => {
    setEditingMemberId(null);
    setPendingPrefillMemberId(null);
    setStaleAnchorId(null);
    setHoTen('');
    setGioiTinh('Nam');
    setNgayPhatSinh(todayIso());
    setNgayGioSinh(`${todayIso()}T08:00`);
    setDiaChi('');
    setMaQueQuan(db.queQuan[0]?.maQueQuan ?? '');
    setMaNgheNghiep(db.ngheNghiep[0]?.maNgheNghiep ?? '');
    setFieldErrors({});
    setFeedback(null);
  };

  const handleStartEdit = (member: ThanhVien) => {
    skipAutoOtherParentRef.current = true;
    setEditingMemberId(member.maThanhVien);
    setPendingPrefillMemberId(null);
    setStaleAnchorId(null);
    setSelectedTreeId(member.maCayGiaPha);
    setMaThanhVienCu(member.maThanhVienCu ?? '');
    setMaLoaiQuanHe(member.maLoaiQuanHe ?? (db.loaiQuanHe[0]?.maLoaiQuanHe ?? 'LQH01'));

    const anchor = member.maThanhVienCu
      ? membersInTree.find((m) => m.maThanhVien === member.maThanhVienCu)
      : null;
    const otherParentId =
      anchor?.gioiTinh === 'Nam'
        ? member.maMe ?? ''
        : anchor?.gioiTinh === 'Nữ'
          ? member.maCha ?? ''
          : '';
    setMaChaMeConLai(otherParentId);

    setHoTen(member.hoTen);
    setGioiTinh(member.gioiTinh);
    setNgayGioSinh(member.ngayGioSinh.slice(0, 16));
    setNgayPhatSinh(member.ngayPhatSinh.slice(0, 10));
    setMaQueQuan(member.maQueQuan);
    setMaNgheNghiep(member.maNgheNghiep);
    setDiaChi(member.diaChi);
    setFieldErrors({});
    setFeedback({
      type: 'info',
      message: `Đang chỉnh sửa hồ sơ ${member.hoTen} (${member.maThanhVien}). Thay đổi sẽ được lưu trực tiếp qua API.`,
    });
  };

  const handleDeleteMember = async (member: ThanhVien) => {
    setDeletingMemberId(member.maThanhVien);
    setFieldErrors({});
    const res = await deleteMemberApi(member.maThanhVien);
    setDeletingMemberId(null);

    if (!res.ok) {
      if (res.networkError) setApiConnected(false);
      setFeedback({
        type: 'error',
        message: res.message,
        details: res.details,
      });
      return;
    }

    setApiConnected(true);
    removeMemberLocal(member.maThanhVien);
    if (editingMemberId === member.maThanhVien) {
      setEditingMemberId(null);
      setHoTen('');
      setDiaChi('');
    }
    setFeedback({
      type: 'success',
      message: res.message,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anchorDisabled && !selectedOldMember) {
      const msg = staleAnchorId
        ? `Thành viên cũ "${staleAnchorId}" không còn tồn tại trong cây ${selectedTreeId}. Vui lòng chọn lại thành viên cũ hợp lệ.`
        : 'Vui lòng chọn Thành viên cũ hợp lệ trước khi lưu hồ sơ.';
      setFieldErrors({ maThanhVienCu: msg });
      setFeedback({ type: 'error', message: msg });
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});

    const basePayload = {
      maThanhVienCu: anchorDisabled ? null : maThanhVienCu || null,
      maLoaiQuanHe: anchorDisabled ? null : maLoaiQuanHe || null,
      maChaMeConLai: isChildRelation ? (maChaMeConLai || null) : undefined,
      ngayPhatSinh,
      hoTen,
      gioiTinh,
      ngayGioSinh,
      maQueQuan,
      maNgheNghiep,
      diaChi,
    };

    const res = editingMemberId
      ? await updateMemberApi(editingMemberId, basePayload)
      : await createMemberApi(selectedTreeId, basePayload);

    setIsSubmitting(false);

    if (!res.ok) {
      if (res.networkError) setApiConnected(false);
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFeedback({
        type: 'error',
        message: res.message,
        details: res.details,
      });
      return;
    }

    setApiConnected(true);
    if (res.data) {
      const previousDoi = editingMember?.doi;
      upsertMemberLocal(res.data);
      // If editing changed generation, refresh tree list so cascaded descendant generations stay synced
      if (editingMemberId && previousDoi !== undefined && res.data.doi !== previousDoi) {
        const refreshed = await fetchTreeMembersApi(selectedTreeId);
        if (refreshed.ok && Array.isArray(refreshed.data)) {
          replaceTreeMembersLocal(selectedTreeId, refreshed.data);
        }
      }
    }

    setFeedback({
      type: 'success',
      message: res.message,
    });

    if (editingMemberId) {
      setEditingMemberId(null);
    }
    setHoTen('');
    setDiaChi('');
  };

  // Cây lớn có hàng nghìn hồ sơ: chỉ dựng một trang bảng, và chỉ dựng lại danh sách chọn khi dữ liệu đổi
  const [listQuery, setListQuery] = useState('');
  const [listPage, setListPage] = useState(1);
  const matchedMembers = useMemo(() => {
    const query = listQuery.trim().toLocaleLowerCase('vi');
    const newestFirst = [...membersInTree].reverse();
    if (!query) return newestFirst;
    return newestFirst.filter(
      (m) =>
        m.hoTen.toLocaleLowerCase('vi').includes(query) || m.maThanhVien.toLowerCase().includes(query)
    );
  }, [membersInTree, listQuery]);
  const pageCount = Math.max(1, Math.ceil(matchedMembers.length / PAGE_SIZE));
  const currentPage = Math.min(listPage, pageCount);
  const displayedMembers = matchedMembers.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const anchorOptions = useMemo(
    () =>
      availableAnchors.map((m) => (
        <option key={m.maThanhVien} value={m.maThanhVien}>
          {m.maThanhVien} – {m.hoTen} (Đời {m.doi})
        </option>
      )),
    [availableAnchors]
  );
  const managedTrees = db.cayGiaPha.filter((c) => c.thuocQuanLy);
  const memberMap = useMemo(() => new Map(membersInTree.map((m) => [m.maThanhVien, m])), [membersInTree]);

  return (
    <div>
      <PageHeader
        badge="Hồ sơ nhân đinh"
        title="Tiếp Nhận Thành Viên Mới"
        subtitle="Ghi nhận hồ sơ thành viên mới sinh hoặc kết hôn vào cây gia phả; đồng bộ trực tiếp với REST API, tự động kiểm tra quy luật QĐ1 và tính cấp Đời."
        actions={
          <>
            {canAccess('dashboard') && (
              <SecondaryButton
                icon={<GitBranch className="h-4 w-4" />}
                onClick={() => navigate('dashboard')}
              >
                Xem Phả Đồ
              </SecondaryButton>
            )}
            {canAccess('tra-cuu') && (
              <SecondaryButton
                icon={<Search className="h-4 w-4" />}
                onClick={() => navigate('tra-cuu')}
              >
                Tra Cứu Thành Viên
              </SecondaryButton>
            )}
          </>
        }
      />

      {apiConnected === false && (
        <FeedbackBanner
          type="info"
          message="Mất kết nối máy chủ. Danh sách đang hiển thị có thể đã cũ và chưa lưu được thay đổi mới."
        />
      )}

      {feedback && (
        <div className="space-y-1.5">
          <FeedbackBanner
            type={feedback.type}
            message={
              feedback.details && feedback.details.length > 0
                ? `${feedback.message} (${feedback.details.join(' • ')})`
                : feedback.message
            }
            onClose={() => setFeedback(null)}
          />
        </div>
      )}

      <HeritageCard
        title={editingMemberId ? `Cập Nhật Hồ Sơ ${editingMemberId}` : 'Hồ Sơ Tiếp Nhận Thành Viên'}
        subtitle="Cấp Đời được tự động xác định theo quy tắc QĐ1: Thủy tổ = Đời 1, tăng thêm 1 đời khi là Con, giữ nguyên đời khi là Vợ/Chồng."
        badge={
          editingMemberId
            ? `Đang sửa: ${editingMemberId}${computedDoi !== null ? ` (Đời ${computedDoi})` : ''}`
            : anchorDisabled
              ? 'Khởi tạo Thủy tổ Đời 1'
              : computedDoi !== null
                ? `Đời dự kiến: Đời ${computedDoi}`
                : 'Chưa chọn TV cũ'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="heritage-label">
                Cây gia phả <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={selectedTreeId}
                disabled={Boolean(editingMemberId)}
                onChange={(e) => {
                  setSelectedTreeId(e.target.value);
                  setEditingMemberId(null);
                  setPendingPrefillMemberId(null);
                  setMaThanhVienCu('');
                  setMaChaMeConLai('');
                  setStaleAnchorId(null);
                  setFieldErrors({});
                  setFeedback(null);
                }}
                className="heritage-input"
              >
                {managedTrees.map((c) => (
                  <option key={c.maCayGiaPha} value={c.maCayGiaPha}>
                    {c.tenCayGiaPha}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">
                Thành viên cũ {!anchorDisabled && <span className="text-[#E05259]">*</span>}
              </label>
              <select
                value={selectedOldMember ? maThanhVienCu : ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setPendingPrefillMemberId(null);
                  setStaleAnchorId(null);
                  setMaThanhVienCu(nextId);
                  setFieldErrors((prev) => {
                    if (!prev.maThanhVienCu) return prev;
                    const next = { ...prev };
                    delete next.maThanhVienCu;
                    return next;
                  });
                }}
                disabled={anchorDisabled}
                className="heritage-input"
              >
                {anchorDisabled ? (
                  <option value="">(Thủy tổ Đời 1 – Không cần TV cũ)</option>
                ) : (
                  <>
                    <option value="">— Chọn thành viên cũ —</option>
                    {anchorOptions}
                  </>
                )}
              </select>
              {fieldErrors.maThanhVienCu && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.maThanhVienCu}</p>
              )}
            </div>

            <div>
              <label className="heritage-label">
                Loại quan hệ {!anchorDisabled && <span className="text-[#E05259]">*</span>}
              </label>
              <select
                value={maLoaiQuanHe}
                onChange={(e) => setMaLoaiQuanHe(e.target.value)}
                disabled={anchorDisabled}
                className="heritage-input"
              >
                {db.loaiQuanHe.map((r) => (
                  <option key={r.maLoaiQuanHe} value={r.maLoaiQuanHe}>
                    {r.tenLoaiQuanHe}
                  </option>
                ))}
              </select>
              {fieldErrors.maLoaiQuanHe && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.maLoaiQuanHe}</p>
              )}
            </div>

            <div>
              <label className="heritage-label">
                Cha/Mẹ còn lại {isChildRelation && '(tự suy luận nếu có vợ/chồng)'}
              </label>
              <select
                value={maChaMeConLai}
                onChange={(e) => setMaChaMeConLai(e.target.value)}
                disabled={!isChildRelation || anchorDisabled}
                className="heritage-input"
              >
                <option value="">— Không chỉ định / Chưa ghi nhận —</option>
                {recordedSpousesOfOld.map((sp) => (
                  <option key={sp.maThanhVien} value={sp.maThanhVien}>
                    {sp.hoTen} ({sp.gioiTinh === 'Nữ' ? 'Mẹ' : 'Cha'})
                  </option>
                ))}
              </select>
              {fieldErrors.maChaMeConLai && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.maChaMeConLai}</p>
              )}
              {inferredParentsPreview && (
                <p className="mt-1 text-[11px] text-[#B5A894]">
                  Cha: {inferredParentsPreview.cha} · Mẹ: {inferredParentsPreview.me}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className="heritage-label">
                Họ và tên thành viên {editingMemberId ? '' : 'mới '}
                <span className="text-[#E05259]">*</span>
              </label>
              <input
                type="text"
                required
                value={hoTen}
                onChange={(e) => setHoTen(e.target.value)}
                placeholder="Ví dụ: Nguyễn Minh Phúc"
                className="heritage-input"
              />
              {fieldErrors.hoTen && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.hoTen}</p>
              )}
            </div>

            <div>
              <label className="heritage-label">
                Giới tính <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={gioiTinh}
                onChange={(e) => setGioiTinh(e.target.value as 'Nam' | 'Nữ')}
                className="heritage-input"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
              {fieldErrors.gioiTinh && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.gioiTinh}</p>
              )}
            </div>

            <div>
              <label className="heritage-label">Đời (Tự động tính QĐ1)</label>
              <input
                type="text"
                readOnly
                value={computedDoi !== null ? `Đời ${computedDoi}` : '— (Chọn TV cũ)'}
                className="heritage-input font-bold text-[#EBD197]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="heritage-label">
                Ngày giờ sinh <span className="text-[#E05259]">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={ngayGioSinh}
                onChange={(e) => {
                  setNgayGioSinh(e.target.value);
                  if (!editingMemberId && isChildRelation && e.target.value) {
                    setNgayPhatSinh(e.target.value.slice(0, 10));
                  }
                }}
                className="heritage-input"
              />
              {fieldErrors.ngayGioSinh && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.ngayGioSinh}</p>
              )}
            </div>

            <div>
              <label className="heritage-label">
                Ngày phát sinh quan hệ <span className="text-[#E05259]">*</span>
              </label>
              <input
                type="date"
                required
                value={ngayPhatSinh}
                onChange={(e) => setNgayPhatSinh(e.target.value)}
                className="heritage-input"
              />
              {fieldErrors.ngayPhatSinh && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.ngayPhatSinh}</p>
              )}
            </div>

            <div>
              <label className="heritage-label">
                Quê quán <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={maQueQuan}
                onChange={(e) => setMaQueQuan(e.target.value)}
                className="heritage-input"
              >
                {db.queQuan.map((q) => (
                  <option key={q.maQueQuan} value={q.maQueQuan}>
                    {q.tenQueQuan}
                  </option>
                ))}
              </select>
              {fieldErrors.maQueQuan && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.maQueQuan}</p>
              )}
            </div>

            <div>
              <label className="heritage-label">
                Nghề nghiệp <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={maNgheNghiep}
                onChange={(e) => setMaNgheNghiep(e.target.value)}
                className="heritage-input"
              >
                {db.ngheNghiep.map((n) => (
                  <option key={n.maNgheNghiep} value={n.maNgheNghiep}>
                    {n.tenNgheNghiep}
                  </option>
                ))}
              </select>
              {fieldErrors.maNgheNghiep && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.maNgheNghiep}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <label className="heritage-label">Địa chỉ thường trú</label>
              <input
                type="text"
                value={diaChi}
                onChange={(e) => setDiaChi(e.target.value)}
                placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố..."
                className="heritage-input"
              />
              {fieldErrors.diaChi && (
                <p className="mt-1 text-xs text-[#E05259]">{fieldErrors.diaChi}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5 lg:col-span-5 lg:justify-end">
              {editingMemberId ? (
                <SecondaryButton
                  type="button"
                  onClick={handleReset}
                  icon={<X className="h-4 w-4" />}
                  disabled={isSubmitting}
                >
                  Hủy sửa
                </SecondaryButton>
              ) : (
                <SecondaryButton
                  type="button"
                  onClick={handleReset}
                  icon={<RotateCcw className="h-4 w-4" />}
                  disabled={isSubmitting}
                >
                  Nhập lại
                </SecondaryButton>
              )}
              <PrimaryButton
                type="submit"
                disabled={isSubmitting}
                icon={<Save className="h-4 w-4" />}
              >
                {isSubmitting
                  ? 'Đang lưu...'
                  : editingMemberId
                    ? 'Cập nhật hồ sơ'
                    : 'Lưu hồ sơ thành viên'}
              </PrimaryButton>
            </div>
          </div>
        </form>
      </HeritageCard>

      <HeritageCard
        className="mt-6"
        title="Danh Sách Thành Viên"
        subtitle={
          isSyncing
            ? 'Đang đồng bộ danh sách thành viên từ API...'
            : `Hiển thị ${displayedMembers.length} trên ${matchedMembers.length} hồ sơ của cây gia phả đang chọn`
        }
        headerRight={
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4B16A]">
            <UserPlus className="h-3.5 w-3.5 text-[#E5C682]" /> Tổng: {membersInTree.length} thành viên
          </span>
        }
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <input
            type="search"
            aria-label="Lọc danh sách thành viên"
            placeholder="Lọc theo họ tên hoặc mã"
            value={listQuery}
            onChange={(e) => {
              setListQuery(e.target.value);
              setListPage(1);
            }}
            className="heritage-input max-w-xs"
          />
          {pageCount > 1 && (
            <div className="flex items-center gap-2 text-xs text-[#C8BCA8]">
              <SecondaryButton
                type="button"
                disabled={currentPage === 1}
                onClick={() => setListPage(currentPage - 1)}
                className="px-3 py-1 text-xs"
              >
                Trước
              </SecondaryButton>
              <span>
                Trang {currentPage}/{pageCount}
              </span>
              <SecondaryButton
                type="button"
                disabled={currentPage === pageCount}
                onClick={() => setListPage(currentPage + 1)}
                className="px-3 py-1 text-xs"
              >
                Sau
              </SecondaryButton>
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3">Mã TV</th>
                <th className="px-4 py-3">Họ và tên</th>
                <th className="px-4 py-3">Giới tính</th>
                <th className="px-4 py-3">Ngày sinh</th>
                <th className="px-4 py-3 text-center">Đời</th>
                <th className="px-4 py-3">Liên kết với TV cũ</th>
                <th className="px-4 py-3">Cha / Mẹ</th>
                <th className="px-4 py-3">Quê quán</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {displayedMembers.map((m) => {
                const oldM = m.maThanhVienCu ? memberMap.get(m.maThanhVienCu) : null;
                const chaM = m.maCha ? memberMap.get(m.maCha) : null;
                const meM = m.maMe ? memberMap.get(m.maMe) : null;
                const rel = db.loaiQuanHe.find((r) => r.maLoaiQuanHe === m.maLoaiQuanHe);
                const qq = db.queQuan.find((q) => q.maQueQuan === m.maQueQuan);
                const parentLabel =
                  chaM || meM
                    ? `${chaM?.hoTen ?? '—'} / ${meM?.hoTen ?? '—'}`
                    : '—';
                return (
                  <tr key={m.maThanhVien}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#E5C682]">
                      {m.maThanhVien}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#FAF4E6]">{m.hoTen}</td>
                    <td className="px-4 py-3 text-[#C8BCA8]">{m.gioiTinh}</td>
                    <td className="px-4 py-3 text-[#C8BCA8]">{formatDateVN(m.ngayGioSinh)}</td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge variant="gold">Đời {m.doi}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#B5A894]">
                      {oldM ? `${rel?.tenLoaiQuanHe ?? ''} của ${oldM.hoTen}` : 'Thủy tổ Đời 1'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#B5A894]">{parentLabel}</td>
                    <td className="px-4 py-3 text-[#C8BCA8]">{qq?.tenQueQuan ?? '—'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge variant={m.trangThai === 'Còn sống' ? 'living' : 'deceased'}>
                        {m.trangThai}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <IconButton
                          type="button"
                          title={`Chỉnh sửa ${m.hoTen}`}
                          aria-label={`Chỉnh sửa ${m.hoTen}`}
                          disabled={deletingMemberId === m.maThanhVien}
                          onClick={() => handleStartEdit(m)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </IconButton>
                        <InlineDeleteConfirm
                          title={`Xóa ${m.hoTen}`}
                          onConfirm={() => {
                            void handleDeleteMember(m);
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </HeritageCard>
    </div>
  );
};
