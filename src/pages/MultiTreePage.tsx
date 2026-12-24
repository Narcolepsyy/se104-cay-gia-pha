import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Pencil, PlusCircle, Save, Users, Download } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { CayGiaPha, LoaiCayType } from '../types/models';
import { downloadJson, formatDateVN, todayIso } from '../utils/format';
import {
  FeedbackBanner,
  HeritageCard,
  IconButton,
  ModalDialog,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  InlineDeleteConfirm,
} from '../components/ui/Primitives';
import { AncestralHallIcon } from '../components/ui/ArchivalIcons';
import { BrassCorner } from '../components/ui/HeritageArt';
import {
  createTreeApi,
  deleteTreeApi,
  exportTreeApi,
  updateTreeApi,
} from '../services/treeApi';

export const MultiTreePage: React.FC = () => {
  const { db, activeTreeId, setActiveTreeId, navigate, canWrite, refreshDatabase, theme } = useGenealogy();
  const isLight = theme === 'light';

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [tenCay, setTenCay] = useState('');
  const [loaiCay, setLoaiCay] = useState<LoaiCayType>('Họ Nội');
  const [loiBat, setLoiBat] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CayGiaPha | null>(null);
  const [confirmName, setConfirmName] = useState('');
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
    setModalOpen(true);
  };

  const openEditModal = (tree: CayGiaPha) => {
    setEditId(tree.maCayGiaPha);
    setTenCay(tree.tenCayGiaPha);
    setLoaiCay(tree.loaiCay);
    setLoiBat(tree.moTaLoiBat);
    setModalError(null);
    setModalOpen(true);
  };

  const handleDelete = async (tree: CayGiaPha) => {
    const count = db.thanhVien.filter((m) => m.maCayGiaPha === tree.maCayGiaPha).length;
    if (count > 0 && deleting?.maCayGiaPha !== tree.maCayGiaPha) {
      setConfirmName('');
      setDeleting(tree);
      return;
    }
    const res = await deleteTreeApi(tree.maCayGiaPha, count > 0);
    setDeleting(null);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.message });
      return;
    }
    setFeedback({ type: 'success', message: res.message });
    await refreshDatabase();
  };

  const handleExport = async (tree: CayGiaPha) => {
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
    setSubmitting(true);
    setModalError(null);
    try {
      const payload = {
        tenCayGiaPha: tenCay,
        loaiCay,
        moTaLoiBat: loiBat,
      };
      const res = editId
        ? await updateTreeApi(editId, payload)
        : await createTreeApi(payload);
      if (!res.ok) {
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
        title="Quản Lý Đa Phả Hệ"
        subtitle="Khởi tạo, cập nhật lời bạt và chuyển đổi nhanh giữa nhiều cây gia phả độc lập (Họ Nội, Họ Ngoại, Chi nhánh) trên cùng một hệ thống."
        actions={
          canWrite('da-pha-he') ? (
            <PrimaryButton icon={<PlusCircle className="h-4 w-4" />} onClick={openCreateModal}>
              Khởi tạo cây gia phả
            </PrimaryButton>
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
      <div className="lacquer-panel relative mb-6 flex flex-col items-center justify-between gap-4 overflow-hidden rounded-[3px] border border-[#C9A45C]/30 px-6 py-4 sm:flex-row">
        <BrassCorner position="tl" className="opacity-50" />
        <div className="max-w-xl relative z-10">
          <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#7BD4C2]">
            <AncestralHallIcon size={16} />
            <span>Tàng thư đa phả hệ · {db.cayGiaPha.length} cuốn phả đang lưu trữ</span>
          </div>
          <p className="font-heritage mt-1.5 text-sm italic leading-relaxed text-[#C8BCA8]">
            “Mỗi chi họ Nội – Ngoại được lưu trữ độc lập về nhân đinh, lịch giỗ và sổ quỹ dòng họ;
            có thể chuyển đổi tức thời ngay trên thanh tiêu đề hoặc danh mục bên dưới.”
          </p>
        </div>
        <div className="relative h-24 w-48 shrink-0 overflow-hidden rounded-[2px] border border-[#C9A45C]/35">
          <img
            src={isLight ? '/art/login-game-stage-light.jpg' : '/art/login-game-stage.jpg'}
            alt="Minh họa Từ đường dòng họ"
            className="h-full w-full object-cover object-[24%_58%]"
          />
          <div
            className={`pointer-events-none absolute inset-0 bg-gradient-to-t via-transparent to-transparent ${
              isLight ? 'from-[#FAF6EC]/45' : 'from-[#13100E]/60'
            }`}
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
              className={`lacquer-panel relative flex flex-col justify-between rounded-[3px] border p-5 transition ${
                isActive
                  ? 'border-[#E5C682]/75 border-l-[3px] border-l-[#C83238] shadow-[0_0_26px_rgba(201,164,92,0.16)]'
                  : 'border-[#C9A45C]/25 hover:border-[#E5C682]/60'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#E5C682]">
                      {tree.maCayGiaPha}
                    </span>
                    <StatusBadge variant="gold">{tree.loaiCay}</StatusBadge>
                    {isActive && (
                      <StatusBadge variant="living">
                        <CheckCircle2 className="h-3 w-3" /> Đang làm việc
                      </StatusBadge>
                    )}
                  </div>
                  {tree.laChuSoHuu && (
                    <div className="flex items-center gap-1.5">
                      <IconButton type="button" variant="neutral" onClick={() => handleExport(tree)}
                        title="Xuất tệp sao lưu JSON của cây này" aria-label={`Xuất sao lưu ${tree.tenCayGiaPha}`}>
                        <Download className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton type="button" variant="neutral" onClick={() => openEditModal(tree)}
                        title="Chỉnh sửa thông tin & lời bạt" aria-label={`Chỉnh sửa ${tree.tenCayGiaPha}`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </IconButton>
                      <InlineDeleteConfirm title={`Xóa cây ${tree.tenCayGiaPha}`} onConfirm={() => handleDelete(tree)} />
                    </div>
                  )}
                </div>

                <h3 className="font-heritage mt-3 text-xl font-bold text-[#FCF7EA]">
                  {tree.tenCayGiaPha}
                </h3>

                <p className="mt-2 text-xs leading-relaxed text-[#B5A894] line-clamp-3">
                  {tree.moTaLoiBat || 'Chưa cập nhật lời bạt dòng họ.'}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#C9A45C]/18 pt-4">
                <div className="flex items-center gap-4 text-xs text-[#9E907C]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#FAF4E6]">
                    <Users className="h-3.5 w-3.5 text-[#E5C682]" /> {count} thành viên
                  </span>
                  <span>{maxGen} đời</span>
                  <span>Tạo: {formatDateVN(tree.ngayTao)}</span>
                </div>

                {isActive ? (
                  <SecondaryButton
                    className="text-xs py-1.5 px-3"
                    icon={<ArrowRight className="h-3.5 w-3.5 text-[#E5C682]" />}
                    onClick={() => navigate('dashboard')}
                  >
                    Mở phả đồ
                  </SecondaryButton>
                ) : (
                  <PrimaryButton
                    className="text-xs py-1.5 px-3"
                    icon={<BookOpen className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setActiveTreeId(tree.maCayGiaPha);
                      navigate('dashboard');
                    }}
                  >
                    Chuyển sang cây này
                  </PrimaryButton>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary Table */}
      <HeritageCard
        title="Danh Sách Các Cuốn Gia Phả Đang Quản Lý"
        badge={`${db.cayGiaPha.length} phả hệ`}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3 text-center w-14">STT</th>
                <th className="px-4 py-3">Mã cây</th>
                <th className="px-4 py-3">Tên Cây Gia Phả</th>
                <th className="px-4 py-3">Loại Cây</th>
                <th className="px-4 py-3">Người Tạo</th>
                <th className="px-4 py-3 text-right">Số Lượng TV</th>
                <th className="px-4 py-3">Quyền</th>
                <th className="px-4 py-3 text-right w-24">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {db.cayGiaPha.map((c, idx) => {
                const count = db.thanhVien.filter((m) => m.maCayGiaPha === c.maCayGiaPha).length;
                return (
                  <tr key={c.maCayGiaPha}>
                    <td className="px-4 py-3 text-center text-[#9E907C]">{idx + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#E5C682]">
                      {c.maCayGiaPha}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#FAF4E6]">{c.tenCayGiaPha}</td>
                    <td className="px-4 py-3">
                      <StatusBadge variant="gold">{c.loaiCay}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#C8BCA8]">{c.nguoiTao}</td>
                    <td className="px-4 py-3 text-right font-bold text-[#FAF4E6]">{count}</td>
                    <td className="px-4 py-3 text-xs text-[#C8BCA8]">{c.quyen ?? 'Chỉ xem'}</td>
                    <td className="px-4 py-3 text-right">
                      {c.laChuSoHuu && (
                        <IconButton
                          type="button"
                          variant="neutral"
                          title="Chỉnh sửa thông tin phả hệ"
                          aria-label={`Chỉnh sửa ${c.tenCayGiaPha}`}
                          onClick={() => openEditModal(c)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </IconButton>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </HeritageCard>

      {/* Xóa cây còn dữ liệu: phải gõ lại tên cây */}
      <ModalDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Xóa cây gia phả?"
        subtitle={deleting?.tenCayGiaPha}
        maxWidthClass="max-w-md"
      >
        {deleting && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleDelete(deleting);
            }}
            className="space-y-4"
          >
            <p className="text-sm leading-relaxed">
              Cây còn{' '}
              <strong>
                {db.thanhVien.filter((m) => m.maCayGiaPha === deleting.maCayGiaPha).length} thành viên
              </strong>
              . Toàn bộ thành viên, thành tích, sự kiện và sổ quỹ của cây sẽ bị xóa theo.
            </p>
            <div>
              <label className="heritage-label" htmlFor="confirm-tree-name">
                Nhập lại tên cây để xác nhận
              </label>
              <input
                id="confirm-tree-name"
                type="text"
                autoFocus
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                className="heritage-input"
              />
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setDeleting(null)}>
                Hủy
              </SecondaryButton>
              <PrimaryButton
                type="submit"
                disabled={confirmName.trim() !== deleting.tenCayGiaPha.trim()}
              >
                Xóa cây
              </PrimaryButton>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Create / Edit Tree Modal Dialog */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? `Chỉnh Sửa Thông Tin Phả Hệ (${editId})` : 'Khởi Tạo Cây Gia Phả Mới'}
        subtitle="Mỗi cây gia phả có danh sách thành viên, lịch sự kiện và quỹ dòng họ độc lập."
        maxWidthClass="max-w-xl"
      >
        {modalError && (
          <FeedbackBanner type="error" message={modalError} onClose={() => setModalError(null)} />
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="heritage-label">Tên cây gia phả *</label>
              <input
                type="text"
                required
                autoFocus
                value={tenCay}
                onChange={(e) => setTenCay(e.target.value)}
                placeholder="Ví dụ: Lê Tộc – Chi Thanh Hóa"
                className="heritage-input"
              />
            </div>
            <div>
              <label className="heritage-label">Loại cây *</label>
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
            </div>
          </div>

          <div>
            <label className="heritage-label">Lời bạt / Lịch sử nguồn gốc dòng họ</label>
            <textarea
              rows={4}
              value={loiBat}
              onChange={(e) => setLoiBat(e.target.value)}
              placeholder="Ghi chép truyền thống, nguồn gốc phát tích, tông chỉ của dòng họ..."
              className="heritage-input"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#C9A45C]/20 pt-4">
            <SecondaryButton type="button" disabled={submitting} onClick={() => setModalOpen(false)}>
              Hủy
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={submitting} icon={<Save className="h-4 w-4" />}>
              {submitting
                ? 'Đang lưu...'
                : editId
                  ? 'Lưu thay đổi'
                  : 'Khởi tạo cây gia phả'}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
