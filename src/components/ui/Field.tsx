import React, { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { UnsavedTracker } from '../../hooks/useUnsaved';
import { groupDigits } from '../../utils/format';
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

/**
 * Form không dùng bong bóng của trình duyệt; khi có lỗi thì con trỏ nhảy vào ô sai đầu tiên.
 * `unsaved` theo dõi nội dung đang nhập để hỏi lại khi rời form mà chưa lưu; form lọc, đăng nhập thì bỏ trống.
 */
export const HeritageForm: React.FC<
  React.FormHTMLAttributes<HTMLFormElement> & {
    errors: FieldErrors;
    unsaved?: UnsavedTracker<HTMLFormElement>;
  }
> = ({ errors, unsaved, children, ...props }) => {
  const ownRef = useRef<HTMLFormElement>(null);
  const ref = unsaved?.ref ?? ownRef;
  useEffect(() => {
    if (Object.keys(errors).length === 0) return;
    ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors, ref]);
  return (
    <form {...props} {...unsaved?.props} ref={ref} noValidate>
      {children}
    </form>
  );
};

/** Ô số tiền: vừa gõ vừa tách hàng nghìn, `value` vẫn chỉ gồm chữ số. */
export const MoneyInput: React.FC<
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
    value: string;
    onChange: (digits: string) => void;
  }
> = ({ value, onChange, className = '', ...props }) => {
  const input = useRef<HTMLInputElement>(null);
  const digitsAfterCaret = useRef<number | null>(null);
  const shown = groupDigits(value);

  // Dấu chấm thêm vào làm con trỏ lệch chỗ; giữ nguyên số chữ số đứng sau con trỏ
  useLayoutEffect(() => {
    if (digitsAfterCaret.current === null || !input.current) return;
    let position = shown.length;
    let remaining = digitsAfterCaret.current;
    while (position > 0 && remaining > 0) {
      position -= 1;
      if (shown[position] !== '.') remaining -= 1;
    }
    input.current.setSelectionRange(position, position);
    digitsAfterCaret.current = null;
  });

  return (
    <input
      {...props}
      ref={input}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={shown}
      onChange={(event) => {
        const field = event.target;
        const caret = field.selectionStart ?? field.value.length;
        digitsAfterCaret.current = field.value.slice(caret).replace(/\D/g, '').length;
        onChange(field.value.replace(/\D/g, ''));
      }}
      className={`heritage-input tabular-nums ${className}`}
    />
  );
};
