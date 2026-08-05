import { useMemo, useState } from 'react';
import { ApiError, apiFetch, apiFetchBlob } from '../../api/client';
import { DataTable } from '../../components/DataTable';
import { DynamicForm } from '../../components/DynamicForm';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import type { ReportModule } from '../../modules/catalog';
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

function extractMeta(payload: unknown): Record<string, unknown> | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as ReportPayload;
  if (obj.meta || obj.totals || obj.filters) {
    return {
      ...(obj.filters ? { filters: obj.filters } : {}),
      ...(obj.meta ?? {}),
      ...(obj.totals ? { totals: obj.totals } : {}),
      ...(obj.sessions?.meta ? { sessions_meta: obj.sessions.meta } : {}),
      ...(obj.grades?.meta ? { grades_meta: obj.grades.meta } : {}),
    };
  }
  return null;
}

export function ReportPage({ module }: Props) {
  const [query, setQuery] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pdfName = useMemo(() => arabicSlugFilename(module.label, 'pdf'), [module.label]);

  const state = useAsyncData(async () => {
    if (!module.apiPath) return { data: [] };
    return apiFetch<unknown>(module.apiPath, {
      query: { per_page: 50, page: 1, limit: 100, ...query },
    });
  }, [module.apiPath, query]);

  async function onFilter(values: Record<string, string | boolean>) {
    const next = Object.fromEntries(
      Object.entries(values)
        .filter(([, v]) => v !== '' && v !== undefined && v !== null)
        .map(([k, v]) => [k, typeof v === 'boolean' ? String(v) : String(v)]),
    );
    setQuery(next);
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
        subtitle={module.subtitle}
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
        <div className="no-print">
          <DynamicForm
            fields={module.filterFields}
            submitLabel="تطبيق الفلاتر"
            busy={busy}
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
          const meta = extractMeta(payload);
          return (
            <div className="print-area">
              <header className="print-banner print-only">
                <h1>{module.label}</h1>
                <p>مجموعات التفوق · تقرير إداري</p>
              </header>
              {meta ? (
                <div className="panel mt">
                  <h2>ملخص</h2>
                  <pre className="json-block">{JSON.stringify(meta, null, 2)}</pre>
                </div>
              ) : null}
              <DataTable
                rows={rows}
                rowKey={(row, i) => rowId(row, i)}
                columns={keys.map((key) => ({
                  key,
                  header: key,
                  render: (r: Record<string, unknown>) => formatCell(r[key]),
                }))}
              />
            </div>
          );
        }}
      </LoadGate>
    </div>
  );
}
