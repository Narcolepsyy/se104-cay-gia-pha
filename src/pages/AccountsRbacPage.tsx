import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Pencil, Unlock, UserCheck, UserPlus } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import type { ChucNang, ScreenId, TrangThaiTaiKhoan } from '../types/models';
import { formatDateVN } from '../utils/format';
import {
  checkNewPassword,
  collectErrors,
  requireChoice,
  requireText,
  type FieldErrors,
} from '../utils/validate';
import { Field, HeritageForm, RequiredNote } from '../components/ui/Field';
import {
  createAccountApi,
  getRolesMatrixApi,
  listAccountsApi,
  deleteAccountApi,
  updateAccountApi,
  updateAccountStatusApi,
  updateRolePermissionsApi,
  type ApiAccount,
  type RoleWithPermissions,
} from '../services/authApi';
import { BackupPanel } from '../components/BackupPanel';
import {
  FeedbackBanner,
  HeritageCard,
  IconButton,
  InlineDeleteConfirm,
  ModalDialog,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';

const GUEST_BLOCKED = new Set<ScreenId>([
  'tiep-nhan',
  'thanh-tich',
  'ket-thuc',
  'quy-dinh',
  'tai-khoan',
]);

export const AccountsRbacPage: React.FC = () => {
  const { db, currentUser, refreshDatabase, syncRolePermissions } = useGenealogy();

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
  const [errors, setErrors] = useState<FieldErrors>({});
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
    setMaNhomQuyen(
      roles.find((r) => r.maNhomQuyen === 'NQ_MEMBER')?.maNhomQuyen ??
        roles[0]?.maNhomQuyen ??
        'NQ_MEMBER'
    );
    setTrangThai('Kích hoạt');
    setModalError(null);
    setErrors({});
    setFeedback(null);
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
    setErrors({});
    setFeedback(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingAccount) return;
    const problems = collectErrors({
      tenDangNhap: requireText(tenDangNhap, 'tên đăng nhập'),
      matKhau: isEdit && !matKhau ? undefined : checkNewPassword(matKhau),
      maThanhVien:
        maNhomQuyen === 'NQ_MEMBER' ? requireChoice(maThanhVien, 'thành viên liên kết') : undefined,
    });
    setErrors(problems);
    setModalError(null);
    if (Object.keys(problems).length > 0) return;
    setSavingAccount(true);
    try {
      const res = isEdit
        ? await updateAccountApi(tenDangNhap, {
            ...(matKhau ? { matKhau } : {}),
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
        setErrors(res.fieldErrors ?? {});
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
    setFeedback(null);
    try {
      const res = await updateAccountStatusApi(tk.tenDangNhap, nextStatus);
      if (!res.ok) {
        setFeedback({ type: 'error', message: res.message });
        return;
      }
      setFeedback({ type: 'success', message: res.message });
      setAccounts((prev) =>
        prev.map((row) =>
          row.tenDangNhap === tk.tenDangNhap ? (res.data ?? { ...row, trangThai: nextStatus }) : row
        )
      );
      void refreshDatabase();
    } finally {
      setUpdatingStatusUser(null);
    }
  };

  const handleDelete = async (tk: ApiAccount) => {
    setFeedback(null);
    const res = await deleteAccountApi(tk.tenDangNhap);
    setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
    if (!res.ok) return;
    await loadData();
    void refreshDatabase();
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
    setFeedback(null);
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

  const roleOptions = roles.length > 0 ? roles : db.nhomNguoiDung;

  return (
    <div>
      <PageHeader
        badge="Quản trị & Bảo mật"
        title="Quản Lý Tài Khoản, Phân Quyền & Sao Lưu"
        subtitle="Quản trị tài khoản thành viên, thiết lập quyền truy cập theo từng nhóm người dùng và sao lưu – phục hồi dữ liệu."
        actions={
          <PrimaryButton icon={<UserPlus className="h-4 w-4" />} onClick={openCreateModal}>
            Tạo tài khoản
          </PrimaryButton>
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
        <div className="mb-6 flex items-center justify-between gap-4 rounded-[2px] border border-[#E05259]/50 bg-[#361215] px-4 py-3 text-xs text-[#FFD8DA]">
          <span>{loadError}</span>
          <SecondaryButton
            type="button"
            onClick={() => void loadData()}
            className="py-1 px-3 text-xs"
          >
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
                    Đang tải danh sách tài khoản ...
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
                      <td className="cell-text px-4 py-3 text-xs text-[#D4C8B4]">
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
                      <td className="px-4 py-3 text-xs text-[#B5A894]">
                        {formatDateVN(tk.ngayTao)}
                      </td>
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
                              title={
                                tk.trangThai === 'Kích hoạt'
                                  ? 'Khóa tài khoản'
                                  : 'Mở khóa tài khoản'
                              }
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
                          {tk.tenDangNhap !== 'admin' &&
                            tk.tenDangNhap !== currentUser?.tenDangNhap && (
                              <InlineDeleteConfirm
                                title={`Xóa tài khoản ${tk.tenDangNhap}`}
                                onConfirm={() => void handleDelete(tk)}
                              />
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
          subtitle="Đánh dấu để cho phép, bỏ đánh dấu để chặn từng màn hình; thay đổi được lưu ngay."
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
                    <td
                      colSpan={Math.max(roles.length + 1, 2)}
                      className="px-4 py-8 text-center text-sm text-[#A89B87]"
                    >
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
                              disabled={
                                updatingPermKey === permKey ||
                                (role.maNhomQuyen === 'NQ_GUEST' &&
                                  !checked &&
                                  GUEST_BLOCKED.has(cn.maChucNang))
                              }
                              title={
                                role.maNhomQuyen === 'NQ_GUEST' && GUEST_BLOCKED.has(cn.maChucNang)
                                  ? 'Nhóm Khách chỉ được xem'
                                  : undefined
                              }
                              aria-label={`${cn.tenChucNang}: ${role.tenNhomQuyen}`}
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

        <BackupPanel onRestored={() => void loadData()} />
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
        <HeritageForm errors={errors} onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            <Field
              label="Tên đăng nhập"
              required
              error={errors.tenDangNhap}
              hint="Chữ không dấu, số, dấu chấm hoặc gạch; không có khoảng trắng."
            >
              <input
                type="text"
                readOnly={isEdit}
                maxLength={50}
                value={tenDangNhap}
                onChange={(e) => setTenDangNhap(e.target.value)}
                placeholder="Ví dụ: nguyenminhan"
                className="heritage-input"
              />
            </Field>

            <Field
              label={isEdit ? 'Mật khẩu mới' : 'Mật khẩu'}
              required={!isEdit}
              error={errors.matKhau}
              hint={isEdit ? 'Để trống nếu giữ nguyên.' : 'Ít nhất 6 ký tự.'}
            >
              <input
                type="password"
                autoComplete="new-password"
                maxLength={72}
                value={matKhau}
                onChange={(e) => setMatKhau(e.target.value)}
                className="heritage-input"
              />
            </Field>
          </div>

          <Field
            label="Tên hiển thị"
            error={errors.hoTenHienThi}
            hint="Để trống thì lấy theo tên thành viên liên kết."
          >
            <input
              type="text"
              maxLength={100}
              value={hoTenHienThi}
              onChange={(e) => setHoTenHienThi(e.target.value)}
              className="heritage-input"
            />
          </Field>

          <Field
            label="Thành viên liên kết"
            required={maNhomQuyen === 'NQ_MEMBER'}
            error={errors.maThanhVien}
          >
            <select
              value={maThanhVien}
              onChange={(e) => setMaThanhVien(e.target.value)}
              className="heritage-input"
            >
              <option value="">
                {maNhomQuyen === 'NQ_MEMBER' ? '— Chọn thành viên —' : '— Không liên kết —'}
              </option>
              {db.thanhVien.map((m) => (
                <option key={m.maThanhVien} value={m.maThanhVien}>
                  {m.maThanhVien} – {m.hoTen} (Đời {m.doi}, {m.maCayGiaPha})
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            <Field label="Nhóm quyền" required error={errors.maNhomQuyen}>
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
            </Field>

            <Field label="Trạng thái" required error={errors.trangThai}>
              <select
                value={trangThai}
                onChange={(e) => setTrangThai(e.target.value as TrangThaiTaiKhoan)}
                className="heritage-input"
              >
                <option value="Kích hoạt">Kích hoạt</option>
                <option value="Khóa">Khóa</option>
              </select>
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#C9A45C]/20 pt-4">
            <RequiredNote />
            <div className="flex gap-2">
              <SecondaryButton type="button" onClick={() => setModalOpen(false)}>
                Hủy
              </SecondaryButton>
              <PrimaryButton
                type="submit"
                saving={savingAccount}
                icon={<UserCheck className="h-4 w-4" />}
              >
                {isEdit ? 'Lưu thay đổi' : 'Tạo tài khoản'}
              </PrimaryButton>
            </div>
          </div>
        </HeritageForm>
      </ModalDialog>
    </div>
  );
};
