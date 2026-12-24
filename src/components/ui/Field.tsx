import React, { useEffect, useId, useRef } from 'react';
import type { FieldErrors } from '../../utils/validate';

export const RequiredMark: React.FC = () => (
  <span className="required-mark" aria-hidden="true">
    {' '}
    *
  </span>
);

export const RequiredNote: React.FC<{ className?: string }> = ({ className = '' }) => (
  <p className={`field-hint no-print ${className}`}>
    <span className="required-mark">*</span> bắt buộc nhập
  </p>
);

/** Nhãn, ô nhập, chú thích và dòng lỗi đỏ ngay dưới ô. Ô nhập là phần tử con duy nhất. */
export const Field: React.FC<{
  label: React.ReactNode;
  required?: boolean;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactElement<React.InputHTMLAttributes<HTMLElement>>;
}> = ({ label, required = false, error, hint, className, children }) => {
  const generatedId = useId();
  const id = children.props.id ?? generatedId;
  const noteId = `${id}-note`;
  return (
    <div className={className}>
      <label className="heritage-label" htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </label>
      {React.cloneElement(children, {
        id,
        'aria-required': required || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? noteId : undefined,
      })}
      {error ? (
        <p id={noteId} className="field-error" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={noteId} className="field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
};

/** Form không dùng bong bóng của trình duyệt; khi có lỗi thì con trỏ nhảy vào ô sai đầu tiên. */
export const HeritageForm: React.FC<
  React.FormHTMLAttributes<HTMLFormElement> & { errors: FieldErrors }
> = ({ errors, children, ...props }) => {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (Object.keys(errors).length === 0) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);
  return (
    <form {...props} ref={form} noValidate>
      {children}
    </form>
  );
};
