import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  GitBranch,
  LogOut,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { CayGiaPha, LoaiCayType, LoiMoi } from '../types/models';
import { downloadJson, formatDateVN, todayIso } from '../utils/format';
import { collectErrors, requireText, type FieldErrors } from '../utils/validate';
import { useUnsaved } from '../hooks/useUnsaved';
import { createTreeApi, deleteTreeApi, exportTreeApi, updateTreeApi } from '../services/treeApi';
import {
  acceptInvitationApi,
  dropInvitationApi,
  searchPublicTreesApi,
  type PublicTree,
} from '../services/shareApi';
import { ShareTreeDialog } from '../components/ShareTreeDialog';
import { ConfirmDialog, FeedbackDialog, ModalDialog } from '../components/ui/Dialog';
import { MoreMenu } from '../components/ui/MoreMenu';
import { Field, HeritageForm } from '../components/ui/Field';
import { FeedbackBanner, HeritageCard, PageHeader, StatusBadge } from '../components/ui/Primitives';
import {
  AddButton,
  DangerButton,
  FormActions,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui/actions';

const TreeSection: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <section className="mb-6">
    <h2 className="mb-3 text-lg font-bold text-strong">{title}</h2>
    {children}
  </section>
);

const LeaveButton: React.FC<{ tree: CayGiaPha; onConfirm: () => void }> = ({ tree, onConfirm }) => {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <SecondaryButton
        compact
        icon={<LogOut className="h-4 w-4" />}
        onClick={() => setAsking(true)}
      >
        Rời cây
      </SecondaryButton>
      <ConfirmDialog
        open={asking}
        title="Rời cây này?"
        message={`Bạn sẽ không còn xem được "${tree.tenCayGiaPha}". Muốn vào lại phải được chủ cây mời.`}
        confirm={
          <DangerButton
            icon={<LogOut className="h-4 w-4" />}
            onClick={() => {
              setAsking(false);
              onConfirm();
            }}
          >
            Rời cây
          </DangerButton>
        }
        onClose={() => setAsking(false)}
      />
    </>
  );
};

/** Cây công khai của người khác không tự hiện ra, phải tìm theo tên hoặc mở bằng liên kết. */
const PublicTreeSearch: React.FC = () => {
  const { openPublicTree, navigate } = useGenealogy();
  const [keyword, setKeyword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<PublicTree[] | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await searchPublicTreesApi(keyword.trim());
    if (res.ok) setResults(res.data ?? []);
    else setError(res.message);
    setBusy(false);
  };

  const handleOpen = async (tree: PublicTree) => {
    setBusy(true);
    setError(null);
    const opened = await openPublicTree(tree.maCayGiaPha);
    setBusy(false);
    if (opened) navigate('dashboard');
    else setError(`Chưa mở được "${tree.tenCayGiaPha}". Có thể chủ cây vừa đổi sang riêng tư.`);
  };

  return (
    <HeritageCard title="Tìm cây công khai" className="mb-6">
      {error && <FeedbackBanner type="error" message={error} onClose={() => setError(null)} />}
      <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Tên cây gia phả cần tìm"
          maxLength={100}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tên cây gia phả"
          className="heritage-input min-w-0 !w-auto flex-1 basis-60"
        />
        <PrimaryButton type="submit" disabled={busy} icon={<Search className="h-4 w-4" />}>
          Tìm
        </PrimaryButton>
      </form>
      {results && (
        <ul role="status" className="mt-3 divide-y divide-line">
          {results.length === 0 && (
            <li className="pt-2 text-sm text-muted">Không có cây công khai nào tên như vậy.</li>
          )}
          {results.map((tree) => (
            <li
              key={tree.maCayGiaPha}
              className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0"
            >
              <div className="min-w-0">
                <div className="font-semibold text-strong [overflow-wrap:anywhere]">
                  {tree.tenCayGiaPha}
                </div>
                <div className="text-sm text-muted">
                  Chủ cây: {tree.tenChuCay}, {tree.soThanhVien} thành viên
                </div>
              </div>
              <SecondaryButton
                compact
                disabled={busy}
                icon={<GitBranch className="h-4 w-4" />}
                onClick={() => void handleOpen(tree)}
              >
                Mở phả đồ
              </SecondaryButton>
            </li>
          ))}
        </ul>
      )}
    </HeritageCard>
  );
};

