import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';

export function GroupSessionsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['groups', 'subjects']);
  const [form, setForm] = useState({
    group_id: '',
    subject_id: '',
    start_date: new Date().toISOString().slice(0, 10),
    start_time: '16:00',
  });
  const state = useAsyncData(() => listResource('/groups/group-sessions', { limit: 100 }), [reloadKey]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/groups/group-sessions', form);
      setMessage('تم إنشاء الحصة.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الإنشاء.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="الحصص و المتابعة اليومية" subtitle="مطابقة PHP group-sessions" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field">
          <span>المجموعة *</span>
          <select required value={form.group_id} onChange={(e) => setForm((f) => ({ ...f, group_id: e.target.value }))}>
            <option value="">—</option>
            {(options.groups ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>المادة *</span>
          <select required value={form.subject_id} onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}>
            <option value="">—</option>
            {(options.subjects ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>التاريخ</span>
          <input type="date" value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} />
        </label>
        <label className="field">
          <span>الوقت</span>
          <input type="time" value={form.start_time} onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))} />
        </label>
        <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>إنشاء حصة</button></div>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], ['id', 'group_id', 'subject_id', 'session_date', 'start_time']);
          return (
            <DataTable<NamedRow>
              rows={rows}
              rowKey={(row, i) => rowId(row as Record<string, unknown>, i)}
              columns={[
                ...keys.map((key) => ({ key, header: key, render: (r: NamedRow) => formatCell(r[key]) })),
                {
                  key: 'actions',
                  header: 'إجراء',
                  render: (r) => (
                    <div className="row-actions">
                      <Link className="btn ghost small" to={`/student-affairs/group-sessions/${r.id}`}>حضور / متابعة</Link>
                      <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => {
                        if (!window.confirm(`حذف #${r.id}?`)) return;
                        void deleteResource('/groups/group-sessions', String(r.id)).then(() => {
                          setMessage('تم الحذف');
                          setReloadKey((k) => k + 1);
                        });
                      }}>حذف</button>
                    </div>
                  ),
                },
              ]}
            />
          );
        }}
      </LoadGate>
    </div>
  );
}
