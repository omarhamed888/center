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

function friendlyApiMessage(message: string): string {
  const exact: Record<string, string> = {
    'role is invalid.': 'الصلاحية المختارة غير صالحة لهذا الحساب. حدّث الصفحة واختر الصلاحية مرة أخرى.',
    'type_id is invalid.': 'النوع المختار غير صالح.',
    'expenses_type_id is invalid.': 'نوع المصروف المختار غير متاح. اختر نوعًا آخر أو أضف نوعًا جديدًا.',
    'expense type name is required.': 'اكتب اسم نوع المصروف أولًا.',
    'Expense type options unavailable.': 'تعذر تحميل أنواع المصروفات حاليًا.',
    'Expenses service unavailable.': 'تعذر الوصول إلى سجل المصروفات حاليًا.',
    'Expenses sheet unavailable.': 'تعذر تحميل شيت المصروفات حاليًا.',
    'payment_status_id is invalid.': 'حالة الدفع المختارة غير صالحة للطالب.',
    'group_ids contains an invalid group.': 'إحدى المجموعات المختارة غير متاحة.',
    'group_id is invalid.': 'المجموعة المختارة غير متاحة.',
    'subject_id is invalid.': 'المادة المختارة غير متاحة.',
    'group_id is missing academic year.': 'المجموعة المختارة غير مرتبطة بعام دراسي.',
    'No teacher is assigned for this group and subject in the current academic year.': 'لا يوجد مدرس مسند لهذه المادة داخل المجموعة في العام الدراسي الحالي.',
    'academic_year_id is invalid.': 'العام الدراسي المختار غير متاح.',
    'student_ids contains an invalid student.': 'أحد الطلاب المختارين غير متاح.',
    'student_id is not enrolled in this group for the academic year.': 'الطالب غير مسجل في هذه المجموعة خلال العام الدراسي المختار.',
    'student_ids already enrolled in this group.': 'الطالب مضاف بالفعل إلى هذه المجموعة.',
    'student_ids already enrolled for this academic year.': 'أحد الطلاب مضاف بالفعل إلى مجموعة أخرى في نفس العام الدراسي.',
    'The student is already registered in a group with a conflicting schedule.': 'يوجد تعارض بين موعد هذه المجموعة ومجموعة مسجل بها أحد الطلاب.',
    'No more students can be added to this group. Maximum student limit reached.': 'اكتمل العدد الأقصى للطلاب في هذه المجموعة.',
    'password confirmation does not match.': 'تأكيد كلمة المرور غير متطابق.',
    'email already exists.': 'البريد الإلكتروني مستخدم من قبل.',
    'national_id already exists.': 'الرقم القومي مستخدم من قبل.',
    'user_name already exists.': 'اسم المستخدم مستخدم من قبل.',
    'phone already exists.': 'رقم الهاتف مستخدم من قبل.',
    'whatsapp already exists.': 'رقم واتساب مستخدم من قبل.',
    'The "To Date" must be a day after the "From Date".': 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية.',
  };
  if (exact[message]) return exact[message];
  if (/^(phone|whatsapp) must match/.test(message)) {
    return message.startsWith('phone')
      ? 'رقم الهاتف يجب أن يكون رقم موبايل مصريًا صحيحًا من 11 رقمًا.'
      : 'رقم واتساب يجب أن يكون رقم موبايل مصريًا صحيحًا من 11 رقمًا.';
  }
  if (message.includes('password') && message.includes('longer than or equal to 8')) {
    return 'كلمة المرور يجب ألا تقل عن 8 أحرف.';
  }
  if (message.includes('group_ids') && message.includes('must contain at least 1')) {
    return 'اختر مجموعة واحدة على الأقل.';
  }
  return message;
}

function formatMessage(body: ApiErrorBody | null, fallback: string): string {
  if (!body?.message) return fallback;
  const messages = Array.isArray(body.message) ? body.message : [body.message];
  return messages.map(friendlyApiMessage).join('، ');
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
      formatMessage(body, `تعذر إكمال الطلب (${response.status})`),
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
    throw new ApiError(response.status, formatMessage(body, `تعذر إكمال الطلب (${response.status})`), body);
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
      formatMessage(body, `تعذر إكمال الطلب (${response.status})`),
      body,
    );
  }

  return parsed as T;
}
