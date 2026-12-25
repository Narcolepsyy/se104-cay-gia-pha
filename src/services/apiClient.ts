import type { ActionResult } from '../types/models';

const TOKEN_STORAGE_KEY = 'qlcgp_auth_token';

const API_BASE_URL = (
  (import.meta as unknown as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ?? '/api'
).replace(/\/+$/, '');

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) ?? sessionStorage.getItem(TOKEN_STORAGE_KEY);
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
  skipAuthRefresh?: boolean;
}

export interface ApiRequestResult<T> extends ActionResult<T> {
  status: number;
  aborted?: boolean;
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
  const { skipAuthRefresh = false, ...fetchOptions } = options;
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
      unauthorizedHandler?.();
      return {
        ok: false,
        message: json?.message ?? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        status: 401,
      };
    }

    return json && typeof json.ok === 'boolean'
      ? {
          ok: json.ok,
          message:
            json.message ??
            (json.ok ? 'Thành công.' : 'Thao tác không thành công. Vui lòng thử lại.'),
          data: json.data,
          status: res.status,
        }
      : !res.ok
        ? {
            ok: false,
            message: 'Máy chủ đang gặp lỗi. Vui lòng thử lại sau ít phút.',
            status: res.status,
          }
        : {
            ok: true,
            message: 'Thành công.',
            data: (json as T) ?? undefined,
            status: res.status,
          };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        message: 'Yêu cầu đã bị hủy.',
        status: 0,
        aborted: true,
      };
    }
    return {
      ok: false,
      message: 'Không kết nối được với máy chủ. Vui lòng kiểm tra đường truyền rồi thử lại.',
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
