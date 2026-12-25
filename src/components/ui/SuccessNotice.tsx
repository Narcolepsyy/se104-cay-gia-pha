import React, { useEffect, useState } from 'react';
import { registerSuccessNotice } from '../../utils/feedback';
import { FeedbackDialog } from './Dialog';

/** Hộp báo thành công đặt ở gốc ứng dụng, còn hiện sau khi hộp thoại hoặc trang đã đóng. */
export const SuccessNotice: React.FC = () => {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    registerSuccessNotice(setMessage);
    return () => registerSuccessNotice(null);
  }, []);

  if (!message) return null;
  return <FeedbackDialog type="success" message={message} onClose={() => setMessage(null)} />;
};
