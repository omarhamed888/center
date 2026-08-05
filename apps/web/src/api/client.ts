import type { ApiErrorBody } from './types';
import { parseContentDispositionFilename } from '../utils/download';

const TOKEN_KEY = 'courses_web_token';

const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '');

/** Same-origin `/api/v1` in dev (Vite proxy); absolute URL when explicitly configured. */
export const API_BASE_URL = configuredBase || '/api/v1';

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;

  constructor(status: number, message: string, body: ApiErrorBody | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
  query?: Record<string, string | number | boolean | undefined | null>;
};

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const target = path.startsWith('http')
    ? path
    : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const url = target.startsWith('http')
    ? new URL(target)
    : new URL(target, typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5173');
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function formatMessage(body: ApiErrorBody | null, fallback: string): string {
  if (!body?.message) return fallback;
  return Array.isArray(body.message) ? body.message.join(', ') : body.message;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.token === undefined ? getStoredToken() : options.token;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(buildUrl(path, options.query), {
    method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const body = (parsed ?? null) as ApiErrorBody | null;
    throw new ApiError(
      response.status,
      formatMessage(body, `Request failed (${response.status})`),
      body,
    );
  }

  return parsed as T;
}

/** Download binary responses (PDF exports). */
export async function apiFetchBlob(
  path: string,
  options: Omit<RequestOptions, 'body'> = {},
): Promise<{ blob: Blob; filename: string | null }> {
  const token = options.token === undefined ? getStoredToken() : options.token;
  const headers: Record<string, string> = { Accept: '*/*' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    headers,
  });

  if (!response.ok) {
    const text = await response.text();
    let body: ApiErrorBody | null = null;
    try {
      body = text ? (JSON.parse(text) as ApiErrorBody) : null;
    } catch {
      body = null;
    }
    throw new ApiError(response.status, formatMessage(body, `Request failed (${response.status})`), body);
  }

  const disposition = response.headers.get('content-disposition');
  return { blob: await response.blob(), filename: parseContentDispositionFilename(disposition) };
}

/** Multipart upload (Excel / images) — do not set Content-Type (browser sets boundary). */
export async function apiUploadFormData<T>(
  path: string,
  formData: FormData,
  options: Omit<RequestOptions, 'body'> & { method?: 'POST' | 'PUT' } = {},
): Promise<T> {
  const token = options.token === undefined ? getStoredToken() : options.token;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(buildUrl(path, options.query), {
    method: options.method ?? 'POST',
    headers,
    body: formData,
  });

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const body = (parsed ?? null) as ApiErrorBody | null;
    throw new ApiError(
      response.status,
      formatMessage(body, `Request failed (${response.status})`),
      body,
    );
  }

  return parsed as T;
}
