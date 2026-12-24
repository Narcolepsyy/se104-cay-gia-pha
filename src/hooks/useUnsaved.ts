import { useEffect, useMemo, useRef } from 'react';
import { registerForm } from '../utils/unsaved';

export interface UnsavedTracker<T extends HTMLElement> {
  ref: React.RefObject<T | null>;
  /** Gắn vào phần tử bao ngoài các ô nhập. */
  props: {
    onInputCapture: () => void;
    onClickCapture: (event: React.MouseEvent) => void;
  };
  /** Gọi sau khi lưu, hoặc khi chính ứng dụng điền dữ liệu mới vào form. */
  settle: () => void;
}

/**
 * Theo dõi form có chữ chưa lưu hay không. Mốc so sánh chạy theo `values` cho tới khi người dùng
 * gõ hoặc bấm trong form, nên giá trị ứng dụng tự điền không bị tính là thay đổi.
 */
export function useUnsaved<T extends HTMLElement>(values: unknown): UnsavedTracker<T> {
  const ref = useRef<T>(null);
  const current = JSON.stringify(values);
  const latest = useRef(current);
  const saved = useRef(current);
  const touched = useRef(false);

  useEffect(() => {
    latest.current = current;
    if (!touched.current) saved.current = current;
  }, [current]);

  const tracker = useMemo(() => {
    const touch = () => {
      touched.current = true;
    };
    return {
      ref,
      props: {
        onInputCapture: touch,
        onClickCapture: (event: React.MouseEvent) => {
          if ((event.target as Element).closest('button')) touch();
        },
      },
      settle: () => {
        touched.current = false;
        saved.current = latest.current;
      },
    };
  }, []);

  useEffect(
    () =>
      registerForm({
        element: () => ref.current,
        isDirty: () => touched.current && latest.current !== saved.current,
        settle: tracker.settle,
      }),
    [tracker]
  );

  return tracker;
}
