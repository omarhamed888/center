import { useMemo, useState } from 'react';
import { ApiError, apiFetch, apiFetchBlob } from '../../api/client';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { arabicSlugFilename, triggerBlobDownload } from '../../utils/download';

export type SheetKind =
  | 'transaction'
  | 'exam-grades'
  | 'attendance'
  | 'students'
  | 'late-dues'
  | 'students-codes';

const titles: Record<SheetKind, string> = {
  transaction: 'شيت المصروفات',
  'exam-grades': 'شيت درجات الامتحانات',
  attendance: 'شيت الغياب',
  students: 'شيت بأسماء الطلاب',
  'late-dues': 'شيت الاستحقاقات المتأخرة',
  'students-codes': 'شيت أكواد الطلاب',
};

const apiByKind: Record<SheetKind, string> = {
  transaction: '/sheets/expenses',
  'exam-grades': '/sheets/exam-grades',
  attendance: '/sheets/attendance',
  students: '/sheets/students',
  'late-dues': '/sheets/late-dues',
  'students-codes': '/sheets/students-codes',
};

function unwrapSheet(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  if (payload && typeof payload === 'object') {
    const obj = payload as { data?: unknown[]; items?: unknown[] };
    if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
    if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
  }
  return [];
}

export function SheetsPage({ kind }: { kind: SheetKind }) {
  const { options } = useOptions(['academicYears', 'groups']);
  const [yearId, setYearId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const title = titles[kind];
  const pdfName = useMemo(() => arabicSlugFilename(title, 'pdf'), [title]);

  const query = useMemo(() => {
    const q: Record<string, string | number | undefined> = {
      academic_year_id: yearId || undefined,
      group_id: groupId || undefined,
      page: 1,
      per_page: 200,
    };
    if (kind === 'attendance' || kind === 'late-dues') {
      q.month = month || undefined;
    }
    if (kind === 'transaction') {
      q.from_date = fromDate || undefined;
      q.to_date = toDate || undefined;
    }
    return q;
  }, [kind, yearId, groupId, month, fromDate, toDate]);

  const state = useAsyncData(async () => {
    return unwrapSheet(await apiFetch(apiByKind[kind], { query }));
  }, [kind, reloadKey, query]);

  async function onPdf() {
    setBusy(true);
    setMessage(null);
    try {
      const { blob, filename } = await apiFetchBlob(`${apiByKind[kind]}/pdf`, {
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

  return (
    <div className="sheets-page">
      <PageHeader
        title={title}
        subtitle={`Nest ${apiByKind[kind]} (+ /pdf)`}
        actions={
          <>
            <button
              type="button"
              className="btn primary"
              disabled={busy || state.status === 'loading'}
              onClick={() => void onPdf()}
            >
              {busy ? 'جاري التصدير…' : 'تصدير PDF'}
            </button>
            <button type="button" className="btn ghost" onClick={() => window.print()}>
              طباعة
            </button>
          </>
        }
      />
      {message ? <div className="alert info no-print">{message}</div> : null}
      {busy ? <div className="alert info no-print">جاري تجهيز ملف PDF…</div> : null}
      <form
        className="inline-form panel no-print"
        onSubmit={(e) => {
          e.preventDefault();
          setReloadKey((k) => k + 1);
        }}
      >
        <label className="field">
          <span>العام الدراسي</span>
          <select value={yearId} onChange={(e) => setYearId(e.target.value)}>
            <option value="">الكل</option>
            {(options.academicYears ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>المجموعة</span>
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">الكل</option>
            {(options.groups ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {(kind === 'attendance' || kind === 'late-dues') && (
          <label className="field">
            <span>الشهر</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
        )}
        {kind === 'transaction' && (
          <>
            <label className="field">
              <span>من تاريخ</span>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </label>
            <label className="field">
              <span>إلى تاريخ</span>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </label>
          </>
        )}
        <button className="btn primary" type="submit">
          تطبيق
        </button>
      </form>
      <div className="print-area">
        <header className="print-banner print-only">
          <h1>{title}</h1>
          <p>مجموعات التفوق · شيت إداري</p>
        </header>
        <LoadGate state={state}>
          {(rows) => {
            const records = rows as Record<string, unknown>[];
            const keys =
              kind === 'students-codes'
                ? ['id', 'code', 'name', 'phone']
                : kind === 'students'
                  ? ['id', 'code', 'name', 'phone', 'active']
                  : pickColumns(records);
            return (
              <DataTable
                rows={records}
                rowKey={(row, i) => rowId(row, i)}
                columns={keys.map((key) => ({
                  key,
                  header: key,
                  render: (r: Record<string, unknown>) => formatCell(r[key]),
                }))}
              />
            );
          }}
        </LoadGate>
      </div>
    </div>
  );
}
