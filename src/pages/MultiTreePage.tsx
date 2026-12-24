import React, { useState } from 'react';
import { CheckCircle2, Download, GitBranch, Users } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { CayGiaPha, LoaiCayType } from '../types/models';
import { downloadJson, formatDateVN, todayIso } from '../utils/format';
import { collectErrors, requireText, type FieldErrors } from '../utils/validate';
import { useUnsaved } from '../hooks/useUnsaved';
import { createTreeApi, deleteTreeApi, exportTreeApi, updateTreeApi } from '../services/treeApi';
import { AncestralHallIcon } from '../components/ui/ArchivalIcons';
import { DeleteButton, ModalDialog } from '../components/ui/Dialog';
import { Field, HeritageForm } from '../components/ui/Field';
import { BrassCorner } from '../components/ui/HeritageArt';
import { FeedbackBanner, HeritageCard, PageHeader, StatusBadge } from '../components/ui/Primitives';
import {
  AddButton,
  EditButton,
  FormActions,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui/actions';

export const MultiTreePage: React.FC = () => {
  const { db, activeTreeId, setActiveTreeId, navigate, canWrite, refreshDatabase, theme } =
    useGenealogy();
  const isLight = theme === 'light';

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
      setFeedback({ type: 'success', message: res.message });
      await refreshDatabase();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        badge="Tàng thư phả hệ"
        title="Quản lý đa phả hệ"
        subtitle="Thêm, sửa thông tin và chuyển đổi giữa các cây gia phả độc lập. Chỉ xóa được cây chưa có dữ liệu."
        actions={
          canWrite('da-pha-he') ? (
            <AddButton onClick={openCreateModal}>Thêm cây gia phả</AddButton>
          ) : undefined
        }
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Ancestral Hall Banner */}
      <div className="lacquer-panel relative mb-6 flex flex-col items-center justify-between gap-4 overflow-hidden rounded-[3px] border border-line px-6 py-4 sm:flex-row">
        <BrassCorner position="tl" />
        <div className="max-w-xl relative z-10">
          <div className="flex items-center gap-2 text-sm font-semibold text-action">
            <AncestralHallIcon size={16} />
            <span>Đang lưu {db.cayGiaPha.length} cây gia phả</span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-normal">
            “Mỗi chi họ Nội – Ngoại được lưu trữ độc lập về nhân đinh, lịch giỗ và sổ quỹ dòng họ;
            có thể chuyển đổi tức thời ngay trên thanh tiêu đề hoặc danh mục bên dưới.”
          </p>
        </div>
        <div className="relative h-24 w-48 shrink-0 overflow-hidden rounded-[2px] border border-line">
          <img
            src={isLight ? '/art/login-game-stage-light.jpg' : '/art/login-game-stage.jpg'}
            alt="Minh họa Từ đường dòng họ"
            className="h-full w-full object-cover object-[24%_58%]"
          />
        </div>
      </div>

      {/* Tree Cards Grid */}
      <div className="mb-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        {db.cayGiaPha.map((tree) => {
          const count = db.thanhVien.filter((m) => m.maCayGiaPha === tree.maCayGiaPha).length;
          const maxGen = db.thanhVien
            .filter((m) => m.maCayGiaPha === tree.maCayGiaPha)
            .reduce((mx, m) => Math.max(mx, m.doi), 0);
          const isActive = tree.maCayGiaPha === activeTreeId;

          return (
            <div
              key={tree.maCayGiaPha}
              data-row
              className={`lacquer-panel relative flex flex-col justify-between rounded-[3px] border p-5 transition ${
                isActive
                  ? 'border-line-strong border-l-4 border-l-action'
                  : 'border-line hover:border-action'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-muted">{tree.maCayGiaPha}</span>
                  <StatusBadge variant="neutral">{tree.loaiCay}</StatusBadge>
                  {isActive && (
                    <StatusBadge variant="success">
                      <CheckCircle2 className="h-3 w-3" /> Đang làm việc
                    </StatusBadge>
                  )}
                </div>

                <h3 className="mt-3 text-xl font-bold text-strong [overflow-wrap:anywhere]">
                  {tree.tenCayGiaPha}
                </h3>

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
                  {tree.laChuSoHuu && (
                    <>
                      <SecondaryButton
                        compact
                        icon={<Download className="h-4 w-4" />}
                        onClick={() => handleExport(tree)}
                      >
                        Tải bản sao lưu
                      </SecondaryButton>
                      <EditButton
                        compact
                        what={`cây ${tree.tenCayGiaPha}`}
                        onClick={() => openEditModal(tree)}
                      />
                      <DeleteButton
                        iconOnly
                        what={`cây ${tree.tenCayGiaPha}`}
                        consequence="Cây bị xóa hẳn, không lấy lại được. Chỉ xóa được cây không còn thành viên, sự kiện và phiếu thu chi."
                        onConfirm={() => void handleDelete(tree)}
                      />
                    </>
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
        })}
      </div>

      {/* Summary Table */}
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
                <th>Người tạo</th>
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
                    <td className="text-normal">{c.nguoiTao}</td>
                    <td className="text-right font-bold text-strong">{count}</td>
                    <td className="text-normal">{c.quyen ?? 'Chỉ xem'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </HeritageCard>

      {/* Create / Edit Tree Modal Dialog */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? `Sửa cây gia phả ${editId}` : 'Thêm cây gia phả'}
        subtitle="Mỗi cây gia phả có danh sách thành viên, lịch sự kiện và quỹ dòng họ độc lập."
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
