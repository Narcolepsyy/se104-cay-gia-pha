import type { ActionResult } from '../types/models';

const TOKEN_STORAGE_KEY = 'qlcgp_auth_token';

const API_BASE_URL = (
  ((import.meta as unknown as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL) ?? '/api'
).replace(/\/+$/, '');

export interface ApiToastEvent {
  id: string;
  type: 'error' | 'warning' | 'success' | 'info';
  title?: string;
  message: string;
  status?: number;
}

type ToastListener = (toast: ApiToastEvent) => void;
const toastListeners = new Set<ToastListener>();

export function subscribeApiToasts(listener: ToastListener): () => void {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}

let toastSeq = 0;

export function emitApiToast(toast: Omit<ApiToastEvent, 'id'>): void {
  const event: ApiToastEvent = {
    ...toast,
    id: `toast-${Date.now()}-${++toastSeq}`,
  };
  for (const listener of toastListeners) {
    listener(event);
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function getAuthToken(): string | null {
  try {
    return (
      localStorage.getItem(TOKEN_STORAGE_KEY) ??
      sessionStorage.getItem(TOKEN_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

export function isTokenRemembered(): boolean {
  try {
    if (localStorage.getItem(TOKEN_STORAGE_KEY)) return true;
    if (sessionStorage.getItem(TOKEN_STORAGE_KEY)) return false;
  } catch {
    // ignore storage errors
  }
  return true;
}

export function setAuthToken(token: string, remember = true): void {
  try {
    if (remember) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAuthToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export interface ApiRequestOptions extends RequestInit {
  silent?: boolean;
  skipAuthRefresh?: boolean;
}

export interface ApiRequestResult<T> extends ActionResult<T> {
  status: number;
  aborted?: boolean;
}

function getErrorTitle(status: number): string {
  if (status === 0) return 'Mất kết nối máy chủ';
  if (status === 401) return 'Phiên đăng nhập hết hạn';
  if (status === 403) return 'Không đủ quyền truy cập';
  if (status === 404) return 'Không tìm thấy dữ liệu';
  if (status === 409) return 'Xung đột dữ liệu';
  if (status >= 500) return 'Lỗi máy chủ API';
  return 'Thao tác không thành công';
}

let pendingRefresh: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (pendingRefresh) return pendingRefresh;
  const currentToken = getAuthToken();
  if (!currentToken) return false;

  pendingRefresh = (async () => {
    const remembered = isTokenRemembered();
    const res = await apiRequest<{ token: string }>('/auth/refresh', {
      method: 'POST',
      silent: true,
      skipAuthRefresh: true,
    });
    if (res.ok && res.data?.token) {
      setAuthToken(res.data.token, remembered);
      return true;
    }
    return false;
  })().finally(() => {
    pendingRefresh = null;
  });

  return pendingRefresh;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiRequestResult<T>> {
  const { silent = false, skipAuthRefresh = false, ...fetchOptions } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const token = getAuthToken();

  const headers = new Headers(fetchOptions.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (
    fetchOptions.body &&
    !headers.has('Content-Type') &&
    !(fetchOptions.body instanceof FormData)
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const isAuthEndpoint =
    normalizedPath.startsWith('/auth/login') ||
    normalizedPath.startsWith('/auth/guest') ||
    normalizedPath.startsWith('/auth/refresh');

  try {
    const res = await fetch(url, { ...fetchOptions, headers });
    let json: Partial<ActionResult<T>> | null = null;
    try {
      json = (await res.json()) as Partial<ActionResult<T>>;
    } catch {
      json = null;
    }

    if (res.status === 401 && !isAuthEndpoint && token) {
      if (!skipAuthRefresh) {
        const refreshed = await refreshSession();
        if (refreshed) {
          return apiRequest<T>(path, { ...options, skipAuthRefresh: true });
        }
      }
      clearAuthToken();
      if (!silent) {
        emitApiToast({
          type: 'error',
          status: 401,
          title: getErrorTitle(401),
          message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        });
      }
      unauthorizedHandler?.();
      return {
        ok: false,
        message: json?.message ?? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        status: 401,
      };
    }

    const result: ApiRequestResult<T> =
      json && typeof json.ok === 'boolean'
        ? {
            ok: json.ok,
            message:
              json.message ??
              (json.ok ? 'Thành công.' : `Yêu cầu thất bại (HTTP ${res.status}).`),
            data: json.data,
            status: res.status,
          }
        : !res.ok
          ? {
              ok: false,
              message: `Lỗi máy chủ API (HTTP ${res.status}).`,
              status: res.status,
            }
          : {
              ok: true,
              message: 'Thành công.',
              data: (json as T) ?? undefined,
              status: res.status,
            };

    if (!result.ok && !silent) {
      emitApiToast({
        type: 'error',
        status: result.status,
        title: getErrorTitle(result.status),
        message: result.message,
      });
    }

    return result;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        message: 'Yêu cầu đã bị hủy.',
        status: 0,
        aborted: true,
      };
    }
    const networkMsg =
      'Không thể kết nối máy chủ API. Vui lòng kiểm tra backend đang chạy tại cổng 4000.';
    if (!silent) {
      emitApiToast({
        type: 'error',
        status: 0,
        title: getErrorTitle(0),
        message: networkMsg,
      });
    }
    return {
      ok: false,
      message: networkMsg,
      status: 0,
    };
  }
}

export const apiClient = {
  baseUrl: API_BASE_URL,
  request: apiRequest,
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, {
      ...options,
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  put: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, {
      ...options,
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, {
      ...options,
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
  refreshSession,
};
