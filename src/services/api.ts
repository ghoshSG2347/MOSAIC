/**
 * Centralised HTTP client prepared for MOSAIC's FastAPI + Neon PostgreSQL backend.
 * Uses cookie-based server sessions (`credentials: "include"`).
 * Never stores tokens or passwords in localStorage.
 */

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';

const UNSAFE_BACKEND_MESSAGE = /traceback|sqlalchemy|psycopg|sqlstate|internal server error|file "[^"\n]+", line \d+/i;

export function normalizeErrorMessage(value: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (value instanceof ApiError) return normalizeErrorMessage(value.message, fallback);
  if (value instanceof Error) return normalizeErrorMessage(value.message, fallback);
  if (typeof value === 'string') {
    const message = value.trim();
    if (!message || UNSAFE_BACKEND_MESSAGE.test(message) || /^\[object .+\]$/.test(message)) return fallback;
    return /[.!?]$/.test(message) ? message : `${message}.`;
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => {
      if (!item || typeof item !== 'object') return normalizeErrorMessage(item, '');
      const record = item as Record<string, unknown>;
      const location = Array.isArray(record.loc) ? record.loc.map(String) : [];
      const message = normalizeErrorMessage(record.msg ?? record.message ?? record.detail, '');
      if (!message) return '';
      if (location.includes('email') && /valid|email|format/i.test(message)) return 'Please enter a valid email address.';
      if (location.includes('password') && /at least 8|8 characters/i.test(message)) return 'Choose a password of at least 8 characters.';
      return message;
    }).filter(Boolean);
    return [...new Set(items)].join(' ') || fallback;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['detail', 'message', 'msg', 'error']) {
      if (record[key] !== undefined) {
        const message = normalizeErrorMessage(record[key], '');
        if (message) return message;
      }
    }
  }
  return fallback;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  isNetworkError: boolean;
  isTimeoutError: boolean;
  category: 'network' | 'timeout' | 'http' | 'invalid-response';

  constructor(
    message: string,
    status = 0,
    code?: string,
    isNetworkError = false,
    isTimeoutError = false,
    category?: ApiError['category'],
  ) {
    super(normalizeErrorMessage(message, 'The server returned an unexpected response.'));
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.isNetworkError = isNetworkError;
    this.isTimeoutError = isTimeoutError;
    this.category = category || (isTimeoutError ? 'timeout' : isNetworkError ? 'network' : status ? 'http' : 'invalid-response');
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeoutMs?: number;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, timeoutMs = 15000, ...rest } = options;
  const method = (rest.method || 'GET').toUpperCase();
  const controller = new AbortController();
  const startedAt = performance.now();
  let timedOut = false;
  const timeout = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const url = `${API_BASE_URL}${path}`;

  try {
    const response = await fetch(url, {
      ...rest,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      let message = `Request failed with status ${response.status}`;
      let code: string | undefined;
      try {
        const errorJson = (await response.json()) as { detail?: string; message?: string; code?: string };
        message = errorJson.detail || errorJson.message || message;
        code = errorJson.code;
      } catch {
        // Non-JSON error body
      }
      const error = new ApiError(message, response.status, code, false, false, 'http');
      logRelevantRequestFailure(path, method, startedAt, error, false, false);
      throw error;
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const error = new ApiError(
        'The server returned an unexpected response.',
        response.status,
        'MALFORMED_RESPONSE',
        false,
        false,
        'invalid-response',
      );
      logRelevantRequestFailure(path, method, startedAt, error, false, false);
      throw error;
    }

    try {
      return (await response.json()) as T;
    } catch {
      const error = new ApiError(
        'The server returned an unexpected response.',
        response.status,
        'MALFORMED_RESPONSE',
        false,
        false,
        'invalid-response',
      );
      logRelevantRequestFailure(path, method, startedAt, error, false, false);
      throw error;
    }
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (timedOut || (err instanceof DOMException && err.name === 'AbortError')) {
      const error = new ApiError(
        path.startsWith('/api/auth/')
          ? 'The authentication service took too long to respond. Please try again.'
          : 'The server took too long to respond. Please try again in a moment.',
        0,
        'REQUEST_TIMEOUT',
        false,
        true,
        'timeout',
      );
      logRelevantRequestFailure(path, method, startedAt, error, false, true);
      throw error;
    }
    const error = new ApiError(
      path.startsWith('/api/auth/')
        ? 'Could not connect to the authentication service. Check your connection and try again.'
        : 'Unable to reach the MOSAIC backend service.',
      0,
      'NETWORK_UNAVAILABLE',
      true,
      false,
      'network',
    );
    logRelevantRequestFailure(path, method, startedAt, error, true, false);
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function logRelevantRequestFailure(
  path: string,
  method: string,
  startedAt: number,
  error: ApiError,
  fetchRejected: boolean,
  timedOut: boolean,
) {
  if (!path.startsWith('/api/auth/') && path.split('?')[0] !== '/api/ai/usage') return;
  console.warn('[MOSAIC API request]', {
    endpoint: path,
    method,
    durationMs: Math.round(performance.now() - startedAt),
    timedOut,
    fetchRejected,
    httpStatus: error.status || null,
    category: error.category,
    errorCode: error.code || null,
  });
}
