import React, { useEffect, useState } from 'react';
import { registerNotice, type Notice } from '../../utils/feedback';
import { CloseButton } from './actions';
import { FeedbackDialog } from './Dialog';
import { FEEDBACK_STYLES } from './Primitives';

const TOAST_MS = 5000;

/** Thông báo đặt ở gốc ứng dụng, còn hiện sau khi hộp thoại hoặc trang gọi nó đã đóng. */
export const AppNotice: React.FC = () => {
  const [notice, setNotice] = useState<Notice | null>(null);
  const close = () => setNotice(null);

  useEffect(() => {
    registerNotice(setNotice);
    return () => registerNotice(null);
  }, []);

  useEffect(() => {
    if (notice?.kind !== 'toast') return;
    const timer = window.setTimeout(close, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!notice) return null;
  if (notice.kind === 'box') {
    return <FeedbackDialog type="success" message={notice.message} onClose={close} />;
  }
  const { icon: Icon, tone } = FEEDBACK_STYLES.success;
  return (
    <div
      role="status"
      className={`no-print animate-seal-in fixed bottom-20 right-4 z-[80] flex w-[calc(100%-2rem)] max-w-sm items-center gap-2.5 rounded-panel border px-3.5 py-3 text-sm font-medium shadow-lg lg:bottom-5 lg:right-5 ${tone}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 leading-snug">{notice.message}</span>
      <CloseButton onClick={close} />
    </div>
  );
};
