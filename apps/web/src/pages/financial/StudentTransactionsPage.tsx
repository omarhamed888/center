import { useState } from 'react';
import { ApiError, apiFetch, apiFetchBlob } from '../../api/client';
import { createResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';

export function StudentTransactionsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['groups', 'students', 'academicYears', 'paymentStatuses']);
  const [form, setForm] = useState({
    group_id: '',
    student_id: '',
    academic_year_id: '',
    amount: '100',
  });
  const [months, setMonths] = useState([
    {
      billing_month: new Date().toISOString().slice(0, 7),
      paid: '0',
      remain: '100',
      payment_status_id: '',
      discounted: '0',
    },
  ]);
  const state = useAsyncData(() => listResource('/financials/student-transactions', { limit: 100 }), [reloadKey]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/financials/student-transactions', {
        ...form,
        amount: Number(form.amount),
        months: months.map((m) => ({
          billing_month: m.billing_month,
          paid: Number(m.paid),
          remain: Number(m.remain),
          payment_status_id: m.payment_status_id,
          discounted: Number(m.discounted),
        })),
      });
      setMessage('تم حفظ معاملة الطالب.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="معاملات بالطالب" subtitle="مطابقة PHP student-transactions" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>المجموعة *</span><select required value={form.group_id} onChange={(e) => setForm((f) => ({ ...f, group_id: e.target.value }))}><option value="">—</option>{(options.groups ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>الطالب *</span><select required value={form.student_id} onChange={(e) => setForm((f) => ({ ...f, student_id: e.target.value }))}><option value="">—</option>{(options.students ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>العام الدراسي *</span><select required value={form.academic_year_id} onChange={(e) => setForm((f) => ({ ...f, academic_year_id: e.target.value }))}><option value="">—</option>{(options.academicYears ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>المبلغ *</span><input type="number" required value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></label>
        <div className="full panel nested">
          <h3>أشهر الفاتورة</h3>
          {months.map((m, index) => (
            <div className="pair-row" key={index} style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr auto' }}>
              <input type="month" required value={m.billing_month} onChange={(e) => setMonths((rows) => rows.map((r, i) => i === index ? { ...r, billing_month: e.target.value } : r))} />
              <input type="number" value={m.paid} onChange={(e) => setMonths((rows) => rows.map((r, i) => i === index ? { ...r, paid: e.target.value } : r))} placeholder="مدفوع" />
              <input type="number" value={m.remain} onChange={(e) => setMonths((rows) => rows.map((r, i) => i === index ? { ...r, remain: e.target.value } : r))} placeholder="متبقي" />
              <input type="number" value={m.discounted} onChange={(e) => setMonths((rows) => rows.map((r, i) => i === index ? { ...r, discounted: e.target.value } : r))} placeholder="خصم" />
              <select required value={m.payment_status_id} onChange={(e) => setMonths((rows) => rows.map((r, i) => i === index ? { ...r, payment_status_id: e.target.value } : r))}><option value="">حالة</option>{(options.paymentStatuses ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              <button type="button" className="btn ghost small" disabled={months.length === 1} onClick={() => setMonths((rows) => rows.filter((_, i) => i !== index))}>حذف</button>
            </div>
          ))}
          <button type="button" className="btn ghost" onClick={() => setMonths((rows) => [...rows, { billing_month: form.amount ? new Date().toISOString().slice(0, 7) : '', paid: '0', remain: form.amount, payment_status_id: '', discounted: '0' }])}>+ شهر</button>
        </div>
        <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>حفظ</button></div>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[]);
          return (
            <DataTable<NamedRow> rows={rows} rowKey={(row, i) => rowId(row as Record<string, unknown>, i)} columns={[
              ...keys.map((key) => ({ key, header: key, render: (r: NamedRow) => formatCell(r[key]) })),
              { key: 'actions', header: 'إجراء', render: (r) => {
                const g = String(r.group_id ?? '');
                const s = String(r.student_id ?? '');
                const y = String(r.academic_year_id ?? '');
                if (!g || !s || !y) return '—';
                return (
                  <div className="row-actions">
                    <button type="button" className="btn ghost small" onClick={() => {
                      void apiFetchBlob(`/financials/student-transactions/${g}/${s}/${y}/pdf`).then(({ blob, filename }) => {
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = filename ?? 'student-tx.pdf';
                        a.click();
                        URL.revokeObjectURL(url);
                      }).catch((err: unknown) => setMessage(err instanceof ApiError ? err.message : 'تعذر PDF'));
                    }}>PDF</button>
                    <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => {
                      if (!window.confirm(`حذف معاملة الطالب ${s}؟`)) return;
                      void apiFetch(`/financials/student-transactions/${g}/${s}/${y}`, { method: 'DELETE' })
                        .then(() => { setMessage('تم الحذف'); setReloadKey((k) => k + 1); })
                        .catch((err: unknown) => setMessage(err instanceof ApiError ? err.message : 'تعذر الحذف'));
                    }}>حذف</button>
                  </div>
                );
              } },
            ]} />
          );
        }}
      </LoadGate>
    </div>
  );
}
