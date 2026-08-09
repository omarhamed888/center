import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { columnLabel } from '../../modules/catalog';

type FileRow = Record<string, unknown>;

function unwrap(payload: unknown): FileRow[] {
  if (Array.isArray(payload)) return payload as FileRow[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as FileRow[];
    if (Array.isArray(obj.items)) return obj.items as FileRow[];
    if (Array.isArray(obj.files)) return obj.files as FileRow[];
  }
  return [];
}

export function FileManagerPage() {
  const [path, setPath] = useState('/');
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [newDir, setNewDir] = useState('');
  const state = useAsyncData(
    async () => unwrap(await apiFetch<unknown>('/integrations/file-manager', { query: { path } })),
    [reloadKey, path],
  );

  async function onCreateDir(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const target = path.endsWith('/') ? `${path}${newDir}` : `${path}/${newDir}`;
      await apiFetch('/integrations/file-manager/directories', {
        method: 'POST',
        body: { path: target },
      });
      setNewDir('');
      setMessage('تم إنشاء المجلد.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الإنشاء.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="ملفات النظام" subtitle="إدارة الملفات والمجلدات المحفوظة داخل النظام." />
      <form
        className="inline-form panel"
        onSubmit={(e) => {
          e.preventDefault();
          setReloadKey((k) => k + 1);
        }}
      >
        <label className="field grow">
          <span>المسار</span>
          <input value={path} onChange={(e) => setPath(e.target.value)} />
        </label>
        <button className="btn primary" type="submit">
          تحديث
        </button>
      </form>
      <form className="inline-form panel" onSubmit={(e) => void onCreateDir(e)}>
        <label className="field grow">
          <span>مجلد جديد</span>
          <input value={newDir} onChange={(e) => setNewDir(e.target.value)} required />
        </label>
        <button className="btn primary" type="submit" disabled={busy || !newDir.trim()}>
          إنشاء مجلد
        </button>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows);
          return (
            <DataTable<FileRow>
              rows={rows}
              rowKey={(row, i) => rowId(row, i)}
              columns={keys.map((key) => ({
                key,
                header: columnLabel(key),
                render: (r: FileRow) => formatCell(r[key], key),
              }))}
            />
          );
        }}
      </LoadGate>
    </div>
  );
}
