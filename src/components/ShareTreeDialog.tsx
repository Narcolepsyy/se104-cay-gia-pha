import React, { useCallback, useEffect, useState } from 'react';
import { Link2, UserPlus } from 'lucide-react';
import { useUnsaved } from '../hooks/useUnsaved';
import {
  inviteApi,
  listSharesApi,
  removeShareApi,
  setMyMemberApi,
  updateShareApi,
} from '../services/shareApi';
import { updateTreeApi } from '../services/treeApi';
import { useGenealogy } from '../store/GenealogyContext';
import type { CayGiaPha, ChiaSeCay, QuyenChiaSe } from '../types/models';
import { showToast } from '../utils/feedback';
import { pathOfScreen } from '../utils/screens';
import { collectErrors, requireText, type FieldErrors } from '../utils/validate';
import { DeleteButton, FeedbackDialog, ModalDialog } from './ui/Dialog';
import { Field, HeritageForm } from './ui/Field';
import { FeedbackBanner, FieldGroup, StatusBadge } from './ui/Primitives';
import { CloseButton, PrimaryButton, SecondaryButton } from './ui/actions';

const QUYEN_OPTIONS: Array<[QuyenChiaSe, string]> = [
  ['Xem', 'Chỉ xem'],
  ['Sửa', 'Xem và sửa'],
];

