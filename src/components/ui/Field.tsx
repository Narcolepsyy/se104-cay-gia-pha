import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { UnsavedTracker } from '../../hooks/useUnsaved';
import {
  displayMoney,
  editMoney,
  isMoneyProblem,
  moneyProblem,
  parseMoney,
  type MoneyText,
} from '../../utils/typedMoney';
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

/**
 * Ô số tiền kèm nhãn: vừa gõ vừa tách hàng nghìn. `onChange` trả về chuỗi chữ số; khi chữ trong ô chưa phải
 * số tiền đúng thì trả về nguyên chữ đó, ô tự báo lỗi và form chặn lưu bằng checkMoney.
 */
export const MoneyField: React.FC<
  Omit<React.ComponentProps<typeof Field>, 'children'> & {
    value: string;
    onChange: (value: string) => void;
    inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  }
> = ({ value, onChange, inputProps, error, ...field }) => {
  const input = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState<{ text: string; caret: number | null }>(() => ({
    text: displayMoney(value),
    caret: null,
  }));
  const [rejected, setRejected] = useState<string>();
  const lastSent = useRef(value);
  const selection = useRef({ start: 0, end: 0 });
  // Ô tự viết lại chữ nên trình duyệt không hoàn tác được; giữ riêng các bước đã sửa
  const undone = useRef<MoneyText[]>([]);
  const done = useRef<MoneyText[]>([]);

  // Số tiền đổi từ bên ngoài (định mức điền sẵn, mở phiếu để sửa, xóa trắng form) thì ô mới vẽ lại
  useEffect(() => {
    if (value === lastSent.current) return;
    lastSent.current = value;
    done.current = [];
    undone.current = [];
    setShown({ text: displayMoney(value), caret: null });
    setRejected(undefined);
  }, [value]);

  useEffect(() => setRejected(undefined), [error]);

  useLayoutEffect(() => {
    if (shown.caret !== null) input.current?.setSelectionRange(shown.caret, shown.caret);
  }, [shown]);

  const show = ({ text, caret }: MoneyText) => {
    setShown({ text, caret });
    lastSent.current = parseMoney(text) ?? text;
    onChange(lastSent.current);
  };

  const step = (from: MoneyText[], to: MoneyText[]) => {
    const target = from.pop();
    if (!target) return;
    to.push({ text: shown.text, caret: input.current?.selectionStart ?? shown.text.length });
    setRejected(undefined);
    show(target);
  };
  const undo = () => step(done.current, undone.current);
  const redo = () => step(undone.current, done.current);
  const history = useRef({ undo, redo });
  history.current = { undo, redo };

  useEffect(() => {
    const field = input.current;
    const beforeInput = (event: InputEvent) => {
      const { selectionStart, selectionEnd, value: text } = event.target as HTMLInputElement;
      selection.current = { start: selectionStart ?? 0, end: selectionEnd ?? text.length };
      if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return;
      event.preventDefault();
      if (event.inputType === 'historyUndo') history.current.undo();
      else history.current.redo();
    };
    field?.addEventListener('beforeinput', beforeInput);
    return () => field?.removeEventListener('beforeinput', beforeInput);
  }, []);

  const handleType = (typed: HTMLInputElement) => {
    const edited = editMoney(
      shown.text,
      selection.current,
      typed.value,
      typed.selectionStart ?? typed.value.length
    );
    setRejected(edited.rejected);
    if (edited.text !== shown.text) {
      done.current.push({ text: shown.text, caret: selection.current.end });
      undone.current = [];
    }
    show(edited);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    if (key === 'y' || event.shiftKey) redo();
    else undo();
  };

  return (
    <Field
      {...field}
      error={
        moneyProblem(shown.text) ??
        (rejected && `Đã bỏ qua “${rejected}”: số tiền chỉ nhận chữ số.`) ??
        (isMoneyProblem(error) ? undefined : error)
      }
    >
      <input
        {...inputProps}
        ref={input}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={shown.text}
        onChange={(event) => handleType(event.target)}
        onKeyDown={handleKeyDown}
        onBlur={() => setShown({ text: displayMoney(shown.text), caret: null })}
        className="heritage-input font-semibold tabular-nums"
      />
    </Field>
  );
};
