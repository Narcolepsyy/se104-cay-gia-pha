import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { guardUnsaved, registerUnsavedPrompt } from '../../utils/unsaved';
import { FEEDBACK_STYLES, FeedbackBanner } from './Primitives';
import { Button, CancelButton, CloseButton, DangerButton, RetryButton } from './actions';

/**
 * Hộp thoại dùng chung. X ở góc trên phải; nội dung tự đặt nút Hủy hoặc Đóng ở góc dưới phải.
 * Đóng bằng cách nào cũng hỏi lại khi form bên trong có dữ liệu chưa lưu.
 */
export const ModalDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, ...panel }) =>
  open ? createPortal(<DialogPanel {...panel} />, document.body) : null;

const DialogPanel: React.FC<Omit<React.ComponentProps<typeof ModalDialog>, 'open'>> = ({
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = () => guardUnsaved(onClose, panel.current);
  useFocusTrap(panel, close);

  return (
    <div
      ref={panel}
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 text-strong"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="fixed inset-0 bg-black/60" onClick={close} />
      <div
        className={`app-panel animate-unfurl relative z-10 flex max-h-[94vh] w-full flex-col rounded-panel border border-line ${maxWidthClass}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <h3 id={titleId} className="text-lg font-bold text-strong">
              {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-sm text-normal">{subtitle}</p>}
          </div>
          <CloseButton onClick={close} />
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

/** Bảng trượt vào từ mép phải; bấm ra ngoài, nút Đóng hoặc Esc để đóng. */
export const SideDrawer: React.FC<{
  label: string;
  onClose: () => void;
  header: React.ReactNode;
  children: React.ReactNode;
}> = ({ label, onClose, header, children }) => {
  const panel = useRef<HTMLElement>(null);
  useFocusTrap(panel, onClose);

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/60" onClick={onClose} />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="app-panel animate-slide-in relative z-10 flex h-full w-full max-w-lg flex-col border-l border-line"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
          {header}
          <CloseButton data-autofocus="" onClick={onClose} />
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>
  );
};

const FEEDBACK_TITLES = { success: 'Thành công', error: 'Chưa thực hiện được', info: 'Lưu ý' };

/** Báo kết quả của việc vừa làm. Con trỏ ở nút Đóng nên Enter hoặc Esc là tắt, rồi về chỗ đang nhập. */
export const FeedbackDialog: React.FC<{
  type: keyof typeof FEEDBACK_STYLES;
  message: string;
  onClose: () => void;
  onRetry?: () => void;
}> = (props) => createPortal(<FeedbackPanel {...props} />, document.body);

const FeedbackPanel: React.FC<React.ComponentProps<typeof FeedbackDialog>> = ({
  type,
  message,
  onClose,
  onRetry,
}) => {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const messageId = useId();
  const { icon: Icon, tone } = FEEDBACK_STYLES[type];
  useFocusTrap(panel, onClose);

  return (
    <div
      ref={panel}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      className="no-print fixed inset-0 z-[60] flex items-center justify-center p-4 text-strong"
    >
      <div className="fixed inset-0 bg-black/60" onClick={onClose} />
      <div className="app-panel animate-unfurl relative z-10 w-full max-w-md rounded-panel border border-line px-6 py-5">
        <div className="flex items-start gap-4">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border ${tone}`}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 id={titleId} className="text-lg font-bold">
              {FEEDBACK_TITLES[type]}
            </h3>
            <p
              id={messageId}
              className="mt-1 max-h-[50vh] overflow-y-auto text-sm leading-relaxed text-normal [overflow-wrap:anywhere]"
            >
              {message}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <CloseButton data-autofocus="" onClick={onClose} />
          {onRetry && (
            <RetryButton
              onClick={() => {
                onClose();
                onRetry();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

/** Lỗi tải dữ liệu: báo bằng hộp, đóng hộp rồi thì còn một dải trên trang để thử lại. */
export const LoadErrorNotice: React.FC<{ message: string; onRetry: () => void }> = ({
  message,
  onRetry,
}) => {
  const [closed, setClosed] = useState(false);
  return closed ? (
    <FeedbackBanner type="error" message={message} onRetry={onRetry} />
  ) : (
    <FeedbackDialog
      type="error"
      message={message}
      onRetry={onRetry}
      onClose={() => setClosed(true)}
    />
  );
};

/** Hỏi lại trước một việc khó lấy lại. Con trỏ đặt ở nút an toàn, `confirm` là nút làm thật. */
export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: React.ReactNode;
  cancelLabel?: string;
  confirm: React.ReactNode;
  onClose: () => void;
}> = ({ open, title, message, cancelLabel, confirm, onClose }) => (
  <ModalDialog open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
    <div className="space-y-5">
      <div className="space-y-3 text-sm leading-relaxed text-normal">{message}</div>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <CancelButton data-autofocus="" onClick={onClose}>
          {cancelLabel}
        </CancelButton>
        {confirm}
      </div>
    </div>
  </ModalDialog>
);

/** Bấm là hỏi lại trong hộp thoại, nói rõ xóa cái gì (`what`) và hậu quả (`consequence`). */
export const DeleteButton: React.FC<
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
    what: string;
    consequence: string;
    iconOnly?: boolean;
    onConfirm: () => void;
  }
> = ({ what, consequence, iconOnly = false, onConfirm, ...props }) => {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button
        title={`Xóa ${what}`}
        aria-label={`Xóa ${what}`}
        {...props}
        onClick={() => setAsking(true)}
        tone="dangerQuiet"
        iconOnly={iconOnly}
        icon={<Trash2 className="h-4 w-4 shrink-0" />}
      >
        Xóa
      </Button>
      <ConfirmDialog
        open={asking}
        title={`Xóa ${what}?`}
        message={consequence}
        confirm={
          <DangerButton
            icon={<Trash2 className="h-4 w-4" />}
            onClick={() => {
              setAsking(false);
              onConfirm();
            }}
          >
            Xóa
          </DangerButton>
        }
        onClose={() => setAsking(false)}
      />
    </>
  );
};

/** Hỏi lại khi sắp rời một form còn dữ liệu chưa lưu; đặt một lần ở gốc ứng dụng. */
export const UnsavedDialog: React.FC = () => {
  const [leave, setLeave] = useState<(() => void) | null>(null);

  useEffect(() => {
    registerUnsavedPrompt((next) => setLeave(() => next));
    return () => registerUnsavedPrompt(null);
  }, []);

  return (
    <ConfirmDialog
      open={leave !== null}
      title="Bỏ thông tin chưa lưu?"
      message="Bạn đã nhập thông tin nhưng chưa bấm Lưu. Nếu rời đi bây giờ, phần vừa nhập sẽ mất."
      cancelLabel="Ở lại"
      confirm={
        <DangerButton
          onClick={() => {
            setLeave(null);
            leave?.();
          }}
        >
          Rời đi, không lưu
        </DangerButton>
      }
      onClose={() => setLeave(null)}
    />
  );
};
