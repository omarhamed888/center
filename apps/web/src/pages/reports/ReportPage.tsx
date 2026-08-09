import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError, apiFetch, apiFetchBlob } from '../../api/client';
import { DataTable } from '../../components/DataTable';
import { DynamicForm } from '../../components/DynamicForm';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { columnLabel, type ReportModule } from '../../modules/catalog';
import { arabicSlugFilename, triggerBlobDownload } from '../../utils/download';

type Props = { module: ReportModule };

type ReportPayload = {
  data?: Record<string, unknown>[];
  items?: Record<string, unknown>[];
  rows?: Record<string, unknown>[];
  sessions?: { data?: Record<string, unknown>[]; meta?: Record<string, unknown>; totals?: Record<string, unknown> };
  grades?: { data?: Record<string, unknown>[]; meta?: Record<string, unknown>; totals?: Record<string, unknown> };
  meta?: Record<string, unknown>;
  totals?: Record<string, unknown>;
  filters?: Record<string, unknown>;
};

function extractRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  if (payload && typeof payload !== 'object') return [];
  if (payload && typeof payload === 'object') {
    const obj = payload as ReportPayload;
    if (Array.isArray(obj.data)) return obj.data;
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.rows)) return obj.rows;
    const sessions = Array.isArray(obj.sessions?.data) ? obj.sessions!.data! : [];
    const grades = Array.isArray(obj.grades?.data) ? obj.grades!.data! : [];
    if (sessions.length || grades.length) {
      return [
        ...sessions.map((row) => ({ section: 'session', ...row })),
        ...grades.map((row) => ({ section: 'grade', ...row })),
      ];
    }
  }
  return [];
}

type SummaryStat = { label: string; value: string };

const META_LABELS: Record<string, string> = {
  total: 'الإجمالي',
  count: 'العدد',
  page: 'الصفحة',
  per_page: 'لكل صفحة',
  last_page: 'آخر صفحة',
};

function formatStatValue(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'string') return value;
  return null;
}

/** Human-readable report stats — never dump raw API JSON to the UI. */
function extractSummaryStats(payload: unknown): SummaryStat[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as ReportPayload;
  const stats: SummaryStat[] = [];
  const seen = new Set<string>();

  const push = (key: string, raw: unknown, labelOverride?: string) => {
    const value = formatStatValue(raw);
    if (value === null || seen.has(key)) return;
    seen.add(key);
    stats.push({ label: labelOverride ?? META_LABELS[key] ?? key, value });
  };

  const meta = obj.meta ?? {};
  for (const key of ['total', 'count', 'page', 'per_page', 'last_page'] as const) {
    if (meta[key] !== undefined) push(key, meta[key]);
  }

  const totals = obj.totals;
  if (totals && typeof totals === 'object') {
    for (const [key, raw] of Object.entries(totals)) {
      push(`totals.${key}`, raw, META_LABELS[key] ?? key);
    }
  }

  // Some report endpoints put pagination on the root instead of meta.
  for (const key of ['total', 'page', 'per_page', 'last_page'] as const) {
    if ((obj as Record<string, unknown>)[key] !== undefined) {
      push(key, (obj as Record<string, unknown>)[key]);
    }
  }

  if (obj.sessions?.meta?.total !== undefined) {
    push('sessions.total', obj.sessions.meta.total, 'جلسات');
  }
  if (obj.grades?.meta?.total !== undefined) {
    push('grades.total', obj.grades.meta.total, 'درجات');
  }

  return stats;
}

function paramsToQuery(params: URLSearchParams): Record<string, string> {
  const next: Record<string, string> = {};
  params.forEach((value, key) => {
    if (value !== '') next[key] = value;
  });
  return next;
}

