import type { ReactNode } from 'react';

/** Localized display values for common enum-like cell strings. */
const CELL_VALUE_LABELS: Record<string, string> = {
  present: 'حاضر',
  absent: 'غائب',
  late: 'متأخر',
  excused: 'بعذر',
  all: 'الكل',
  session: 'جلسة',
  grade: 'درجة',
  absolute: 'مطلق',
  percentage: 'نسبة',
  percent: 'نسبة',
  ar: 'العربية',
  en: 'English',
  rtl: 'من اليمين',
  ltr: 'من اليسار',
  active: 'نشط',
  inactive: 'غير نشط',
  paid: 'مدفوع',
  unpaid: 'غير مدفوع',
  partial: 'جزئي',
  pending: 'قيد الانتظار',
  completed: 'مكتمل',
  cancelled: 'ملغى',
  canceled: 'ملغى',
};

const DEFAULT_MAX_COLUMNS = 12;

const COLUMN_PRIORITY = [
  'id',
  'name',
  'code',
  'student_name',
  'student_code',
  'group_name',
  'subject_name',
  'teacher_name',
  'final_grade',
  'grading_type',
  'ratings',
  'grades',
  'session_date',
  'attendance_status',
  'active',
];

/** Technical / noisy keys rarely useful in admin tables. */
const HIDDEN_BY_DEFAULT = new Set([
  'password',
  'remember_token',
  'image',
  'deleted_at',
  'created_at',
  'updated_at',
  'locale',
]);

/** Hide `foo_id` when `foo_name` is present in the column set. */
function hideRedundantIdKeys(keys: string[]): string[] {
  const keySet = new Set(keys);
  return keys.filter((key) => {
    if (!key.endsWith('_id')) return true;
    const nameKey = `${key.slice(0, -3)}_name`;
    return !keySet.has(nameKey);
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function pickDisplayName(row: Record<string, unknown>): string | null {
  for (const key of [
    'grade_settings_name',
    'name',
    'label',
    'title',
    'student_name',
    'teacher_name',
    'group_name',
    'subject_name',
    'display_name',
    'code',
  ]) {
    const v = row[key];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

function formatBand(row: Record<string, unknown>): string {
  const name = pickDisplayName(row) ?? 'تقدير';
  const min = row.min_value ?? row.min ?? row.from;
  const max = row.max_value ?? row.max ?? row.to;
  if (min !== undefined && max !== undefined) return `${name}: ${String(min)}–${String(max)}`;
  if (min !== undefined) return `${name}: من ${String(min)}`;
  return name;
}

function summarizeArray(items: unknown[], columnKey?: string): string {
  if (items.length === 0) return '—';

  if (items.every((item) => typeof item !== 'object' || item === null)) {
    return items
      .map((item) => formatScalar(item))
      .filter(Boolean)
      .join(' · ');
  }

  const objects = items.filter(isPlainObject);
  if (objects.length === 0) return `${items.length} عنصر`;

  const looksLikeBands =
    columnKey === 'ratings' ||
    columnKey === 'grades' ||
    columnKey === 'bands' ||
    objects.some(
      (row) =>
        row.min_value !== undefined ||
        row.max_value !== undefined ||
        row.grade_settings_name !== undefined,
    );

  if (looksLikeBands) {
    const preview = objects.slice(0, 6).map(formatBand);
    const more = objects.length > 6 ? ` · +${objects.length - 6}` : '';
    return preview.join(' · ') + more;
  }

  const names = objects.map(pickDisplayName).filter((v): v is string => Boolean(v));
  if (names.length) {
    const preview = names.slice(0, 5);
    const more = names.length > 5 ? ` · +${names.length - 5}` : '';
    return preview.join(' · ') + more;
  }

  return `${objects.length} عنصر`;
}

function summarizeObject(row: Record<string, unknown>): string {
  const name = pickDisplayName(row);
  if (name) {
    const min = row.min_value ?? row.min;
    const max = row.max_value ?? row.max;
    if (min !== undefined && max !== undefined) return `${name}: ${String(min)}–${String(max)}`;
    return name;
  }
  const entries = Object.entries(row).filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object');
  if (entries.length === 0) return '—';
  return entries
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${formatScalar(v)}`)
    .join(' · ');
}

function formatScalar(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'نعم' : 'لا';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    const localized = CELL_VALUE_LABELS[value.toLowerCase()];
    return localized ?? value;
  }
  return String(value);
}

/**
 * Human-readable cell renderer. Pass `columnKey` so nested payloads
 * (ratings, grades, …) can be summarized instead of dumping JSON.
 */
export function formatCell(value: unknown, columnKey?: string): ReactNode {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') {
    return (
      <span className={value ? 'badge ok' : 'badge off'}>{value ? 'نعم' : 'لا'}</span>
    );
  }
  if (typeof value === 'string') {
    const localized = CELL_VALUE_LABELS[value.toLowerCase()];
    if (localized) return localized;
    // Accidental JSON string in a cell
    if ((value.startsWith('{') || value.startsWith('[')) && value.length > 2) {
      try {
        return formatCell(JSON.parse(value) as unknown, columnKey);
      } catch {
        /* keep raw string */
      }
    }
    return value;
  }
  if (Array.isArray(value)) {
    return <span className="cell-summary" title={summarizeArray(value, columnKey)}>{summarizeArray(value, columnKey)}</span>;
  }
  if (isPlainObject(value)) {
    return <span className="cell-summary">{summarizeObject(value)}</span>;
  }
  return String(value);
}

export function pickColumns(
  rows: Record<string, unknown>[],
  preferred?: string[],
  maxColumns = DEFAULT_MAX_COLUMNS,
): string[] {
  if (preferred?.length) {
    const available = new Set(rows.flatMap((row) => Object.keys(row)));
    const fromPreferred = hideRedundantIdKeys(
      preferred.filter((key) => available.has(key) || rows.length === 0),
    );
    if (fromPreferred.length) return fromPreferred.slice(0, maxColumns);
  }
  const keys = new Set<string>();
  for (const row of rows.slice(0, 20)) {
    for (const key of Object.keys(row)) {
      if (!HIDDEN_BY_DEFAULT.has(key)) keys.add(key);
    }
  }
  const ordered = hideRedundantIdKeys([...keys]);
  ordered.sort((a, b) => {
    const ai = COLUMN_PRIORITY.indexOf(a);
    const bi = COLUMN_PRIORITY.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  return ordered.slice(0, maxColumns);
}

export function rowId(row: Record<string, unknown>, fallbackIndex: number): string {
  const id = row.id ?? row.testId ?? row.test_id;
  if (id !== undefined && id !== null) return String(id);
  const compound = [row.group_id, row.student_id, row.subject_id, row.academic_year_id]
    .filter((v) => v !== undefined && v !== null)
    .map(String);
  if (compound.length >= 2) return compound.join(':');
  return `row-${fallbackIndex}`;
}
