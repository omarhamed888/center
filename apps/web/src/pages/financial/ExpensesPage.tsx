import { useState } from 'react';
import { ApiError } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { StatusBanner, messageTone } from '../../components/StatusBanner';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { columnLabel } from '../../modules/catalog';

export function ExpensesPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const { options } = useOptions(['expenseTypes']);
  const [form, setForm] = useState({
    expenses_type_id: '',
    value: '',
    note: '',
    finance_date: new Date().toISOString().slice(0, 10),
  });
  const state = useAsyncData(() => listResource('/financials/expenses', { limit: 100 }), [reloadKey]);

  function setStatus(text: string, error = false) {
    setMessage(text);
    setIsError(error);
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/financials/expenses', {
        expenses_type_id: form.expenses_type_id,
        value: Number(form.value),
        note: form.note || null,
        finance_date: form.finance_date || null,
      });
      setStatus('تم إضافة المصروف.');
      setForm((f) => ({ ...f, value: '', note: '' }));
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر الحفظ.', true);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(row: NamedRow) {
    if (!row.id || !window.confirm(`تأكيد حذف المصروف #${row.id}؟`)) return;
    setBusy(true);
    setMessage(null);
    try {
      await deleteResource('/financials/expenses', String(row.id));
      setStatus('تم الحذف.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر الحذف.', true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="المصروفات" subtitle="مطابقة PHP expenses" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>نوع المصروف *</span><select required value={form.expenses_type_id} onChange={(e) => setForm((f) => ({ ...f, expenses_type_id: e.target.value }))}><option value="">— اختر —</option>{(options.expenseTypes ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>القيمة *</span><input type="number" min={0} required value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} /></label>
        <label className="field"><span>التاريخ</span><input type="date" value={form.finance_date} onChange={(e) => setForm((f) => ({ ...f, finance_date: e.target.value }))} /></label>
        <label className="field full"><span>ملاحظة</span><input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} /></label>
        <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>حفظ</button></div>
      </form>
      {message ? <StatusBanner tone={messageTone(message, isError)}>{message}</StatusBanner> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[]);
          return (
            <DataTable<NamedRow>
              rows={rows}
              empty="لا مصروفات مسجّلة. أضف من النموذج أعلاه."
              rowKey={(row, i) => rowId(row as Record<string, unknown>, i)}
              columns={[
                ...keys.map((key) => ({ key, header: columnLabel(key), render: (r: NamedRow) => formatCell(r[key]) })),
                { key: 'actions', header: 'إجراء', render: (r) => (
                  <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => void onDelete(r)}>حذف</button>
                ) },
              ]}
            />
          );
        }}
      </LoadGate>
    </div>
  );
}