/** Chủ cây mời người khác, đổi quyền, và bật hoặc tắt công khai (YC10). */
export const ShareTreeDialog: React.FC<{ tree: CayGiaPha; onClose: () => void }> = ({
  tree,
  onClose,
}) => {
  const { db, refreshDatabase } = useGenealogy();
  const [shares, setShares] = useState<ChiaSeCay[] | null>(null);
  const [username, setUsername] = useState('');
  const [quyen, setQuyen] = useState<QuyenChiaSe>('Xem');
  const [memberId, setMemberId] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unsaved = useUnsaved<HTMLFormElement>([username, quyen, memberId]);
  const treeId = tree.maCayGiaPha;

  const loadShares = useCallback(async () => {
    const res = await listSharesApi(treeId);
    if (res.ok && res.data) setShares(res.data);
    else setFailure(res.message);
  }, [treeId]);
  useEffect(() => void loadShares(), [loadShares]);

  const memberOptions = db.thanhVien
    .filter((m) => m.maCayGiaPha === treeId)
    .map((m) => (
      <option key={m.maThanhVien} value={m.maThanhVien}>
        {m.hoTen} (Đời {m.doi}, {m.maThanhVien})
      </option>
    ));

  /** Lưu ngay khi đổi; lỗi thì báo ở đầu hộp và danh sách trở về như trước. */
  const save = async (action: () => Promise<{ ok: boolean; message: string }>, done?: string) => {
    if (busy) return false;
    setBusy(true);
    setFailure(null);
    try {
      const res = await action();
      if (!res.ok) setFailure(res.message);
      else if (done) showToast(done);
      return res.ok;
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problems = collectErrors({ tenDangNhap: requireText(username, 'tên đăng nhập') });
    setErrors(problems);
    setFailure(null);
    if (Object.keys(problems).length > 0) return;
    setBusy(true);
    try {
      const res = await inviteApi(treeId, {
        tenDangNhap: username.trim(),
        quyen,
        maThanhVien: memberId || null,
      });
      if (!res.ok) {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        else setFailure(res.message);
        return;
      }
      setUsername('');
      setQuyen('Xem');
      setMemberId('');
      unsaved.settle();
      setSuccess(`${res.message} Người đó bấm Đồng ý thì mới thấy cây.`);
      await loadShares();
    } finally {
      setBusy(false);
    }
  };

  const changeShare = async (
    share: ChiaSeCay,
    input: { quyen?: QuyenChiaSe; maThanhVien?: string | null }
  ) => {
    await save(() => updateShareApi(treeId, share.tenDangNhap, input), 'Đã lưu thay đổi.');
    await loadShares();
  };

  const togglePublic = async (congKhai: boolean) => {
    const { tenCayGiaPha, loaiCay, moTaLoiBat } = tree;
    const ok = await save(
      () => updateTreeApi(treeId, { tenCayGiaPha, loaiCay, moTaLoiBat, congKhai }),
      congKhai ? 'Cây đã công khai.' : 'Cây đã trở lại riêng tư.'
    );
    if (ok) await refreshDatabase();
  };

  const copyLink = async () => {
    const link = `${window.location.origin}${pathOfScreen('dashboard')}?cay=${encodeURIComponent(treeId)}`;
    try {
      await navigator.clipboard.writeText(link);
      showToast('Đã chép liên kết của cây.');
    } catch {
      setFailure(`Trình duyệt không cho chép. Liên kết của cây: ${link}`);
    }
  };

  return (
    <ModalDialog
      open
      onClose={onClose}
      title="Chia sẻ cây"
      subtitle={tree.tenCayGiaPha}
      maxWidthClass="max-w-2xl"
    >
      {success && (
        <FeedbackDialog type="success" message={success} onClose={() => setSuccess(null)} />
      )}
      {failure && (
        <FeedbackBanner type="error" message={failure} onClose={() => setFailure(null)} />
      )}

      <div className="space-y-5">
        <HeritageForm errors={errors} unsaved={unsaved} onSubmit={handleInvite}>
          <FieldGroup title="Mời người khác" className="mt-3 space-y-4">
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <Field label="Tên đăng nhập" required error={errors.tenDangNhap}>
                <input
                  type="text"
                  maxLength={50}
                  autoComplete="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="heritage-input"
                />
              </Field>
              <Field label="Quyền" required error={errors.quyen}>
                <select
                  value={quyen}
                  onChange={(e) => setQuyen(e.target.value as QuyenChiaSe)}
                  className="heritage-input"
                >
                  {QUYEN_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Người này là ai trong cây" error={errors.maThanhVien}>
              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                className="heritage-input"
              >
                <option value="">Không có trong cây</option>
                {memberOptions}
              </select>
            </Field>
            <div className="flex justify-end">
              <PrimaryButton type="submit" disabled={busy} icon={<UserPlus className="h-4 w-4" />}>
                Gửi lời mời
              </PrimaryButton>
            </div>
          </FieldGroup>
        </HeritageForm>

        <FieldGroup title="Người được mời" className="mt-3">
          {shares === null ? (
            <p className="text-sm text-muted">Đang tải...</p>
          ) : shares.length === 0 ? (
            <p className="text-sm text-muted">Chưa mời ai.</p>
          ) : (
            <ul className="divide-y divide-line">
              {shares.map((share) => (
                <li
                  key={share.tenDangNhap}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0"
                >
                  <div className="min-w-0 flex-1 basis-36">
                    <div className="font-semibold text-strong [overflow-wrap:anywhere]">
                      {share.hoTenHienThi}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted">
                      <span>{share.tenDangNhap}</span>
                      {share.trangThai === 'Chờ đồng ý' && (
                        <StatusBadge variant="warning">Chờ đồng ý</StatusBadge>
                      )}
                    </div>
                  </div>
                  <select
                    aria-label={`${share.hoTenHienThi} là ai trong cây`}
                    value={share.maThanhVien ?? ''}
                    disabled={busy}
                    onChange={(e) =>
                      void changeShare(share, { maThanhVien: e.target.value || null })
                    }
                    className="heritage-input !w-44"
                  >
                    <option value="">Không có trong cây</option>
                    {memberOptions}
                  </select>
                  <select
                    aria-label={`Quyền của ${share.hoTenHienThi}`}
                    value={share.quyen}
                    disabled={busy}
                    onChange={(e) =>
                      void changeShare(share, { quyen: e.target.value as QuyenChiaSe })
                    }
                    className="heritage-input !w-36"
                  >
                    {QUYEN_OPTIONS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <DeleteButton
                    iconOnly
                    what={`${share.hoTenHienThi} khỏi cây`}
                    consequence="Người này không còn xem được cây. Bạn có thể mời lại sau."
                    onConfirm={() =>
                      void save(
                        () => removeShareApi(treeId, share.tenDangNhap),
                        'Đã xóa khỏi danh sách.'
                      ).then(loadShares)
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </FieldGroup>

        <FieldGroup title="Cây của bạn" className="mt-3 space-y-4">
          <Field label="Bạn là ai trong cây">
            <select
              value={tree.toiLa ?? ''}
              disabled={busy}
              onChange={(e) =>
                void save(
                  () => setMyMemberApi(treeId, e.target.value || null),
                  'Đã lưu thay đổi.'
                ).then((ok) => (ok ? refreshDatabase() : undefined))
              }
              className="heritage-input"
            >
              <option value="">Chưa chọn</option>
              {memberOptions}
            </select>
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={tree.congKhai}
                disabled={busy}
                onChange={(e) => void togglePublic(e.target.checked)}
                className="mt-1 h-4 w-4 accent-action-fill"
              />
              <span>
                <span className="font-semibold text-strong">Công khai</span>
                <span className="block text-muted">
                  Ai cũng xem được phả đồ, trừ địa chỉ và ngày sinh của người còn sống.
                </span>
              </span>
            </label>
            <SecondaryButton icon={<Link2 className="h-4 w-4" />} onClick={() => void copyLink()}>
              Chép liên kết
            </SecondaryButton>
          </div>
        </FieldGroup>

        <div className="flex justify-end border-t border-line pt-4">
          <CloseButton onClick={onClose} />
        </div>
      </div>
    </ModalDialog>
  );
};
