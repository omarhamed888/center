import { useState } from 'react';
import { ApiError, apiFetchBlob } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';

export function GroupTransactionsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['groups', 'academicYears', 'students', 'paymentStatuses']);
  const [form, setForm] = useState({
    group_id: '',
    academic_year_id: '',
    billing_month: new Date().toISOString().slice(0, 7),
    amount: '100',
  });
  const [lines, setLines] = useState([{ student_id: '', paid: '0', remain: '100', payment_status_id: '' }]);
  const state = useAsyncData(() => listResource('/financials/group-transactions', { limit: 100 }), [reloadKey]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/financials/group-transactions', {
        ...form,
        amount: Number(form.amount),
        students: lines.map((l) => ({
          student_id: l.student_id,
          paid: Number(l.paid),
          remain: Number(l.remain),
          payment_status_id: l.payment_status_id,
        })),
      });
      setMessage('تم حفظ معاملة المجموعة.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  async function downloadPdf(id: string) {
    try {
      const { blob, filename } = await apiFetchBlob(`/financials/group-transactions/${id}/pdf`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename ?? `group-tx-${id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر PDF.');
    }
  }

  return (
    <div>
      <PageHeader title="معاملات بالمجموعة" subtitle="مطابقة PHP group-transactions" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>المجموعة *</span><select required value={form.group_id} onChange={(e) => setForm((f) => ({ ...f, group_id: e.target.value }))}><option value="">—</option>{(options.groups ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>العام الدراسي *</span><select required value={form.academic_year_id} onChange={(e) => setForm((f) => ({ ...f, academic_year_id: e.target.value }))}><option value="">—</option>{(options.academicYears ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>شهر الفاتورة *</span><input type="month" required value={form.billing_month} onChange={(e) => setForm((f) => ({ ...f, billing_month: e.target.value }))} /></label>
        <label className="field"><span>المبلغ المستحق *</span><input type="number" required value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></label>
        <div className="full panel nested">
          <h3>طلاب المعاملة</h3>
          {lines.map((line, index) => (
            <div className="pair-row" key={index} style={{ gridTemplateColumns: '1.4fr 1fr 1fr 1fr auto' }}>
              <select required value={line.student_id} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, student_id: e.target.value } : r))}><option value="">طالب</option>{(options.students ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              <input type="number" value={line.paid} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, paid: e.target.value } : r))} placeholder="مدفوع" />
              <input type="number" value={line.remain} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, remain: e.target.value } : r))} placeholder="متبقي" />
              <select required value={line.payment_status_id} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, payment_status_id: e.target.value } : r))}><option value="">حالة</option>{(options.paymentStatuses ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              <button type="button" className="btn ghost small" disabled={lines.length === 1} onClick={() => setLines((rows) => rows.filter((_, i) => i !== index))}>حذف</button>
            </div>
          ))}
          <button type="button" className="btn ghost" onClick={() => setLines((rows) => [...rows, { student_id: '', paid: '0', remain: form.amount, payment_status_id: '' }])}>+ طالب</button>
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
              { key: 'actions', header: 'إجراء', render: (r) => (
                <div className="row-actions">
                  {r.id ? <button type="button" className="btn ghost small" onClick={() => void downloadPdf(String(r.id))}>PDF</button> : null}
                  {r.id ? <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => {
                    if (!window.confirm(`حذف #${r.id}?`)) return;
                    void deleteResource('/financials/group-transactions', String(r.id)).then(() => { setMessage('تم الحذف'); setReloadKey((k) => k + 1); });
                  }}>حذف</button> : null}
                </div>
              ) },
            ]} />
          );
        }}
      </LoadGate>
    </div>
  );
}
