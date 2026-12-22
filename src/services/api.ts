/**
 * Centralised HTTP client prepared for MOSAIC's FastAPI + Neon PostgreSQL backend.
 * Uses cookie-based server sessions (`credentials: "include"`).
 * Never stores tokens or passwords in localStorage.
 */

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';

export class ApiError extends Error {
  status: number;
  code?: string;
  isNetworkError: boolean;

  constructor(message: string, status = 0, code?: string, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.isNetworkError = isNetworkError;
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeoutMs?: number;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, timeoutMs = 15000, ...rest } = options;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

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
      throw new ApiError(message, response.status, code, false);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new ApiError(
        'Received an unexpected response from the server.',
        response.status,
        'MALFORMED_RESPONSE',
        false,
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new ApiError(
        'Received a malformed response from the server.',
        response.status,
        'MALFORMED_RESPONSE',
        false,
      );
    }
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'The server took too long to respond. Please try again in a moment.',
        0,
        'REQUEST_TIMEOUT',
        true,
      );
    }
    throw new ApiError(
      'Unable to reach the MOSAIC backend service.',
      0,
      'NETWORK_UNAVAILABLE',
      true,
    );
  } finally {
    window.clearTimeout(timeout);
  }
}
