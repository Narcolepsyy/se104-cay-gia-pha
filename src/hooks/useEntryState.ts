import { useEffect, useState } from 'react';
import { useGenealogy } from '../store/GenealogyContext';
import { readEntryState, writeEntryState } from '../utils/historyState';

/**
 * Như useState, nhưng nhớ theo mục lịch sử của trình duyệt: rời màn hình rồi bấm Quay lại
 * thì bộ lọc còn nguyên, còn mở từ menu thì bắt đầu lại. Mỗi tài khoản nhớ riêng.
 */
export function useEntryState<T>(name: string, initial: T) {
  const { currentUser } = useGenealogy();
  const key = `${currentUser?.tenDangNhap}:${name}`;
  const [value, setValue] = useState<T>(() => readEntryState<T>(key) ?? initial);
  useEffect(() => writeEntryState(key, value), [key, value]);
  return [value, setValue] as const;
}
