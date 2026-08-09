import { useMemo, useState } from 'react';
import { ApiError } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { columnLabel } from '../../modules/catalog';

export function StudentGroupsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['groups', 'academicYears', 'students']);
  const [groupId, setGroupId] = useState('');
  const [yearId, setYearId] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const state = useAsyncData(() => listResource('/groups/student-groups', { limit: 200 }), [reloadKey]);
  const schedulesState = useAsyncData(
    () => listResource('/groups/group-schedules', { limit: 200 }),
    [],
  );

  const groupsWithSchedules = useMemo(() => {
    if (schedulesState.status !== 'ready') return options.groups ?? [];
    const ids = new Set(
      schedulesState.data
        .map((r) => String(r.group_id ?? ''))
        .filter(Boolean),
    );
    return (options.groups ?? []).filter((o) => ids.has(o.value));
  }, [options.groups, schedulesState]);

  const schedulesReady = schedulesState.status === 'ready';
  const noScheduledGroups = schedulesReady && groupsWithSchedules.length === 0;

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/groups/student-groups', {
        group_id: groupId,
        academic_year_id: yearId,
        student_ids: selected,
      });
      setMessage('تم ربط الطلاب بالمجموعة.');
      setSelected([]);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  function toggleStudent(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div>
      <PageHeader title="مجموعات الطلاب" subtitle="مطابقة PHP student-groups" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field">
          <span>المجموعة *</span>
          <select
            required
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            disabled={noScheduledGroups}
          >
            <option value="">—</option>
            {groupsWithSchedules.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        {noScheduledGroups ? (
          <div className="full alert info">لا مجموعات بمواعيد — أضف مواعيد أولاً</div>
        ) : null}
        <label className="field">
          <span>العام الدراسي *</span>
          <select required value={yearId} onChange={(e) => setYearId(e.target.value)}>
            <option value="">—</option>
            {(options.academicYears ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <div className="full panel nested">
          <h3>اختر الطلاب ({selected.length})</h3>
          <div className="checkbox-grid">
            {(options.students ?? []).map((o) => (
              <label key={o.value} className="check">
                <input type="checkbox" checked={selected.includes(o.value)} onChange={() => toggleStudent(o.value)} />
                <span>{o.label}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="form-actions">
          <button
            className="btn primary"
            type="submit"
            disabled={busy || selected.length === 0 || noScheduledGroups}
          >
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
                  render: (r) =>
                    r.id ? (
                      <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => {
                        if (!(await confirmDelete({ title: 'إزالة الطالب من المجموعة', subject: String(r.student_name ?? `السجل رقم ${r.id}`) }))) return;
                        void deleteResource('/groups/student-groups', String(r.id)).then(() => {
                          setMessage('تم الحذف');
                          setReloadKey((k) => k + 1);
                        });
                      }}>حذف</button>
                    ) : null,
                },
              ]}
            />
          );
        }}
      </LoadGate>
    </div>
  );
}
