import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GitBranch, Search } from 'lucide-react';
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
import { foldText, formatDateVN, isValidDateInput, todayIso } from '../utils/format';
import { checkDate, collectErrors, requireText, type FieldErrors } from '../utils/validate';
import { guardUnsaved } from '../utils/unsaved';
import { focusFirstField, revealForm } from '../utils/revealForm';
import { useUnsaved } from '../hooks/useUnsaved';
import { emitApiToast } from '../services/apiClient';
import { DateInput } from '../components/ui/DateInput';
import { DeleteButton } from '../components/ui/Dialog';
import { Field, HeritageForm } from '../components/ui/Field';
import {
  FeedbackBanner,
  FieldGroup,
  HeritageCard,
  PageHeader,
  StatusBadge,
} from '../components/ui/Primitives';
import { EditButton, FormActions, SecondaryButton } from '../components/ui/actions';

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

  const initialPrefill = prefill?.screen === 'tiep-nhan' && !prefill.edit ? prefill : null;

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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const formCardRef = useRef<HTMLDivElement>(null);
  /** Đang sửa theo yêu cầu từ màn hình khác: xong việc thì quay lại đúng chỗ đó. */
  const returnAfterEditRef = useRef(false);
  const unsaved = useUnsaved<HTMLFormElement>([
    selectedTreeId,
    maThanhVienCu,
    maLoaiQuanHe,
    maChaMeConLai,
    ngayPhatSinh,
    hoTen,
    gioiTinh,
    ngayGioSinh,
    maQueQuan,
    maNgheNghiep,
    diaChi,
  ]);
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
          message: res.ok
            ? 'Không đọc được danh sách thành viên. Vui lòng tải lại trang.'
            : res.message,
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
    () =>
      editingMemberId
        ? (membersInTree.find((m) => m.maThanhVien === editingMemberId) ?? null)
        : null,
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
      const target = prefill.edit && membersInTree.find((m) => m.maThanhVien === prefill.memberId);
      if (target) {
        handleStartEdit(target);
        returnAfterEditRef.current = true;
      } else if (prefill.memberId) {
        setPendingPrefillMemberId(prefill.memberId);
        setMaThanhVienCu(prefill.memberId);
        setStaleAnchorId(null);
        // Phần quan hệ đã điền sẵn nên gõ được ngay họ tên người mới
        requestAnimationFrame(() => revealForm(formCardRef.current, 'input[name="hoTen"]'));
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
        maThanhVienCu: `Thành viên đã chọn không còn trong cây này. Vui lòng chọn lại.`,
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

  // Thêm vợ hoặc chồng: chọn sẵn giới tính khác với thành viên cũ, người dùng vẫn đổi được
  const spouseGender =
    !anchorDisabled && !isChildRelation && selectedOldMember
      ? selectedOldMember.gioiTinh === 'Nam'
        ? 'Nữ'
        : 'Nam'
      : null;
  useEffect(() => {
    if (spouseGender && !editingMemberId) setGioiTinh(spouseGender);
  }, [spouseGender, maThanhVienCu, editingMemberId]);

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
      ? (membersInTree.find((m) => m.maThanhVien === maChaMeConLai) ?? null)
      : null;
    if (selectedOldMember.gioiTinh === 'Nam') {
      return { cha: selectedOldMember.hoTen, me: other?.hoTen ?? 'Chưa ghi nhận' };
    }
    return { cha: other?.hoTen ?? 'Chưa ghi nhận', me: selectedOldMember.hoTen };
  }, [isChildRelation, selectedOldMember, maChaMeConLai, membersInTree]);

  const handleReset = () => {
    returnAfterEditRef.current = false;
    setEditingMemberId(null);
    setPendingPrefillMemberId(null);
    setStaleAnchorId(null);
    setHoTen('');
    setGioiTinh(spouseGender ?? 'Nam');
    setNgayPhatSinh(todayIso());
    setNgayGioSinh(`${todayIso()}T08:00`);
    setDiaChi('');
    setMaQueQuan(db.queQuan[0]?.maQueQuan ?? '');
    setMaNgheNghiep(db.ngheNghiep[0]?.maNgheNghiep ?? '');
    setFieldErrors({});
    setFeedback(null);
    unsaved.settle();
  };

  const handleCancel = () => {
    const goBack = returnAfterEditRef.current;
    handleReset();
    if (goBack) window.history.back();
  };

  const handleStartEdit = (member: ThanhVien) => {
    returnAfterEditRef.current = false;
    skipAutoOtherParentRef.current = true;
    setEditingMemberId(member.maThanhVien);
    setPendingPrefillMemberId(null);
    setStaleAnchorId(null);
    setSelectedTreeId(member.maCayGiaPha);
    setMaThanhVienCu(member.maThanhVienCu ?? '');
    setMaLoaiQuanHe(member.maLoaiQuanHe ?? db.loaiQuanHe[0]?.maLoaiQuanHe ?? 'LQH01');

    const anchor = member.maThanhVienCu
      ? membersInTree.find((m) => m.maThanhVien === member.maThanhVienCu)
      : null;
    const otherParentId =
      anchor?.gioiTinh === 'Nam'
        ? (member.maMe ?? '')
        : anchor?.gioiTinh === 'Nữ'
          ? (member.maCha ?? '')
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
    setFeedback(null);
    unsaved.settle();
    // Đợi form chuyển sang hồ sơ vừa chọn rồi mới đặt con trỏ
    requestAnimationFrame(() => revealForm(formCardRef.current, 'input[name="hoTen"]'));
  };

  const handleDeleteMember = async (member: ThanhVien) => {
    setDeletingMemberId(member.maThanhVien);
    setFieldErrors({});
    setFeedback(null);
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
    if (editingMemberId === member.maThanhVien) handleReset();
    setFeedback({
      type: 'success',
      message: res.message,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const problems = collectErrors({
      maThanhVienCu:
        !anchorDisabled && !selectedOldMember
          ? staleAnchorId
            ? 'Thành viên đã chọn không còn trong cây này. Vui lòng chọn lại.'
            : 'Vui lòng chọn thành viên cũ.'
          : undefined,
      hoTen: requireText(hoTen, 'họ và tên'),
      ngayGioSinh: checkDate(ngayGioSinh, 'ngày giờ sinh', true),
      ngayPhatSinh: checkDate(ngayPhatSinh, 'ngày phát sinh quan hệ'),
    });
    setFieldErrors(problems);
    setFeedback(null);
    if (Object.keys(problems).length > 0) return;

    setIsSubmitting(true);

    const basePayload = {
      maThanhVienCu: anchorDisabled ? null : maThanhVienCu || null,
      maLoaiQuanHe: anchorDisabled ? null : maLoaiQuanHe || null,
      maChaMeConLai: isChildRelation ? maChaMeConLai || null : undefined,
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
        details: res.fieldErrors ? undefined : res.details,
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

    unsaved.settle();
    if (returnAfterEditRef.current) {
      emitApiToast({ type: 'success', message: res.message });
      window.history.back();
      return;
    }
    setFeedback({ type: 'success', message: res.message });
    setEditingMemberId(null);
    setListQuery('');
    setListPage(1);
    setHoTen('');
    setDiaChi('');
    focusFirstField(formCardRef.current);
  };

  // Cây lớn có hàng nghìn hồ sơ: chỉ dựng một trang bảng, và chỉ dựng lại danh sách chọn khi dữ liệu đổi
  const [listQuery, setListQuery] = useState('');
  const [listPage, setListPage] = useState(1);
  const matchedMembers = useMemo(() => {
    const query = foldText(listQuery);
    const newestFirst = [...membersInTree].reverse();
    if (!query) return newestFirst;
    return newestFirst.filter(
      (m) => foldText(m.hoTen).includes(query) || m.maThanhVien.toLowerCase().includes(query)
    );
  }, [membersInTree, listQuery]);
  const pageCount = Math.max(1, Math.ceil(matchedMembers.length / PAGE_SIZE));
  const currentPage = Math.min(listPage, pageCount);
  const displayedMembers = matchedMembers.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );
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
  const memberMap = useMemo(
    () => new Map(membersInTree.map((m) => [m.maThanhVien, m])),
    [membersInTree]
  );

  return (
    <div>
      <PageHeader
        badge="Hồ sơ nhân đinh"
        title={editingMember ? 'Sửa hồ sơ thành viên' : 'Tiếp nhận thành viên mới'}
        subtitle="Ghi nhận thành viên mới sinh hoặc mới kết hôn vào cây gia phả; đời được tính tự động."
        actions={
          <>
            {canAccess('dashboard') && (
              <SecondaryButton
                icon={<GitBranch className="h-4 w-4" />}
                onClick={() => navigate('dashboard')}
              >
                Xem phả đồ
              </SecondaryButton>
            )}
            {canAccess('tra-cuu') && (
              <SecondaryButton
                icon={<Search className="h-4 w-4" />}
                onClick={() => navigate('tra-cuu')}
              >
                Tra cứu thành viên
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
        <FeedbackBanner
          type={feedback.type}
          message={
            feedback.details && feedback.details.length > 0
              ? `${feedback.message} (${feedback.details.join('; ')})`
              : feedback.message
          }
          onClose={() => setFeedback(null)}
        />
      )}

      <div ref={formCardRef} className="scroll-mt-20">
        <HeritageCard
          title={editingMember ? `Sửa hồ sơ ${editingMember.hoTen}` : 'Hồ sơ tiếp nhận thành viên'}
          subtitle="Thủy tổ là đời 1; con thêm một đời so với cha mẹ; vợ hoặc chồng cùng đời với nhau."
          badge={
            editingMemberId
              ? `Đang sửa: ${editingMemberId}${computedDoi !== null ? ` (Đời ${computedDoi})` : ''}`
              : anchorDisabled
                ? 'Khởi tạo Thủy tổ Đời 1'
                : computedDoi !== null
                  ? `Đời dự kiến: Đời ${computedDoi}`
                  : 'Chưa chọn thành viên cũ'
          }
        >
          <HeritageForm
            errors={fieldErrors}
            unsaved={unsaved}
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <FieldGroup
              title="Quan hệ với thành viên cũ"
              className="grid grid-cols-1 items-start gap-x-4 gap-y-3 md:grid-cols-2 lg:grid-cols-3"
            >
              <Field label="Cây gia phả" required>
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
              </Field>

              <Field
                label="Thành viên cũ"
                required={!anchorDisabled}
                error={fieldErrors.maThanhVienCu}
              >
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
                    <option value="">Thủy tổ, không cần chọn</option>
                  ) : (
                    <>
                      <option value="">— Chọn thành viên cũ —</option>
                      {anchorOptions}
                    </>
                  )}
                </select>
              </Field>

              <Field
                label="Loại quan hệ"
                required={!anchorDisabled}
                error={fieldErrors.maLoaiQuanHe}
              >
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
              </Field>

              <Field
                label="Cha/Mẹ còn lại"
                error={fieldErrors.maChaMeConLai}
                hint={
                  inferredParentsPreview &&
                  `Cha: ${inferredParentsPreview.cha}, mẹ: ${inferredParentsPreview.me}`
                }
              >
                <select
                  value={maChaMeConLai}
                  onChange={(e) => setMaChaMeConLai(e.target.value)}
                  disabled={!isChildRelation || anchorDisabled}
                  className="heritage-input"
                >
                  <option value="">— Chưa ghi nhận —</option>
                  {recordedSpousesOfOld.map((sp) => (
                    <option key={sp.maThanhVien} value={sp.maThanhVien}>
                      {sp.hoTen} ({sp.gioiTinh === 'Nữ' ? 'Mẹ' : 'Cha'})
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Ngày phát sinh quan hệ" required error={fieldErrors.ngayPhatSinh}>
                <DateInput value={ngayPhatSinh} onChange={setNgayPhatSinh} />
              </Field>

              <Field label="Đời (tự tính)">
                <input
                  type="text"
                  readOnly
                  value={computedDoi !== null ? `Đời ${computedDoi}` : 'Chọn thành viên cũ trước'}
                  className="heritage-input font-bold text-strong"
                />
              </Field>
            </FieldGroup>

            <FieldGroup
              title="Thông tin cá nhân"
              className="grid grid-cols-1 items-start gap-x-4 gap-y-3 md:grid-cols-2 lg:grid-cols-4"
            >
              <Field className="lg:col-span-2" label="Họ và tên" required error={fieldErrors.hoTen}>
                <input
                  type="text"
                  name="hoTen"
                  maxLength={100}
                  value={hoTen}
                  onChange={(e) => setHoTen(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh Phúc"
                  className="heritage-input"
                />
              </Field>

              <Field
                label="Giới tính"
                required
                error={fieldErrors.gioiTinh}
                hint={
                  spouseGender &&
                  gioiTinh !== spouseGender &&
                  `Đang cùng giới tính với ${selectedOldMember?.hoTen}, hãy kiểm tra lại.`
                }
              >
                <select
                  value={gioiTinh}
                  onChange={(e) => setGioiTinh(e.target.value as 'Nam' | 'Nữ')}
                  className="heritage-input"
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </Field>

              <Field label="Ngày giờ sinh" required error={fieldErrors.ngayGioSinh}>
                <DateInput
                  withTime
                  value={ngayGioSinh}
                  onChange={(value) => {
                    setNgayGioSinh(value);
                    if (!editingMemberId && isChildRelation && isValidDateInput(value, true)) {
                      setNgayPhatSinh(value.slice(0, 10));
                    }
                  }}
                />
              </Field>

              <Field label="Quê quán" required error={fieldErrors.maQueQuan}>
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
              </Field>

              <Field label="Nghề nghiệp" required error={fieldErrors.maNgheNghiep}>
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
              </Field>

              <Field
                className="lg:col-span-2"
                label="Địa chỉ thường trú"
                error={fieldErrors.diaChi}
              >
                <input
                  type="text"
                  maxLength={250}
                  value={diaChi}
                  onChange={(e) => setDiaChi(e.target.value)}
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố..."
                  className="heritage-input"
                />
              </Field>
            </FieldGroup>

            <FormActions onCancel={handleCancel} saving={isSubmitting} />
          </HeritageForm>
        </HeritageCard>
      </div>

      <HeritageCard
        className="mt-6"
        title="Danh sách thành viên"
        subtitle={
          isSyncing
            ? 'Đang tải danh sách thành viên...'
            : `Hiển thị ${displayedMembers.length} trên ${matchedMembers.length} hồ sơ của cây gia phả đang chọn`
        }
        badge={`${membersInTree.length} thành viên`}
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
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
            <div className="flex items-center gap-2 text-sm text-normal">
              <SecondaryButton
                disabled={currentPage === 1}
                onClick={() => setListPage(currentPage - 1)}
                compact
              >
                Trước
              </SecondaryButton>
              <span>
                Trang {currentPage}/{pageCount}
              </span>
              <SecondaryButton
                disabled={currentPage === pageCount}
                onClick={() => setListPage(currentPage + 1)}
                compact
              >
                Sau
              </SecondaryButton>
            </div>
          )}
        </div>
        <div className="table-scroll">
          <table className="archival-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Họ và tên</th>
                <th>Giới tính</th>
                <th>Ngày sinh</th>
                <th className="text-center">Đời</th>
                <th>Quan hệ với thành viên cũ</th>
                <th>Cha / Mẹ</th>
                <th>Quê quán</th>
                <th>Trạng thái</th>
                <th className="text-right">Thao tác</th>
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
                  chaM || meM ? `${chaM?.hoTen ?? '—'} / ${meM?.hoTen ?? '—'}` : '—';
                return (
                  <tr key={m.maThanhVien}>
                    <td className="font-semibold text-muted">{m.maThanhVien}</td>
                    <td className="cell-text font-semibold text-strong">{m.hoTen}</td>
                    <td className="text-normal">{m.gioiTinh}</td>
                    <td className="text-normal">{formatDateVN(m.ngayGioSinh)}</td>
                    <td className="text-center">
                      <StatusBadge variant="neutral">Đời {m.doi}</StatusBadge>
                    </td>
                    <td className="cell-text text-normal">
                      {oldM ? `${rel?.tenLoaiQuanHe ?? ''} của ${oldM.hoTen}` : 'Thủy tổ Đời 1'}
                    </td>
                    <td className="cell-text text-normal">{parentLabel}</td>
                    <td className="text-normal">{qq?.tenQueQuan ?? '—'}</td>
                    <td>
                      <StatusBadge variant={m.trangThai === 'Còn sống' ? 'success' : 'neutral'}>
                        {m.trangThai}
                      </StatusBadge>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <EditButton
                          iconOnly
                          what={`hồ sơ ${m.hoTen}`}
                          disabled={deletingMemberId === m.maThanhVien}
                          onClick={() => guardUnsaved(() => handleStartEdit(m))}
                        />
                        <DeleteButton
                          iconOnly
                          what={`thành viên ${m.maThanhVien}, ${m.hoTen}`}
                          consequence="Hồ sơ bị xóa hẳn, không lấy lại được. Người đã có con, vợ chồng, thành tích, sự kiện hoặc phiếu quỹ thì phải xóa các mục đó trước."
                          disabled={deletingMemberId === m.maThanhVien}
                          onConfirm={() => void handleDeleteMember(m)}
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
