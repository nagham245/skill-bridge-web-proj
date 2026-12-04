// Thin fetch wrapper for the SkillBridge API: always sends the session cookie,
// unwraps `{ success, data }` and turns failures into ApiError.

const API_ORIGIN = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const API_BASE = `${API_ORIGIN}/api/v1`;
export const SOCKET_URL = API_ORIGIN || undefined; // undefined = same origin

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldError[];
  constructor(status: number, message: string, fieldErrors: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

export interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
  pagination?: unknown;
}

let unauthorizedHandler: (() => void) | null = null;
/** Called when an authenticated request answers 401 (session expired). */
export const onUnauthorized = (fn: () => void) => {
  unauthorizedHandler = fn;
};

const toQueryString = (query?: Query) => {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
};

const STATUS_MESSAGES: Record<number, string> = {
  401: 'Your session has ended. Please sign in again.',
  403: 'You do not have permission to do that.',
  404: 'We could not find what you were looking for.',
  413: 'That file is too large (the limit is 5 MB).',
  429: 'Too many attempts. Please wait a few minutes and try again.',
  500: 'Something went wrong on the server. Please try again.',
  502: 'File storage failed. Please try again.',
  503: 'File uploads are not available on this server right now.',
};

export async function request<T>(
  method: string,
  path: string,
  { query, body, signal, skipAuthRedirect }: { query?: Query; body?: unknown; signal?: AbortSignal; skipAuthRedirect?: boolean } = {}
): Promise<Envelope<T>> {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}${toQueryString(query)}`, {
      method,
      credentials: 'include',
      signal,
      headers: body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the SkillBridge server. Check your connection and try again.');
  }

  let payload: (Envelope<T> & { errors?: FieldError[] }) | null = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok || !payload || payload.success === false) {
    if (res.status === 401 && !skipAuthRedirect) unauthorizedHandler?.();
    const message = payload?.message || STATUS_MESSAGES[res.status] || `Request failed (${res.status})`;
    throw new ApiError(res.status, message, payload?.errors ?? []);
  }
  return payload;
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>('GET', path, { query, signal }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  del: <T>(path: string) => request<T>('DELETE', path),
};

export const errorMessage = (err: unknown, fallback = 'Something went wrong.') =>
  err instanceof ApiError ? err.message : err instanceof Error ? err.message : fallback;
