import { useState } from 'react';
import { ApiError, apiFetchBlob } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';

export function TeacherTransactionsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['academicYears', 'teachers', 'groups', 'subjects', 'paymentStatuses']);
  const [form, setForm] = useState({
    academic_year_id: '',
    billing_month: new Date().toISOString().slice(0, 7),
  });
  const [lines, setLines] = useState([
    {
      teacher_id: '',
      group_id: '',
      subject_id: '',
      amount: '0',
      paid: '0',
      bonus: '0',
      discounted: '0',
      payment_status_id: '',
      payment_type: 'salary',
    },
  ]);
  const state = useAsyncData(() => listResource('/financials/teacher-transactions', { limit: 100 }), [reloadKey]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/financials/teacher-transactions', {
        ...form,
        lines: lines.map((l) => ({
          teacher_id: l.teacher_id,
          group_id: l.group_id || null,
          subject_id: l.subject_id || null,
          amount: Number(l.amount),
          paid: Number(l.paid),
          bonus: Number(l.bonus),
          discounted: Number(l.discounted),
          payment_status_id: l.payment_status_id,
          payment_type: l.payment_type,
        })),
      });
      setMessage('تم حفظ معاملة المعلم.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="دفع المدرسين بالمجموعة" subtitle="مطابقة PHP teacher-group-transactions" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>العام الدراسي *</span><select required value={form.academic_year_id} onChange={(e) => setForm((f) => ({ ...f, academic_year_id: e.target.value }))}><option value="">—</option>{(options.academicYears ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>شهر الفاتورة *</span><input type="month" required value={form.billing_month} onChange={(e) => setForm((f) => ({ ...f, billing_month: e.target.value }))} /></label>
        <div className="full panel nested">
          <h3>بنود الدفع</h3>
          {lines.map((line, index) => (
            <div key={index} className="panel nested" style={{ marginBottom: 8 }}>
              <div className="pair-row" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                <select required value={line.teacher_id} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, teacher_id: e.target.value } : r))}><option value="">معلم</option>{(options.teachers ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                <select value={line.group_id} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, group_id: e.target.value } : r))}><option value="">مجموعة</option>{(options.groups ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                <select value={line.subject_id} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, subject_id: e.target.value } : r))}><option value="">مادة</option>{(options.subjects ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              </div>
              <div className="pair-row" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr 1fr auto' }}>
                <input type="number" value={line.amount} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, amount: e.target.value } : r))} placeholder="المبلغ" />
                <input type="number" value={line.paid} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, paid: e.target.value } : r))} placeholder="مدفوع" />
                <input type="number" value={line.bonus} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, bonus: e.target.value } : r))} placeholder="بونص" />
                <input type="number" value={line.discounted} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, discounted: e.target.value } : r))} placeholder="خصم" />
                <select required value={line.payment_status_id} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, payment_status_id: e.target.value } : r))}><option value="">حالة</option>{(options.paymentStatuses ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                <input value={line.payment_type} onChange={(e) => setLines((rows) => rows.map((r, i) => i === index ? { ...r, payment_type: e.target.value } : r))} placeholder="نوع الدفع" />
                <button type="button" className="btn ghost small" disabled={lines.length === 1} onClick={() => setLines((rows) => rows.filter((_, i) => i !== index))}>حذف</button>
              </div>
            </div>
          ))}
          <button type="button" className="btn ghost" onClick={() => setLines((rows) => [...rows, { teacher_id: '', group_id: '', subject_id: '', amount: '0', paid: '0', bonus: '0', discounted: '0', payment_status_id: '', payment_type: 'salary' }])}>+ بند</button>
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
                  {r.id ? <button type="button" className="btn ghost small" onClick={() => {
                    void apiFetchBlob(`/financials/teacher-transactions/${r.id}/pdf`).then(({ blob, filename }) => {
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = filename ?? 'teacher-tx.pdf';
                      a.click();
                      URL.revokeObjectURL(url);
                    });
                  }}>PDF</button> : null}
                  {r.id ? <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => {
                    if (!window.confirm(`حذف #${r.id}?`)) return;
                    void deleteResource('/financials/teacher-transactions', String(r.id)).then(() => { setMessage('تم الحذف'); setReloadKey((k) => k + 1); });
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
