import { useEffect, useMemo, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import type { Option } from '../../api/options';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { columnLabel } from '../../modules/catalog';

const DAYS = [
  { value: 6, label: 'السبت' },
  { value: 0, label: 'الأحد' },
  { value: 1, label: 'الإثنين' },
  { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' },
  { value: 4, label: 'الخميس' },
  { value: 5, label: 'الجمعة' },
];

type GroupDetail = {
  id: string;
  subject_ids?: string[];
};

export function GroupSchedulesPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['groups', 'subjects']);
  const [form, setForm] = useState({ group_id: '', subject_id: '' });
  const [slots, setSlots] = useState([{ day_of_week: 6, start_time: '16:00', end_time: '18:00' }]);
  const [groupSubjects, setGroupSubjects] = useState<string[]>([]);
  const [groupLoading, setGroupLoading] = useState(false);

  const state = useAsyncData(() => listResource('/groups/group-schedules', { limit: 200 }), [reloadKey]);
  const scheduleRows = state.status === 'ready' ? state.data : [];

  const scheduledSubjectIds = useMemo(() => {
    if (!form.group_id) return new Set<string>();
    return new Set(
      scheduleRows
        .filter((r) => String(r.group_id ?? '') === form.group_id)
        .map((r) => String(r.subject_id ?? ''))
        .filter(Boolean),
    );
  }, [form.group_id, scheduleRows]);

  const availableSubjects: Option[] = useMemo(() => {
    const all = options.subjects ?? [];
    const allowed = new Set(groupSubjects);
    return all.filter(
      (o) => allowed.has(o.value) && !scheduledSubjectIds.has(o.value),
    );
  }, [options.subjects, groupSubjects, scheduledSubjectIds]);

  const noSubjectsLeft =
    Boolean(form.group_id) &&
    !groupLoading &&
    state.status === 'ready' &&
    availableSubjects.length === 0;

  useEffect(() => {
    let cancelled = false;
    if (!form.group_id) {
      setGroupSubjects([]);
      setGroupLoading(false);
      return;
    }
    setGroupLoading(true);
    void apiFetch<GroupDetail>(`/groups/groups/${form.group_id}`)
      .then((group) => {
        if (cancelled) return;
        setGroupSubjects((group.subject_ids ?? []).map(String));
      })
      .catch(() => {
        if (!cancelled) setGroupSubjects([]);
      })
      .finally(() => {
        if (!cancelled) setGroupLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [form.group_id]);

  useEffect(() => {
    if (!form.subject_id) return;
    if (!availableSubjects.some((o) => o.value === form.subject_id)) {
      setForm((f) => ({ ...f, subject_id: '' }));
    }
  }, [availableSubjects, form.subject_id]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (noSubjectsLeft || !form.subject_id) return;
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/groups/group-schedules', {
        ...form,
        time_slots: slots.map((s) => ({
          day_of_week: Number(s.day_of_week),
          start_time: s.start_time,
          end_time: s.end_time,
        })),
      });
      setMessage('تم حفظ الجدول.');
      setForm((f) => ({ ...f, subject_id: '' }));
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="مواعيد المجموعات" subtitle="مطابقة PHP group-schedules" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field">
          <span>المجموعة *</span>
          <select
            required
            value={form.group_id}
            onChange={(e) =>
              setForm({ group_id: e.target.value, subject_id: '' })
            }
          >
            <option value="">—</option>
            {(options.groups ?? []).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        {noSubjectsLeft ? (
          <div className="full alert info">
            كل مواد المجموعة لها مواعيد — عدّل من القائمة
          </div>
        ) : (
          <label className="field">
            <span>المادة *</span>
            <select
              required
              disabled={!form.group_id || groupLoading}
              value={form.subject_id}
              onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}
            >
              <option value="">—</option>
              {availableSubjects.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
        )}
        {!noSubjectsLeft ? (
          <div className="full panel nested">
            <h3>المواعيد</h3>
            {slots.map((slot, index) => (
              <div className="pair-row" key={index} style={{ gridTemplateColumns: '1fr 1fr 1fr auto' }}>
                <select
                  value={slot.day_of_week}
                  onChange={(e) =>
                    setSlots((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, day_of_week: Number(e.target.value) } : r)),
                    )
                  }
                >
                  {DAYS.map((d) => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </select>
                <input type="time" value={slot.start_time} onChange={(e) => setSlots((rows) => rows.map((r, i) => (i === index ? { ...r, start_time: e.target.value } : r)))} />
                <input type="time" value={slot.end_time} onChange={(e) => setSlots((rows) => rows.map((r, i) => (i === index ? { ...r, end_time: e.target.value } : r)))} />
                <button type="button" className="btn ghost small" disabled={slots.length === 1} onClick={() => setSlots((rows) => rows.filter((_, i) => i !== index))}>حذف</button>
              </div>
            ))}
            <button type="button" className="btn ghost" onClick={() => setSlots((rows) => [...rows, { day_of_week: 6, start_time: '16:00', end_time: '18:00' }])}>+ موعد</button>
          </div>
        ) : null}
        <div className="form-actions">
          <button className="btn primary" disabled={busy || noSubjectsLeft || !form.subject_id} type="submit">
            حفظ
          </button>
        </div>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[]);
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
                    <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => {
                      const gid = String(r.group_id ?? '');
                      const sid = String(r.subject_id ?? '');
                      if (!gid || !sid) return;
                      if (!(await confirmDelete({ title: 'حذف موعد المجموعة', subject: String(r.group_name ?? 'الجدول المحدد') }))) return;
                      void deleteResource(`/groups/group-schedules/${gid}`, sid).then(() => {
                        setMessage('تم الحذف');
                        setReloadKey((k) => k + 1);
                      }).catch((err: unknown) => setMessage(err instanceof ApiError ? err.message : 'تعذر الحذف'));
                    }}>حذف</button>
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
