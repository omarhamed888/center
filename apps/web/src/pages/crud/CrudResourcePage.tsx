import { useMemo, useState } from 'react';
import { ApiError } from '../../api/client';
import {
  changeResourceActive,
  createResource,
  deleteResource,
  listResource,
  updateResource,
  type NamedRow,
} from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { DynamicForm } from '../../components/DynamicForm';
import { PageHeader } from '../../components/PageHeader';
import { StatusBanner, messageTone } from '../../components/StatusBanner';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { columnLabel, type CrudModule } from '../../modules/catalog';

type Props = { module: CrudModule };

export function CrudResourcePage({ module }: Props) {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [editRow, setEditRow] = useState<NamedRow | null>(null);
  const [editName, setEditName] = useState('');
  const [filter, setFilter] = useState('');
  const state = useAsyncData(() => listResource(module.apiPath, { limit: 100 }), [reloadKey, module.apiPath]);

  const allRows = state.status === 'ready' ? (state.data as NamedRow[]) : [];
  const q = filter.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return allRows;
    return allRows.filter((row) => {
      const hay = [row.id, row.name, row.code, row.locale]
        .filter((v) => v !== undefined && v !== null)
        .map(String)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allRows, q]);

  function setStatus(text: string, error = false) {
    setMessage(text);
    setIsError(error);
  }

  async function onCreate(values: Record<string, string | boolean>) {
    setBusy(true);
    setMessage(null);
    try {
      const body = module.mapCreate
        ? module.mapCreate(values)
        : Object.fromEntries(
            Object.entries(values).map(([k, v]) => [k, typeof v === 'boolean' ? v : String(v).trim()]),
          );
      await createResource(module.apiPath, body);
      setStatus('تم الإنشاء بنجاح.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر الإنشاء.', true);
    } finally {
      setBusy(false);
    }
  }

  async function onToggle(row: NamedRow) {
    if (!module.supportsChangeActive || row.active === undefined) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await changeResourceActive(module.apiPath, row.id, !row.active);
      setStatus(result.text);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر التحديث.', true);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(row: NamedRow) {
    if (!module.supportsDelete) return;
    const label = row.name ? `"${row.name}"` : `#${row.id}`;
    if (!(await confirmDelete({ subject: label }))) return;
    setBusy(true);
    setMessage(null);
    try {
      await deleteResource(module.apiPath, row.id);
      setStatus('تم الحذف.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر الحذف.', true);
    } finally {
      setBusy(false);
    }
  }

  async function onSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editRow) return;
    setBusy(true);
    setMessage(null);
    try {
      await updateResource(module.apiPath, editRow.id, {
        locale: String(editRow.locale ?? 'ar'),
        name: editName.trim(),
        ...(typeof editRow.color === 'string' ? { color: editRow.color } : {}),
        ...(editRow.start_date ? { start_date: editRow.start_date } : {}),
        ...(editRow.end_date ? { end_date: editRow.end_date } : {}),
      });
      setStatus('تم التعديل.');
      setEditRow(null);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر التعديل.', true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title={module.label} subtitle={module.subtitle} />
      <DynamicForm fields={module.createFields} busy={busy} submitLabel="إضافة" onSubmit={onCreate} />
      {editRow ? (
        <form className="inline-form panel" onSubmit={(ev) => void onSaveEdit(ev)}>
          <label className="field grow">
            <span>تعديل الاسم #{editRow.id}</span>
            <input value={editName} onChange={(e) => setEditName(e.target.value)} required />
          </label>
          <button className="btn primary" type="submit" disabled={busy}>حفظ</button>
          <button className="btn ghost" type="button" onClick={() => setEditRow(null)}>إلغاء</button>
        </form>
      ) : null}
      {message ? <StatusBanner tone={messageTone(message, isError)}>{message}</StatusBanner> : null}
      <div className="toolbar panel">
        <label className="field grow">
          <span>بحث في القائمة</span>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="الاسم / الكود / المعرّف…"
          />
        </label>
      </div>
      <LoadGate state={state}>
        {(rows) => {
          const records = rows as NamedRow[];
          const keys = pickColumns(filtered as Record<string, unknown>[], module.columns);
          return (
            <>
              <p className="muted list-meta">
                {filtered.length === records.length
                  ? `${records.length} سجل`
                  : `${filtered.length} من ${records.length} سجل`}
                {records.length >= 100 ? ' · عرض أول 100' : ''}
              </p>
              <DataTable<NamedRow>
                rows={filtered}
                empty={q ? 'لا نتائج مطابقة للبحث.' : `لا توجد سجلات في «${module.label}». أضف سجلًا من النموذج أعلاه.`}
                rowKey={(row, i) => rowId(row as Record<string, unknown>, i)}
                columns={[
                  ...keys.map((key) => ({
                    key,
                    header: columnLabel(key),
                    render: (r: NamedRow) => formatCell(r[key], key),
                  })),
                  {
                    key: 'actions',
                    header: 'إجراء',
                    render: (r: NamedRow) => (
                      <div className="row-actions">
                        <button type="button" className="btn ghost small" disabled={busy} onClick={() => { setEditRow(r); setEditName(String(r.name ?? '')); }}>تعديل</button>
                        {module.supportsChangeActive && typeof r.active === 'boolean' ? (
                          <button type="button" className="btn ghost small" disabled={busy} onClick={() => void onToggle(r)}>{r.active ? 'إيقاف' : 'تفعيل'}</button>
                        ) : null}
                        {module.supportsDelete ? (
                          <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => void onDelete(r)}>حذف</button>
                        ) : null}
                      </div>
                    ),
                  },
                ]}
              />
            </>
          );
        }}
      </LoadGate>
    </div>
  );
}