export function ReportPage({ module }: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState<Record<string, string>>(() => paramsToQuery(searchParams));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pdfName = useMemo(() => arabicSlugFilename(module.label, 'pdf'), [module.label]);
  const initialFilters = useMemo(() => paramsToQuery(searchParams), [searchParams]);

  useEffect(() => {
    setQuery(paramsToQuery(searchParams));
  }, [module.path, searchParams]);

  useEffect(() => {
    // ReportPage is reused between report routes; do not carry a previous
    // report's download/error message into the newly selected report.
    setMessage(null);
    setBusy(false);
  }, [module.path]);

  const state = useAsyncData(async () => {
    if (!module.apiPath) return { data: [] };
    // Report DTOs accept page/per_page only — never send CRUD `limit` (ValidationPipe forbidNonWhitelisted).
    const { limit: _omitLimit, ...safeQuery } = query as Record<string, string> & { limit?: string };
    return apiFetch<unknown>(module.apiPath, {
      query: { page: 1, per_page: 50, ...safeQuery },
    });
  }, [module.apiPath, query]);

  async function onFilter(values: Record<string, string | boolean>) {
    const next = Object.fromEntries(
      Object.entries(values)
        .filter(([, v]) => v !== '' && v !== undefined && v !== null)
        .map(([k, v]) => [k, typeof v === 'boolean' ? String(v) : String(v)]),
    );
    // Drop accidental CRUD-only keys from URL/filters.
    delete next.limit;
    setQuery(next);
    setSearchParams(next, { replace: true });
  }

  async function onPdf() {
    if (!module.nestPdf || !module.apiPath) return;
    setBusy(true);
    setMessage(null);
    try {
      const { blob, filename } = await apiFetchBlob(`${module.apiPath}/pdf`, {
        query: { ...query, page: 1, per_page: 500 },
      });
      triggerBlobDownload(blob, filename ?? pdfName);
      setMessage(`تم تنزيل «${filename ?? pdfName}».`);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر تصدير PDF.');
    } finally {
      setBusy(false);
    }
  }

  const canNestPdf = Boolean(module.nestPdf && module.apiPath);

  return (
    <div className="report-page">
      <PageHeader
        title={module.label}
        subtitle="فلاتر اختيارية · PDF عند الحاجة"
        actions={
          canNestPdf ? (
            <button type="button" className="btn primary" disabled={busy || state.status === 'loading'} onClick={() => void onPdf()}>
              {busy ? 'جاري التصدير…' : 'تصدير PDF'}
            </button>
          ) : (
            <button type="button" className="btn ghost" onClick={() => window.print()}>
              طباعة
            </button>
          )
        }
      />
      {module.filterFields?.length ? (
        <div className="no-print filter-panel">
          <DynamicForm
            key={`${module.path}:${JSON.stringify(initialFilters)}`}
            fields={module.filterFields}
            submitLabel="تطبيق الفلاتر"
            busy={busy}
            initialValues={initialFilters}
            onSubmit={onFilter}
          />
        </div>
      ) : null}
      {message ? <div className="alert info no-print">{message}</div> : null}
      {busy ? <div className="alert info no-print">جاري تجهيز ملف PDF…</div> : null}
      <LoadGate state={state}>
        {(payload) => {
          const rows = extractRows(payload);
          const keys = pickColumns(rows);
          const summary = extractSummaryStats(payload);
          return (
            <div className="print-area">
              <header className="print-banner print-only">
                <h1>{module.label}</h1>
                <p>مجموعات التفوق · تقرير إداري</p>
              </header>
              {summary.length ? (
                <div className="panel mt report-summary">
                  <h2>ملخص</h2>
                  <dl className="report-summary-grid">
                    {summary.map((stat) => (
                      <div key={stat.label} className="report-summary-item">
                        <dt>{stat.label}</dt>
                        <dd>{stat.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : null}
              <DataTable
                rows={rows}
                rowKey={(row, i) => rowId(row, i)}
                columns={keys.map((key) => ({
                  key,
                  header: columnLabel(key),
                  render: (r: Record<string, unknown>) => formatCell(r[key], key),
                }))}
              />
            </div>
          );
        }}
      </LoadGate>
    </div>
  );
}
