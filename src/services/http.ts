import type { ActionResult } from '../types/models';

const TOKEN_STORAGE_KEY = 'qlcgp_auth_token';

const API_BASE_URL = (
  ((import.meta as unknown as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL) ?? '/api'
).replace(/\/+$/, '');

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

export interface ApiRequestResult<T> extends ActionResult<T> {
  status: number;
  aborted?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiRequestResult<T>> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const token = getAuthToken();

  const headers = new Headers(options.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(url, { ...options, headers });
    let json: Partial<ActionResult<T>> | null = null;
    try {
      json = (await res.json()) as Partial<ActionResult<T>>;
    } catch {
      json = null;
    }

    if (
      res.status === 401 &&
      !normalizedPath.startsWith('/auth/login') &&
      !normalizedPath.startsWith('/auth/guest') &&
      token
    ) {
      unauthorizedHandler?.();
    }

    if (json && typeof json.ok === 'boolean') {
      return {
        ok: json.ok,
        message:
          json.message ??
          (json.ok ? 'Thành công.' : `Yêu cầu thất bại (HTTP ${res.status}).`),
        data: json.data,
        status: res.status,
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        message: `Lỗi máy chủ API (HTTP ${res.status}).`,
        status: res.status,
      };
    }

    return {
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
      message:
        'Không thể kết nối máy chủ API. Vui lòng kiểm tra backend đang chạy tại cổng 4000.',
      status: 0,
    };
  }
}