export const MultiTreePage: React.FC = () => {
  const { db, loiMoi, activeTreeId, setActiveTreeId, navigate, canWrite, refreshDatabase } =
    useGenealogy();

  const [sharingId, setSharingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CayGiaPha | null>(null);
  const [answering, setAnswering] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [tenCay, setTenCay] = useState('');
  const [loaiCay, setLoaiCay] = useState<LoaiCayType>('Họ Nội');
  const [loiBat, setLoiBat] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const unsaved = useUnsaved<HTMLFormElement>([tenCay, loaiCay, loiBat]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const openCreateModal = () => {
    setEditId(undefined);
    setTenCay('');
    setLoaiCay('Họ Nội');
    setLoiBat('');
    setModalError(null);
    setErrors({});
    setFeedback(null);
    unsaved.settle();
    setModalOpen(true);
  };

  const openEditModal = (tree: CayGiaPha) => {
    setEditId(tree.maCayGiaPha);
    setTenCay(tree.tenCayGiaPha);
    setLoaiCay(tree.loaiCay);
    setLoiBat(tree.moTaLoiBat);
    setModalError(null);
    setErrors({});
    setFeedback(null);
    unsaved.settle();
    setModalOpen(true);
  };

  const handleDelete = async (tree: CayGiaPha) => {
    setFeedback(null);
    const res = await deleteTreeApi(tree.maCayGiaPha);
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) await refreshDatabase();
  };

  const handleExport = async (tree: CayGiaPha) => {
    setFeedback(null);
    const res = await exportTreeApi(tree.maCayGiaPha);
    if (!res.ok || !res.data) {
      setFeedback({ type: 'error', message: res.message });
      return;
    }
    downloadJson(`SaoLuu_${tree.maCayGiaPha}_${todayIso()}.json`, res.data);
    setFeedback({ type: 'success', message: `Đã xuất tệp sao lưu của "${tree.tenCayGiaPha}".` });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const problems = collectErrors({ tenCayGiaPha: requireText(tenCay, 'tên cây gia phả') });
    setErrors(problems);
    setModalError(null);
    if (Object.keys(problems).length > 0) return;
    setSubmitting(true);
    try {
      const payload = {
        tenCayGiaPha: tenCay,
        loaiCay,
        moTaLoiBat: loiBat,
      };
      const res = editId ? await updateTreeApi(editId, payload) : await createTreeApi(payload);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setModalError(res.message);
        return;
      }
      setModalOpen(false);
      const created = editId ? null : res.data;
      setFeedback({
        type: 'success',
        message: created ? `${res.message} Bạn đang làm việc trên cây này.` : res.message,
      });
      await refreshDatabase();
      // Cây vừa tạo thành cây đang làm việc (YC10, bước 5)
      if (created) setActiveTreeId(created.maCayGiaPha);
    } finally {
      setSubmitting(false);
    }
  };

  const answerInvitation = async (invitation: LoiMoi, accept: boolean) => {
    if (answering) return;
    setAnswering(true);
    setFeedback(null);
    try {
      const { maCayGiaPha, tenCayGiaPha } = invitation;
      const res = accept
        ? await acceptInvitationApi(maCayGiaPha)
        : await dropInvitationApi(maCayGiaPha);
      setFeedback({
        type: res.ok ? 'success' : 'error',
        message: res.ok && !accept ? `Đã từ chối lời mời vào "${tenCayGiaPha}".` : res.message,
      });
      await refreshDatabase();
      if (res.ok && accept) setActiveTreeId(maCayGiaPha);
    } finally {
      setAnswering(false);
    }
  };

  const handleLeave = async (tree: CayGiaPha) => {
    setFeedback(null);
    const res = await dropInvitationApi(tree.maCayGiaPha);
    setFeedback({
      type: res.ok ? 'success' : 'error',
      message: res.ok ? `Bạn đã rời cây "${tree.tenCayGiaPha}".` : res.message,
    });
    if (res.ok) await refreshDatabase();
  };

  const myTrees = db.cayGiaPha.filter((tree) => tree.laChuSoHuu);
  const publicTrees = db.cayGiaPha.filter((tree) => tree.quyen === 'Công khai');
  const sharedTrees = db.cayGiaPha.filter(
    (tree) => !tree.laChuSoHuu && tree.quyen !== 'Công khai'
  );
  const sharingTree = myTrees.find((tree) => tree.maCayGiaPha === sharingId);

  const renderTree = (tree: CayGiaPha) => {
          const count = db.thanhVien.filter((m) => m.maCayGiaPha === tree.maCayGiaPha).length;
          const maxGen = db.thanhVien
            .filter((m) => m.maCayGiaPha === tree.maCayGiaPha)
            .reduce((mx, m) => Math.max(mx, m.doi), 0);
          const isActive = tree.maCayGiaPha === activeTreeId;

          return (
            <div
              key={tree.maCayGiaPha}
              data-row
              className={`app-panel relative flex flex-col justify-between rounded-panel border p-5 transition ${
                isActive
                  ? 'border-action ring-1 ring-action'
                  : 'border-line hover:border-line-strong'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-muted">{tree.maCayGiaPha}</span>
                    <StatusBadge variant="neutral">{tree.loaiCay}</StatusBadge>
                    <StatusBadge variant="neutral">
                      {tree.congKhai ? 'Công khai' : 'Riêng tư'}
                    </StatusBadge>
                    {isActive && (
                      <StatusBadge variant="success">
                        <CheckCircle2 className="h-3 w-3" /> Đang mở
                      </StatusBadge>
                    )}
                  </div>
                  {tree.laChuSoHuu && (
                    <MoreMenu
                      label={`Việc khác với cây ${tree.tenCayGiaPha}`}
                      items={[
                        { label: 'Sửa thông tin', icon: Pencil, onSelect: () => openEditModal(tree) },
                        {
                          label: 'Tải sao lưu',
                          icon: Download,
                          onSelect: () => void handleExport(tree),
                        },
                        {
                          label: 'Xóa cây',
                          icon: Trash2,
                          danger: true,
                          onSelect: () => setDeleting(tree),
                        },
                      ]}
                    />
                  )}
                </div>

                <h3 className="mt-3 text-xl font-bold text-strong [overflow-wrap:anywhere]">
                  {tree.tenCayGiaPha}
                </h3>

                {!tree.laChuSoHuu && (
                  <p className="mt-1 text-sm text-muted">
                    Chủ cây: {tree.tenChuCay}. Bạn {tree.thuocQuanLy ? 'được xem và sửa' : 'chỉ xem'}.
                  </p>
                )}

                <p className="mt-2 text-sm leading-relaxed text-normal line-clamp-3">
                  {tree.moTaLoiBat || 'Chưa cập nhật lời bạt dòng họ.'}
                </p>
              </div>

              <div>
                <div className="mt-4 flex items-center gap-4 text-sm text-muted">
                  <span className="inline-flex items-center gap-1 font-semibold text-strong">
                    <Users className="h-4 w-4 text-muted" /> {count} thành viên
                  </span>
                  <span>{maxGen} đời</span>
                  <span>Tạo: {formatDateVN(tree.ngayTao)}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-line pt-4">
                  {tree.roiDuoc && !tree.laChuSoHuu && (
                    <LeaveButton tree={tree} onConfirm={() => void handleLeave(tree)} />
                  )}
                  {tree.laChuSoHuu && (
                    <SecondaryButton
                      compact
                      icon={<UserPlus className="h-4 w-4" />}
                      onClick={() => setSharingId(tree.maCayGiaPha)}
                    >
                      Chia sẻ
                    </SecondaryButton>
                  )}
                  <PrimaryButton
                    compact
                    icon={<GitBranch className="h-4 w-4" />}
                    onClick={() => {
                      setActiveTreeId(tree.maCayGiaPha);
                      navigate('dashboard');
                    }}
                  >
                    Mở phả đồ
                  </PrimaryButton>
                </div>
              </div>
            </div>
          );
  };

  return (
    <div>
      <PageHeader
        title="Quản lý đa phả hệ"
        actions={
          canWrite('da-pha-he') ? (
            <AddButton onClick={openCreateModal}>Thêm cây gia phả</AddButton>
          ) : undefined
        }
      />

      {feedback && (
        <FeedbackDialog
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {loiMoi.length > 0 && (
        <HeritageCard title="Lời mời đang chờ" className="mb-6" bodyClassName="px-5">
          <ul className="divide-y divide-line">
            {loiMoi.map((invitation) => (
              <li
                key={invitation.maCayGiaPha}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="min-w-0">
                  <div className="font-bold text-strong [overflow-wrap:anywhere]">
                    {invitation.tenCayGiaPha}
                  </div>
                  <div className="mt-0.5 text-sm text-muted">
                    {invitation.nguoiMoi} mời bạn{' '}
                    {invitation.quyen === 'Sửa' ? 'xem và sửa' : 'xem'}
                    {invitation.tenThanhVien && `, bạn là ${invitation.tenThanhVien}`}
                  </div>
                </div>
                <div className="flex gap-2">
                  <SecondaryButton
                    disabled={answering}
                    icon={<X className="h-4 w-4" />}
                    onClick={() => void answerInvitation(invitation, false)}
                  >
                    Từ chối
                  </SecondaryButton>
                  <PrimaryButton
                    disabled={answering}
                    icon={<Check className="h-4 w-4" />}
                    onClick={() => void answerInvitation(invitation, true)}
                  >
                    Đồng ý
                  </PrimaryButton>
                </div>
              </li>
            ))}
          </ul>
        </HeritageCard>
      )}

      {canWrite('da-pha-he') && (
        <TreeSection title="Cây của tôi">
          {myTrees.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">{myTrees.map(renderTree)}</div>
          ) : (
            <p className="text-sm text-muted">Bạn chưa tạo cây nào.</p>
          )}
        </TreeSection>
      )}
      {sharedTrees.length > 0 && (
        <TreeSection title="Cây được chia sẻ">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">{sharedTrees.map(renderTree)}</div>
        </TreeSection>
      )}
      {publicTrees.length > 0 && (
        <TreeSection title="Cây công khai đang mở">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">{publicTrees.map(renderTree)}</div>
        </TreeSection>
      )}

      <PublicTreeSearch />

      {db.cayGiaPha.length > 0 && (
        <HeritageCard
          title="Danh sách cây gia phả"
          badge={`${db.cayGiaPha.length} phả hệ`}
          bodyClassName="p-0"
        >
          <div className="table-scroll">
            <table className="archival-table">
              <thead>
                <tr>
                  <th className="text-center w-14">STT</th>
                  <th>Mã cây</th>
                  <th>Tên cây gia phả</th>
                  <th>Loại cây</th>
                  <th>Chủ cây</th>
                  <th className="text-right">Số thành viên</th>
                  <th>Quyền</th>
                </tr>
              </thead>
              <tbody>
                {db.cayGiaPha.map((c, idx) => {
                  const count = db.thanhVien.filter((m) => m.maCayGiaPha === c.maCayGiaPha).length;
                  return (
                    <tr key={c.maCayGiaPha}>
                      <td className="text-center text-muted">{idx + 1}</td>
                      <td className="font-semibold text-muted">{c.maCayGiaPha}</td>
                      <td className="cell-text font-semibold text-strong">{c.tenCayGiaPha}</td>
                      <td>
                        <StatusBadge variant="neutral">{c.loaiCay}</StatusBadge>
                      </td>
                      <td className="text-normal">{c.tenChuCay}</td>
                      <td className="text-right font-bold text-strong">{count}</td>
                      <td className="text-normal">{c.quyen}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </HeritageCard>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={`Xóa cây ${deleting?.tenCayGiaPha ?? ''}?`}
        message="Cây bị xóa hẳn, không lấy lại được. Chỉ xóa được cây không còn thành viên, sự kiện và phiếu thu chi."
        confirm={
          <DangerButton
            icon={<Trash2 className="h-4 w-4" />}
            onClick={() => {
              setDeleting(null);
              if (deleting) void handleDelete(deleting);
            }}
          >
            Xóa
          </DangerButton>
        }
        onClose={() => setDeleting(null)}
      />

      {sharingTree && <ShareTreeDialog tree={sharingTree} onClose={() => setSharingId(null)} />}

      {/* Create / Edit Tree Modal Dialog */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? `Sửa cây gia phả ${editId}` : 'Thêm cây gia phả'}
        maxWidthClass="max-w-xl"
      >
        {modalError && (
          <FeedbackBanner type="error" message={modalError} onClose={() => setModalError(null)} />
        )}
        <HeritageForm
          errors={errors}
          unsaved={unsaved}
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
            <Field
              className="sm:col-span-2"
              label="Tên cây gia phả"
              required
              error={errors.tenCayGiaPha}
            >
              <input
                type="text"
                maxLength={100}
                value={tenCay}
                onChange={(e) => setTenCay(e.target.value)}
                placeholder="Ví dụ: Lê Tộc – Chi Thanh Hóa"
                className="heritage-input"
              />
            </Field>
            <Field label="Loại cây" required error={errors.loaiCay}>
              <select
                value={loaiCay}
                onChange={(e) => setLoaiCay(e.target.value as LoaiCayType)}
                className="heritage-input"
              >
                <option value="Họ Nội">Họ Nội</option>
                <option value="Họ Ngoại">Họ Ngoại</option>
                <option value="Vợ/Chồng">Vợ/Chồng</option>
                <option value="Chi nhánh">Chi nhánh</option>
              </select>
            </Field>
          </div>

          <Field label="Lời bạt / Lịch sử nguồn gốc dòng họ" error={errors.moTaLoiBat}>
            <textarea
              rows={4}
              maxLength={2000}
              value={loiBat}
              onChange={(e) => setLoiBat(e.target.value)}
              placeholder="Truyền thống, nguồn gốc, lời dạy của dòng họ"
              className="heritage-input"
            />
          </Field>

          <FormActions onCancel={() => setModalOpen(false)} saving={submitting} />
        </HeritageForm>
      </ModalDialog>
    </div>
  );
};
