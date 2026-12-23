import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DatabaseBackup,
  Download,
  Lock,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Unlock,
  Upload,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { ChucNang, ScreenId, TrangThaiTaiKhoan } from '../types/models';
import { formatDateVN } from '../utils/format';
import {
  createAccountApi,
  getRolesMatrixApi,
  listAccountsApi,
  updateAccountApi,
  updateAccountStatusApi,
  updateRolePermissionsApi,
  type ApiAccount,
  type RoleWithPermissions,
} from '../services/authApi';
import { exportBackupApi } from '../services/bootstrapApi';
import {
  FeedbackBanner,
  HeritageCard,
  IconButton,
  ModalDialog,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';

export const AccountsRbacPage: React.FC = () => {
  const {
    db,
    theme,
    refreshDatabase,
    syncRolePermissions,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
  } = useGenealogy();
  const isLight = theme === 'light';

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [accounts, setAccounts] = useState<ApiAccount[]>([]);
  const [roles, setRoles] = useState<RoleWithPermissions[]>([]);
  const [functionsList, setFunctionsList] = useState<ChucNang[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingAccount, setSavingAccount] = useState(false);
  const [updatingStatusUser, setUpdatingStatusUser] = useState<string | null>(null);
  const [updatingPermKey, setUpdatingPermKey] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [tenDangNhap, setTenDangNhap] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [hoTenHienThi, setHoTenHienThi] = useState('');
  const [maThanhVien, setMaThanhVien] = useState<string>('');
  const [maNhomQuyen, setMaNhomQuyen] = useState('NQ_MEMBER');
  const [trangThai, setTrangThai] = useState<TrangThaiTaiKhoan>('Kích hoạt');
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [accRes, roleRes] = await Promise.all([listAccountsApi(), getRolesMatrixApi()]);
    if (!accRes.ok) {
      setLoadError(accRes.message);
      setLoading(false);
      return;
    }
    if (!roleRes.ok) {
      setLoadError(roleRes.message);
      setLoading(false);
      return;
    }
    setAccounts(accRes.data ?? []);
    setRoles(roleRes.data?.roles ?? []);
    setFunctionsList(roleRes.data?.functions ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setIsEdit(false);
    setTenDangNhap('');
    setMatKhau('');
    setHoTenHienThi('');
    setMaThanhVien('');
    setMaNhomQuyen(roles.find((r) => r.maNhomQuyen === 'NQ_MEMBER')?.maNhomQuyen ?? roles[0]?.maNhomQuyen ?? 'NQ_MEMBER');
    setTrangThai('Kích hoạt');
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (tk: ApiAccount) => {
    setIsEdit(true);
    setTenDangNhap(tk.tenDangNhap);
    setMatKhau('');
    setHoTenHienThi(tk.hoTenHienThi ?? '');
    setMaThanhVien(tk.maThanhVien ?? '');
    setMaNhomQuyen(tk.maNhomQuyen);
    setTrangThai(tk.trangThai);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingAccount) return;
    setModalError(null);
    setSavingAccount(true);
    try {
      const res = isEdit
        ? await updateAccountApi(tenDangNhap, {
            ...(matKhau.trim() ? { matKhau } : {}),
            maThanhVien: maThanhVien || null,
            maNhomQuyen,
            trangThai,
            hoTenHienThi,
          })
        : await createAccountApi({
            tenDangNhap,
            matKhau,
            maThanhVien: maThanhVien || null,
            maNhomQuyen,
            trangThai,
            hoTenHienThi,
          });
      if (!res.ok) {
        setModalError(res.message);
        return;
      }
      setModalOpen(false);
      setFeedback({ type: 'success', message: res.message });
      await loadData();
      void refreshDatabase();
    } finally {
      setSavingAccount(false);
    }
  };

  const handleToggleStatus = async (tk: ApiAccount) => {
    if (updatingStatusUser) return;
    const nextStatus: TrangThaiTaiKhoan = tk.trangThai === 'Kích hoạt' ? 'Khóa' : 'Kích hoạt';
    setUpdatingStatusUser(tk.tenDangNhap);
    try {
      const res = await updateAccountStatusApi(tk.tenDangNhap, nextStatus);
      if (!res.ok) {
        setFeedback({ type: 'error', message: res.message });
        return;
      }
      setFeedback({ type: 'success', message: res.message });
      setAccounts((prev) =>
        prev.map((row) => (row.tenDangNhap === tk.tenDangNhap ? (res.data ?? { ...row, trangThai: nextStatus }) : row))
      );
      void refreshDatabase();
    } finally {
      setUpdatingStatusUser(null);
    }
  };

  const handleTogglePermission = async (role: RoleWithPermissions, maChucNang: ScreenId) => {
    const key = `${role.maNhomQuyen}:${maChucNang}`;
    if (updatingPermKey === key) return;

    const prevPermissions = role.permissions;
    const has = prevPermissions.includes(maChucNang);
    const nextPermissions = has
      ? prevPermissions.filter((p) => p !== maChucNang)
      : [...prevPermissions, maChucNang];

    setUpdatingPermKey(key);
    setRoles((prev) =>
      prev.map((r) =>
        r.maNhomQuyen === role.maNhomQuyen ? { ...r, permissions: nextPermissions } : r
      )
    );

    try {
      const res = await updateRolePermissionsApi(role.maNhomQuyen, nextPermissions);
      if (!res.ok || !res.data) {
        setRoles((prev) =>
          prev.map((r) =>
            r.maNhomQuyen === role.maNhomQuyen ? { ...r, permissions: prevPermissions } : r
          )
        );
        setFeedback({ type: 'error', message: res.message });
        return;
      }
      const savedPermissions = res.data.permissions;
      setRoles((prev) =>
        prev.map((r) =>
          r.maNhomQuyen === role.maNhomQuyen ? { ...r, permissions: savedPermissions } : r
        )
      );
      syncRolePermissions(role.maNhomQuyen, savedPermissions);
      void refreshDatabase();
      setFeedback({ type: 'success', message: res.message });
    } finally {
      setUpdatingPermKey(null);
    }
  };

  const handleDownloadBackup = async () => {
    const res = await exportBackupApi();
    const json =
      res.ok && res.data ? JSON.stringify(res.data, null, 2) : exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SaoLuu_GiaPhaViet_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({
      type: 'success',
      message: res.ok
        ? 'Đã xuất tệp sao lưu toàn vẹn 23 bảng từ CSDL về thiết bị.'
        : 'Không tải được bản sao lưu từ máy chủ; đã xuất bản sao lưu tạm trên trình duyệt.',
    });
  };

  const handleUploadRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJson(String(reader.result ?? ''));
      setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const roleOptions = roles.length > 0 ? roles : db.nhomNguoiDung;

  return (
    <div>
      <PageHeader
        badge="Quản trị & Bảo mật"
        title="Quản Lý Tài Khoản, Phân Quyền & Sao Lưu"
        subtitle="Quản trị tài khoản thành viên, thiết lập quyền truy cập theo từng nhóm người dùng và sao lưu – phục hồi dữ liệu."
        actions={
          <>
            <SecondaryButton icon={<Download className="h-4 w-4" />} onClick={handleDownloadBackup}>
              Sao lưu dữ liệu
            </SecondaryButton>
            <SecondaryButton
              icon={<Upload className="h-4 w-4" />}
              onClick={() => fileInputRef.current?.click()}
            >
              Phục hồi sao lưu
            </SecondaryButton>
            <PrimaryButton icon={<UserPlus className="h-4 w-4" />} onClick={openCreateModal}>
              Tạo tài khoản
            </PrimaryButton>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleUploadRestore}
              className="hidden"
            />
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

      {loadError && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-[2px] border border-[#E05259]/50 bg-[#5C1216]/75 px-4 py-3 text-xs text-[#FFE8E9]">
          <span>{loadError}</span>
          <SecondaryButton type="button" onClick={() => void loadData()} className="py-1 px-3 text-xs">
            Thử lại
          </SecondaryButton>
        </div>
      )}

      {/* Accounts Table */}
      <HeritageCard
        className="mb-6"
        title="Danh Sách Tài Khoản Người Dùng"
        subtitle="Mỗi thành viên trong phả hệ được liên kết tối đa một tài khoản đăng nhập riêng biệt."
        badge={`${accounts.length} tài khoản`}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3">Tên đăng nhập</th>
                <th className="px-4 py-3">Thành viên liên kết</th>
                <th className="px-4 py-3">Nhóm quyền</th>
                <th className="px-4 py-3">Ngày tạo</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#A89B87]">
                    Đang tải danh sách tài khoản từ máy chủ...
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#918473]">
                    Chưa có tài khoản người dùng nào.
                  </td>
                </tr>
              ) : (
                accounts.map((tk) => {
                  const linkedMember =
                    tk.thanhVien ??
                    (tk.maThanhVien
                      ? db.thanhVien.find((m) => m.maThanhVien === tk.maThanhVien)
                      : null);
                  const roleName =
                    tk.nhomNguoiDung?.tenNhomQuyen ??
                    roles.find((n) => n.maNhomQuyen === tk.maNhomQuyen)?.tenNhomQuyen ??
                    tk.maNhomQuyen;
                  return (
                    <tr key={tk.tenDangNhap}>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold text-[#E5C682]">
                          {tk.tenDangNhap}
                        </div>
                        <div className="text-xs text-[#A89B87]">{tk.hoTenHienThi}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#D4C8B4]">
                        {linkedMember ? (
                          <span>
                            <strong className="text-[#FAF4E6]">{linkedMember.maThanhVien}</strong> –{' '}
                            {linkedMember.hoTen}
                          </span>
                        ) : (
                          <span className="italic text-[#8E816F]">Chưa gắn thành viên</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          variant={
                            tk.maNhomQuyen === 'NQ_ADMIN'
                              ? 'crimson'
                              : tk.maNhomQuyen === 'NQ_MEMBER'
                                ? 'gold'
                                : 'neutral'
                          }
                        >
                          {roleName}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#B5A894]">{formatDateVN(tk.ngayTao)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={tk.trangThai === 'Kích hoạt' ? 'living' : 'deceased'}>
                          {tk.trangThai}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <IconButton
                            type="button"
                            variant="neutral"
                            title="Chỉnh sửa tài khoản"
                            aria-label={`Chỉnh sửa tài khoản ${tk.tenDangNhap}`}
                            onClick={() => openEditModal(tk)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </IconButton>
                          {tk.tenDangNhap !== 'admin' && (
                            <IconButton
                              type="button"
                              variant={tk.trangThai === 'Kích hoạt' ? 'danger' : 'neutral'}
                              disabled={updatingStatusUser === tk.tenDangNhap}
                              title={tk.trangThai === 'Kích hoạt' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                              aria-label={
                                tk.trangThai === 'Kích hoạt'
                                  ? `Khóa tài khoản ${tk.tenDangNhap}`
                                  : `Mở khóa tài khoản ${tk.tenDangNhap}`
                              }
                              onClick={() => void handleToggleStatus(tk)}
                            >
                              {tk.trangThai === 'Kích hoạt' ? (
                                <Lock className="h-3.5 w-3.5" />
                              ) : (
                                <Unlock className="h-3.5 w-3.5" />
                              )}
                            </IconButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </HeritageCard>

      {/* Permission Matrix + Backup & Restore */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <HeritageCard
          className="xl:col-span-8"
          title="Ma Trận Phân Quyền Chức Năng"
          subtitle="Bật hoặc tắt quyền truy cập từng màn hình cho các nhóm người dùng trực tiếp trên CSDL."
          bodyClassName="p-0"
        >
          <div className="overflow-x-auto">
            <table className="archival-table">
              <thead>
                <tr>
                  <th className="px-4 py-3">Chức năng hệ thống</th>
                  {roles.map((r) => (
                    <th key={r.maNhomQuyen} className="px-4 py-3 text-center">
                      {r.tenNhomQuyen}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={Math.max(roles.length + 1, 2)} className="px-4 py-8 text-center text-sm text-[#A89B87]">
                      Đang tải ma trận phân quyền...
                    </td>
                  </tr>
                ) : (
                  functionsList.map((cn) => (
                    <tr key={cn.maChucNang}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#FAF4E6]">{cn.tenChucNang}</div>
                      </td>
                      {roles.map((role) => {
                        const checked = role.permissions.includes(cn.maChucNang);
                        const permKey = `${role.maNhomQuyen}:${cn.maChucNang}`;
                        return (
                          <td key={role.maNhomQuyen} className="px-4 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={updatingPermKey === permKey}
                              onChange={() => void handleTogglePermission(role, cn.maChucNang)}
                              className="h-4 w-4 cursor-pointer accent-[#B3232A] disabled:cursor-wait disabled:opacity-50"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </HeritageCard>

        <HeritageCard className="xl:col-span-4" title="An Toàn & Sao Lưu Dữ Liệu">
          <div className="space-y-4 text-xs leading-relaxed">
            <div
              className={`rounded-[2px] border border-l-2 p-4 ${
                isLight
                  ? 'border-[#A7CCC2] border-l-[#245C52] bg-[#EAF4F1] text-[#1D4E45]'
                  : 'border-[#52AC9C]/35 border-l-[#52AC9C] bg-[#122622]/85 text-[#C5E3DC]'
              }`}
            >
              <div
                className={`flex items-center gap-2 font-bold ${
                  isLight ? 'text-[#16423A]' : 'text-[#8FE0CF]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" /> Lưu trữ toàn vẹn &amp; dự phòng định kỳ
              </div>
              <p className="mt-1.5">
                Toàn bộ dữ liệu gia phả được lưu tự động và có thể xuất ra tệp sao lưu JSON bất kỳ
                lúc nào để cất giữ dự phòng hoặc phục hồi nhanh chóng.
              </p>
            </div>

            <div className="space-y-2">
              <PrimaryButton
                type="button"
                onClick={handleDownloadBackup}
                className="w-full"
                icon={<DatabaseBackup className="h-4 w-4" />}
              >
                Tải bản sao lưu ngay
              </PrimaryButton>
              <SecondaryButton
                type="button"
                onClick={() => {
                  resetDemoData();
                  setFeedback({
                    type: 'success',
                    message: 'Đã khôi phục bộ dữ liệu mẫu ban đầu (Nguyễn Tộc & Trần Tộc).',
                  });
                }}
                className="w-full"
                icon={<RotateCcw className="h-4 w-4 text-[#9B1F24]" />}
              >
                Khôi phục dữ liệu mẫu ban đầu
              </SecondaryButton>
            </div>
          </div>
        </HeritageCard>
      </div>

      {/* Create / Edit Account Modal Dialog */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEdit ? `Chỉnh Sửa Tài Khoản — ${tenDangNhap}` : 'Tạo Tài Khoản Mới'}
        subtitle="Mỗi thành viên trong cây gia phả chỉ được liên kết tối đa một tài khoản đăng nhập."
        maxWidthClass="max-w-xl"
      >
        {modalError && (
          <FeedbackBanner type="error" message={modalError} onClose={() => setModalError(null)} />
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="heritage-label">Tên đăng nhập *</label>
              <input
                type="text"
                required
                readOnly={isEdit}
                value={tenDangNhap}
                onChange={(e) => setTenDangNhap(e.target.value)}
                placeholder="vd: nguyenminhan"
                className="heritage-input font-mono"
              />
            </div>

            <div>
              <label className="heritage-label">
                {isEdit ? 'Mật khẩu mới' : 'Mật khẩu khởi tạo *'}
              </label>
              <input
                type="password"
                required={!isEdit}
                value={matKhau}
                onChange={(e) => setMatKhau(e.target.value)}
                placeholder={isEdit ? 'Để trống nếu giữ nguyên' : 'Tối thiểu 6 ký tự'}
                className="heritage-input"
              />
            </div>
          </div>

          <div>
            <label className="heritage-label">Tên hiển thị</label>
            <input
              type="text"
              value={hoTenHienThi}
              onChange={(e) => setHoTenHienThi(e.target.value)}
              placeholder="Tự lấy theo tên thành viên nếu để trống"
              className="heritage-input"
            />
          </div>

          <div>
            <label className="heritage-label">Thành viên phả hệ liên kết</label>
            <select
              value={maThanhVien}
              onChange={(e) => setMaThanhVien(e.target.value)}
              className="heritage-input"
            >
              <option value="">— Không liên kết (Quản trị kỹ thuật / Khách) —</option>
              {db.thanhVien.map((m) => (
                <option key={m.maThanhVien} value={m.maThanhVien}>
                  {m.maThanhVien} – {m.hoTen} (Đời {m.doi}, {m.maCayGiaPha})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="heritage-label">Nhóm quyền *</label>
              <select
                value={maNhomQuyen}
                onChange={(e) => setMaNhomQuyen(e.target.value)}
                className="heritage-input"
              >
                {roleOptions.map((n) => (
                  <option key={n.maNhomQuyen} value={n.maNhomQuyen}>
                    {n.tenNhomQuyen}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="heritage-label">Trạng thái *</label>
              <select
                value={trangThai}
                onChange={(e) => setTrangThai(e.target.value as TrangThaiTaiKhoan)}
                className="heritage-input"
              >
                <option value="Kích hoạt">Kích hoạt</option>
                <option value="Khóa">Khóa</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#C9A45C]/20 pt-4">
            <SecondaryButton type="button" onClick={() => setModalOpen(false)}>
              Hủy
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={savingAccount} icon={<UserCheck className="h-4 w-4" />}>
              {savingAccount ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo tài khoản'}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
