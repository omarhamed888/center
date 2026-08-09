import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { StatusBanner, messageTone } from '../../components/StatusBanner';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { columnLabel } from '../../modules/catalog';

export function GroupSessionsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const { options } = useOptions(['subjects']);
  const [form, setForm] = useState({
    group_id: '',
    subject_id: '',
    start_date: new Date().toISOString().slice(0, 10),
    start_time: '16:00',
  });
  const groupsState = useAsyncData(() => listResource('/groups/groups', { limit: 200 }), []);
  const state = useAsyncData(() => listResource('/groups/group-sessions', { limit: 100 }), [reloadKey]);

  const groupChoices = useMemo(() => {
    if (groupsState.status !== 'ready') return [];
    return groupsState.data.filter((group) => {
      const subjectIds = Array.isArray(group.subject_ids) ? group.subject_ids.map(String) : [];
      return group.active !== false && subjectIds.length > 0;
    });
  }, [groupsState]);

  const subjectChoices = useMemo(() => {
    const selectedGroup = groupChoices.find((group) => String(group.id) === form.group_id);
    const allowed = new Set(
      Array.isArray(selectedGroup?.subject_ids) ? selectedGroup.subject_ids.map(String) : [],
    );
    return (options.subjects ?? []).filter((subject) => allowed.has(subject.value));
  }, [form.group_id, groupChoices, options.subjects]);

  useEffect(() => {
    if (!form.subject_id || subjectChoices.some((subject) => subject.value === form.subject_id)) return;
    setForm((current) => ({ ...current, subject_id: '' }));
  }, [form.subject_id, subjectChoices]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    setIsError(false);
    try {
      await createResource('/groups/group-sessions', form);
      setMessage('تم إنشاء الحصة.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الإنشاء.');
      setIsError(true);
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
            {groupChoices.map((group) => (
              <option key={String(group.id)} value={String(group.id)}>{String(group.name ?? group.id)}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>المادة *</span>
          <select
            required
            value={form.subject_id}
            disabled={!form.group_id}
            onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}
          >
            <option value="">—</option>
            {subjectChoices.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <span className="field-empty-hint">
            {form.group_id ? 'تظهر مواد المجموعة المسندة إلى مدرس فقط.' : 'اختر المجموعة أولًا.'}
          </span>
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
      {groupsState.status === 'ready' && groupChoices.length === 0 ? (
        <StatusBanner tone="error">لا توجد مجموعة مرتبطة بمواد ومدرسين. راجع إعداد المجموعة أولًا.</StatusBanner>
      ) : null}
      {message ? <StatusBanner tone={messageTone(message, isError)}>{message}</StatusBanner> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], [
            'session_date',
            'start_time',
            'end_time',
            'group_name',
            'subject_name',
            'teacher_name',
          ]);
          return (
            <DataTable<NamedRow>
              rows={rows}
              rowKey={(row, i) => rowId(row as Record<string, unknown>, i)}
              columns={[
                ...keys.map((key) => ({ key, header: columnLabel(key), render: (r: NamedRow) => formatCell(r[key], key) })),
                {
                  key: 'actions',
                  header: 'إجراء',
                  render: (r) => (
                    <div className="row-actions">
                      <Link className="btn ghost small" to={`/student-affairs/group-sessions/${r.id}`}>حضور / متابعة</Link>
                      <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => {
                        if (!(await confirmDelete({ title: 'حذف الحصة', subject: `الحصة رقم ${r.id}` }))) return;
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
