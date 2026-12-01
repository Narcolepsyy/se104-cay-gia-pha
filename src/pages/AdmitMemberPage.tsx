import React, { useEffect, useMemo, useState } from 'react';
import { GitBranch, RotateCcw, Save, Search, UserPlus } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { formatDateVN, todayIso } from '../utils/format';
import {
  FeedbackBanner,
  HeritageCard,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';

export const AdmitMemberPage: React.FC = () => {
  const { db, activeTreeId, prefill, clearPrefill, admitMember, navigate, canAccess } = useGenealogy();

  const [selectedTreeId, setSelectedTreeId] = useState(activeTreeId);
  const [maThanhVienCu, setMaThanhVienCu] = useState('');
  const [maLoaiQuanHe, setMaLoaiQuanHe] = useState(db.loaiQuanHe[0]?.maLoaiQuanHe ?? 'LQH01');
  const [maChaMeConLai, setMaChaMeConLai] = useState('');
  const [ngayPhatSinh, setNgayPhatSinh] = useState(todayIso());
  const [hoTen, setHoTen] = useState('');
  const [gioiTinh, setGioiTinh] = useState<'Nam' | 'Nữ'>('Nam');
  const [ngayGioSinh, setNgayGioSinh] = useState(`${todayIso()}T08:00`);
  const [maQueQuan, setMaQueQuan] = useState(db.queQuan[0]?.maQueQuan ?? '');
  const [maNgheNghiep, setMaNgheNghiep] = useState(db.ngheNghiep[0]?.maNgheNghiep ?? '');
  const [diaChi, setDiaChi] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    setSelectedTreeId(activeTreeId);
  }, [activeTreeId]);

  const membersInTree = useMemo(
    () => db.thanhVien.filter((m) => m.maCayGiaPha === selectedTreeId),
    [db.thanhVien, selectedTreeId]
  );

  useEffect(() => {
    if (prefill?.screen === 'tiep-nhan') {
      if (prefill.memberId) setMaThanhVienCu(prefill.memberId);
      if (prefill.relationCode) setMaLoaiQuanHe(prefill.relationCode);
      clearPrefill();
    }
  }, [prefill, clearPrefill]);

  useEffect(() => {
    if (membersInTree.length === 0) {
      setMaThanhVienCu('');
    } else if (!membersInTree.some((m) => m.maThanhVien === maThanhVienCu)) {
      setMaThanhVienCu(membersInTree[0].maThanhVien);
    }
  }, [membersInTree, maThanhVienCu]);

  const selectedOldMember = useMemo(
    () => membersInTree.find((m) => m.maThanhVien === maThanhVienCu) ?? null,
    [membersInTree, maThanhVienCu]
  );

  const isChildRelation = useMemo(() => {
    const rel = db.loaiQuanHe.find((r) => r.maLoaiQuanHe === maLoaiQuanHe);
    return maLoaiQuanHe === 'LQH01' || (rel?.tenLoaiQuanHe.toLowerCase().includes('con') ?? false);
  }, [db.loaiQuanHe, maLoaiQuanHe]);

  const recordedSpousesOfOld = useMemo(() => {
    if (!selectedOldMember) return [];
    return membersInTree.filter(
      (m) =>
        (m.maLoaiQuanHe === 'LQH02' && m.maThanhVienCu === selectedOldMember.maThanhVien) ||
        (selectedOldMember.maLoaiQuanHe === 'LQH02' &&
          selectedOldMember.maThanhVienCu === m.maThanhVien)
    );
  }, [membersInTree, selectedOldMember]);

  useEffect(() => {
    if (isChildRelation && recordedSpousesOfOld.length > 0) {
      setMaChaMeConLai(recordedSpousesOfOld[0].maThanhVien);
    } else {
      setMaChaMeConLai('');
    }
  }, [isChildRelation, recordedSpousesOfOld]);

  const computedDoi = useMemo(() => {
    if (membersInTree.length === 0 || !selectedOldMember) return 1;
    return selectedOldMember.doi + (isChildRelation ? 1 : 0);
  }, [membersInTree.length, selectedOldMember, isChildRelation]);

  const handleReset = () => {
    setHoTen('');
    setGioiTinh('Nam');
    setNgayPhatSinh(todayIso());
    setNgayGioSinh(`${todayIso()}T08:00`);
    setDiaChi('');
    setFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = admitMember({
      maCayGiaPha: selectedTreeId,
      maThanhVienCu: membersInTree.length === 0 ? null : maThanhVienCu,
      maLoaiQuanHe: membersInTree.length === 0 ? null : maLoaiQuanHe,
      maChaMeConLai: isChildRelation && maChaMeConLai ? maChaMeConLai : null,
      ngayPhatSinh,
      hoTen,
      gioiTinh,
      ngayGioSinh,
      maQueQuan,
      maNgheNghiep,
      diaChi,
    });
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (res.ok) {
      setHoTen('');
      setDiaChi('');
    }
  };

  const recentMembers = useMemo(() => [...membersInTree].reverse().slice(0, 8), [membersInTree]);
  const memberMap = useMemo(() => new Map(membersInTree.map((m) => [m.maThanhVien, m])), [membersInTree]);

  return (
    <div>
      <PageHeader
        badge="Hồ sơ nhân đinh"
        title="Tiếp Nhận Thành Viên Mới"
        subtitle="Ghi nhận hồ sơ thành viên mới sinh hoặc kết hôn vào cây gia phả; tự động kiểm tra quy luật thế hệ và tính cấp Đời."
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

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      <HeritageCard
        title="Hồ Sơ Tiếp Nhận Thành Viên"
        subtitle="Cấp Đời được tự động xác định theo quan hệ: tăng thêm 1 đời khi là Con, hoặc giữ nguyên đời khi là Vợ/Chồng."
        badge={membersInTree.length === 0 ? 'Khởi tạo Thủy tổ Đời 1' : `Đời dự kiến: Đời ${computedDoi}`}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="heritage-label">
                Cây gia phả <span className="text-[#E05259]">*</span>
              </label>
              <select
                value={selectedTreeId}
                onChange={(e) => setSelectedTreeId(e.target.value)}
                className="heritage-input"
              >
                {db.cayGiaPha.map((c) => (
                  <option key={c.maCayGiaPha} value={c.maCayGiaPha}>
                    {c.tenCayGiaPha}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">
                Thành viên cũ {membersInTree.length > 0 && <span className="text-[#E05259]">*</span>}
              </label>
              <select
                value={maThanhVienCu}
                onChange={(e) => setMaThanhVienCu(e.target.value)}
                disabled={membersInTree.length === 0}
                className="heritage-input"
              >
                {membersInTree.length === 0 ? (
                  <option value="">(Thủy tổ Đời 1 – Không cần TV cũ)</option>
                ) : (
                  membersInTree.map((m) => (
                    <option key={m.maThanhVien} value={m.maThanhVien}>
                      {m.maThanhVien} – {m.hoTen} (Đời {m.doi})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="heritage-label">
                Loại quan hệ {membersInTree.length > 0 && <span className="text-[#E05259]">*</span>}
              </label>
              <select
                value={maLoaiQuanHe}
                onChange={(e) => setMaLoaiQuanHe(e.target.value)}
                disabled={membersInTree.length === 0}
                className="heritage-input"
              >
                {db.loaiQuanHe.map((r) => (
                  <option key={r.maLoaiQuanHe} value={r.maLoaiQuanHe}>
                    {r.tenLoaiQuanHe}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">
                Cha/Mẹ còn lại {isChildRelation && '(nếu có)'}
              </label>
              <select
                value={maChaMeConLai}
                onChange={(e) => setMaChaMeConLai(e.target.value)}
                disabled={!isChildRelation || membersInTree.length === 0}
                className="heritage-input"
              >
                <option value="">— Không chỉ định / Chưa ghi nhận —</option>
                {recordedSpousesOfOld.map((sp) => (
                  <option key={sp.maThanhVien} value={sp.maThanhVien}>
                    {sp.hoTen} ({sp.gioiTinh === 'Nữ' ? 'Mẹ' : 'Cha'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className="heritage-label">
                Họ và tên thành viên mới <span className="text-[#E05259]">*</span>
              </label>
              <input
                type="text"
                required
                value={hoTen}
                onChange={(e) => setHoTen(e.target.value)}
                placeholder="Ví dụ: Nguyễn Minh Phúc"
                className="heritage-input"
              />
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
            </div>

            <div>
              <label className="heritage-label">Đời (Tự động tính)</label>
              <input
                type="text"
                readOnly
                value={`Đời ${computedDoi}`}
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
                  if (isChildRelation && e.target.value) {
                    setNgayPhatSinh(e.target.value.slice(0, 10));
                  }
                }}
                className="heritage-input"
              />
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
            </div>
            <div className="flex flex-wrap gap-2.5 lg:col-span-5 lg:justify-end">
              <SecondaryButton
                type="button"
                onClick={handleReset}
                icon={<RotateCcw className="h-4 w-4" />}
              >
                Nhập lại
              </SecondaryButton>
              <PrimaryButton type="submit" icon={<Save className="h-4 w-4" />}>
                Lưu hồ sơ thành viên
              </PrimaryButton>
            </div>
          </div>
        </form>
      </HeritageCard>

      <HeritageCard
        className="mt-6"
        title="Danh Sách Thành Viên Tiếp Nhận Gần Đây"
        subtitle={`Hiển thị ${recentMembers.length} hồ sơ mới nhất của cây gia phả đang chọn`}
        headerRight={
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4B16A]">
            <UserPlus className="h-3.5 w-3.5 text-[#E5C682]" /> Tổng: {membersInTree.length} thành viên
          </span>
        }
        bodyClassName="p-0"
      >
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
                <th className="px-4 py-3">Quê quán</th>
                <th className="px-4 py-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {recentMembers.map((m) => {
                const oldM = m.maThanhVienCu ? memberMap.get(m.maThanhVienCu) : null;
                const rel = db.loaiQuanHe.find((r) => r.maLoaiQuanHe === m.maLoaiQuanHe);
                const qq = db.queQuan.find((q) => q.maQueQuan === m.maQueQuan);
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
                    <td className="px-4 py-3 text-[#C8BCA8]">{qq?.tenQueQuan ?? '—'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge variant={m.trangThai === 'Còn sống' ? 'living' : 'deceased'}>
                        {m.trangThai}
                      </StatusBadge>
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
