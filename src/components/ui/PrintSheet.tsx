import React from 'react';
import { createPortal } from 'react-dom';

/**
 * Bản in riêng: chỉ hiện trên giấy và thay cho toàn bộ màn hình đang mở.
 * Tiêu đề và các dòng `criteria` (tên cây, khoảng thời gian) nằm trong phần đầu của một bảng bao ngoài
 * nên được lặp lại ở đầu mọi trang; bảng dữ liệu bên trong tự lặp lại hàng tên cột.
 */
export const PrintSheet: React.FC<{
  title: string;
  subtitle?: string;
  criteria?: string[];
  children: React.ReactNode;
}> = ({ title, subtitle, criteria = [], children }) =>
  createPortal(
    <section className="print-sheet hidden print:block">
      <table className="print-page">
        <thead>
          <tr>
            <th>
              <div className="print-title">{title}</div>
              {subtitle && <div className="print-subtitle">{subtitle}</div>}
              {criteria.map((line) => (
                <div key={line} className="print-criteria">
                  {line}
                </div>
              ))}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{children}</td>
          </tr>
        </tbody>
      </table>
    </section>,
    document.body
  );
