import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Phiếu in riêng: chỉ hiện trên giấy và thay cho toàn bộ màn hình đang mở.
 * Đặt ngoài khung ứng dụng nên không bị vùng cuộn hay hộp thoại cắt mất dòng.
 */
export const PrintSheet: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    document.body.classList.add('printing-sheet');
    return () => document.body.classList.remove('printing-sheet');
  }, []);
  return createPortal(
    <section className="print-sheet hidden print:block">{children}</section>,
    document.body
  );
};
