import React, { useState } from 'react';
import { useUnsaved } from '../../hooks/useUnsaved';
import { useGenealogy } from '../../store/GenealogyContext';
import { showToast } from '../../utils/feedback';
import { checkNewPassword, collectErrors, type FieldErrors } from '../../utils/validate';
import { FormActions } from '../ui/actions';
import { ModalDialog } from '../ui/Dialog';
import { Field, HeritageForm } from '../ui/Field';
import { FeedbackBanner } from '../ui/Primitives';

export const PasswordDialog: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { currentUser } = useGenealogy();
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Đổi mật khẩu"
      subtitle={`Tài khoản đang đăng nhập: ${currentUser?.tenDangNhap ?? ''}`}
      maxWidthClass="max-w-md"
    >
      <PasswordForm onDone={onClose} />
    </ModalDialog>
  );
};

const PasswordForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { changePassword } = useGenealogy();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const unsaved = useUnsaved<HTMLFormElement>([currentPassword, newPassword, confirmPassword]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const problems = collectErrors({
      matKhauCu: currentPassword ? undefined : 'Vui lòng nhập mật khẩu hiện tại.',
      matKhauMoi: checkNewPassword(newPassword),
      xacNhan: newPassword === confirmPassword ? undefined : 'Mật khẩu nhập lại không khớp.',
    });
    setErrors(problems);
    setFailure(null);
    if (Object.keys(problems).length > 0) return;
    setSaving(true);
    try {
      const res = await changePassword(currentPassword, newPassword);
      if (res.ok) {
        showToast(res.message);
        onDone();
        return;
      }
      // Sai ở ô nào thì báo ngay dưới ô đó, chỉ lỗi chung mới hiện dải ở đầu form
      if (res.fieldErrors) setErrors(res.fieldErrors);
      else setFailure(res.message);
    } finally {
      setSaving(false);
    }
  };

  const passwordInput = (value: string, onChange: (v: string) => void, autoComplete: string) => (
    <input
      type="password"
      maxLength={72}
      autoComplete={autoComplete}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="heritage-input"
    />
  );

  return (
    <HeritageForm errors={errors} unsaved={unsaved} onSubmit={handleSubmit} className="space-y-4">
      {failure && (
        <FeedbackBanner type="error" message={failure} onClose={() => setFailure(null)} />
      )}
      <Field label="Mật khẩu hiện tại" required error={errors.matKhauCu}>
        {passwordInput(currentPassword, setCurrentPassword, 'current-password')}
      </Field>
      <Field label="Mật khẩu mới" required error={errors.matKhauMoi} hint="Ít nhất 6 ký tự.">
        {passwordInput(newPassword, setNewPassword, 'new-password')}
      </Field>
      <Field label="Nhập lại mật khẩu mới" required error={errors.xacNhan}>
        {passwordInput(confirmPassword, setConfirmPassword, 'new-password')}
      </Field>
      <FormActions onCancel={onDone} saving={saving} />
    </HeritageForm>
  );
};
