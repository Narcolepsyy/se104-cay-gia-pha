import { useEffect, useRef, useState } from 'react';
import {
  searchMembers,
  type MemberSearchData,
  type MemberSearchParams,
} from '../api/members';

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

interface State {
  data: MemberSearchData | null;
  loading: boolean;
  error: string | null;
}

/**
 * Gọi API tra cứu mỗi khi tham số đổi. Hủy yêu cầu cũ (AbortController) để
 * kết quả cũ không ghi đè kết quả mới. Từ khóa nên được debounce ở nơi gọi.
 */
export function useMemberSearch(treeId: string | undefined, params: MemberSearchParams) {
  const [state, setState] = useState<State>({ data: null, loading: true, error: null });
  const [reloadKey, setReloadKey] = useState(0);
  const paramsKey = JSON.stringify(params);
  const latestParams = useRef(params);
  latestParams.current = params;

  useEffect(() => {
    if (!treeId) return;
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));

    searchMembers(treeId, latestParams.current, controller.signal)
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setState((s) => ({
          ...s,
          loading: false,
          error: err instanceof Error ? err.message : 'Không thể tra cứu thành viên',
        }));
      });

    return () => controller.abort();
  }, [treeId, paramsKey, reloadKey]);

  return { ...state, reload: () => setReloadKey((k) => k + 1) };
}
