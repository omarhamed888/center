import { useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import type { Option } from '../../api/options';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { StatusBanner, messageTone } from '../../components/StatusBanner';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { columnLabel } from '../../modules/catalog';

export function ExpensesPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [typeReloadKey, setTypeReloadKey] = useState(0);
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [form, setForm] = useState({
    expenses_type_id: '',
    value: '',
    note: '',
    finance_date: new Date().toISOString().slice(0, 10),
  });
  const typeState = useAsyncData(
    () => apiFetch<Option[]>('/financials/expenses/options/types'),
    [typeReloadKey],
  );
  const expenseTypes = typeState.status === 'ready' ? typeState.data : [];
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

  async function onCreateType() {
    if (!newTypeName.trim()) {
      setStatus('اكتب اسم نوع المصروف أولًا.', true);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const option = await apiFetch<Option>('/financials/expenses/options/types', {
        method: 'POST',
        body: { name: newTypeName.trim() },
      });
      setForm((current) => ({ ...current, expenses_type_id: option.value }));
      setNewTypeName('');
      setShowTypeForm(false);
      setTypeReloadKey((key) => key + 1);
      setStatus('تم إضافة نوع المصروف ويمكنك تسجيل المصروف الآن.');
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر إضافة نوع المصروف.', true);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(row: NamedRow) {
    if (!row.id || !(await confirmDelete({ title: 'حذف المصروف', subject: `المصروف رقم ${row.id}` }))) return;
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
      <PageHeader title="المصروفات" subtitle="تسجيل ومتابعة مصروفات المركز" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>نوع المصروف *</span><select required disabled={typeState.status === 'loading'} value={form.expenses_type_id} onChange={(e) => setForm((f) => ({ ...f, expenses_type_id: e.target.value }))}><option value="">— اختر —</option>{expenseTypes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>القيمة *</span><input type="number" step="any"  min={0} required value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} /></label>
        <label className="field"><span>التاريخ</span><input type="date" value={form.finance_date} onChange={(e) => setForm((f) => ({ ...f, finance_date: e.target.value }))} /></label>
        <label className="field full"><span>ملاحظة</span><input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} /></label>
        <div className="field full">
          {expenseTypes.length === 0 && typeState.status === 'ready' ? (
            <StatusBanner tone="info">ابدأ بإضافة نوع مصروف مثل الإيجار أو الصيانة أو المرافق.</StatusBanner>
          ) : null}
          {showTypeForm || expenseTypes.length === 0 ? (
            <div className="inline-form panel nested">
              <label className="field">
                <span>اسم نوع المصروف الجديد</span>
                <input value={newTypeName} placeholder="مثال: إيجار" onChange={(event) => setNewTypeName(event.target.value)} />
              </label>
              <button className="btn ghost" type="button" disabled={busy} onClick={() => void onCreateType()}>
                إضافة النوع
              </button>
            </div>
          ) : (
            <button className="btn ghost small" type="button" onClick={() => setShowTypeForm(true)}>
              + إضافة نوع مصروف جديد
            </button>
          )}
        </div>
        <div className="form-actions"><button className="btn primary" type="submit" disabled={busy || !form.expenses_type_id}>حفظ المصروف</button></div>
      </form>
      {message ? <StatusBanner tone={messageTone(message, isError)}>{message}</StatusBanner> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], [
            'finance_date',
            'expenses_type_name',
            'value',
            'note',
          ]);
          return (
            <DataTable<NamedRow>
              rows={rows}
              empty="لا مصروفات مسجّلة. أضف من النموذج أعلاه."
              rowKey={(row, i) => rowId(row as Record<string, unknown>, i)}
              columns={[
                ...keys.map((key) => ({ key, header: columnLabel(key), render: (r: NamedRow) => formatCell(r[key], key) })),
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
