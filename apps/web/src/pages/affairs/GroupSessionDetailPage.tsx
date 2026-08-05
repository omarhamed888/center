import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, apiFetch } from '../../api/client';
import { listResource } from '../../api/crud';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';

type SessionDetail = {
  id: string;
  group_id?: string;
  subject_id?: string;
  students?: Array<{ id: string; name?: string }>;
  attendances?: Array<{ student_id: string; present?: boolean }>;
  [key: string]: unknown;
};

export function GroupSessionDetailPage() {
  const { id = '' } = useParams();
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['homeworkStatuses', 'behaviors', 'dailyStudies', 'students']);
  const state = useAsyncData(async () => {
    const session = await apiFetch<SessionDetail>(`/groups/group-sessions/${id}`);
    let followUp: unknown = null;
    try {
      followUp = await apiFetch(`/groups/group-sessions/${id}/daily-follow-up`);
    } catch {
      followUp = null;
    }
    const links = await listResource<Record<string, unknown>>('/groups/student-groups', { limit: 500 });
    const groupStudentIds = new Set(
      links
        .filter((l) => String(l.group_id ?? '') === String(session.group_id ?? ''))
        .map((l) => String(l.student_id ?? '')),
    );
    return { session, followUp, groupStudentIds };
  }, [id, reloadKey]);

  const [present, setPresent] = useState<string[]>([]);
  const [follow, setFollow] = useState<Record<string, { hw: string; behavior: string; study: string }>>({});

  const studentOptions = useMemo(() => options.students ?? [], [options.students]);

  async function saveAttendance() {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/groups/group-sessions/${id}/attendance`, {
        method: 'PUT',
        body: { student_id: present },
      });
      setMessage('تم حفظ الحضور.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر حفظ الحضور.');
    } finally {
      setBusy(false);
    }
  }

  async function saveFollowUp(studentIds: string[]) {
    setBusy(true);
    setMessage(null);
    try {
      const homework_status_ids: Record<string, string> = {};
      const student_behavior_ids: Record<string, string> = {};
      const daily_study_ids: Record<string, string> = {};
      for (const sid of studentIds) {
        const row = follow[sid];
        if (!row?.hw || !row.behavior || !row.study) {
          throw new Error(`أكمل المتابعة للطالب #${sid}`);
        }
        homework_status_ids[sid] = row.hw;
        student_behavior_ids[sid] = row.behavior;
        daily_study_ids[sid] = row.study;
      }
      await apiFetch(`/groups/group-sessions/${id}/daily-follow-up`, {
        method: 'PUT',
        body: { student_ids: studentIds, homework_status_ids, student_behavior_ids, daily_study_ids },
      });
      setMessage('تم حفظ المتابعة اليومية.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError || error instanceof Error ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={`حصة #${id}`}
        subtitle="حضور + متابعة يومية (مطابقة شاشة PHP show)"
        actions={<Link className="btn ghost" to="/student-affairs/group-sessions">رجوع</Link>}
      />
      <LoadGate state={state}>
        {({ session, groupStudentIds }) => {
          const students = studentOptions.filter((s) => groupStudentIds.has(s.value) || groupStudentIds.size === 0);
          const list = students.length ? students : studentOptions;
          return (
            <div className="stack">
              <div className="panel">
                <h2>بيانات الحصة</h2>
                <pre className="json-block">{JSON.stringify(session, null, 2)}</pre>
              </div>
              <div className="panel">
                <h2>الحضور</h2>
                <div className="checkbox-grid">
                  {list.map((s) => (
                    <label key={s.value} className="check">
                      <input
                        type="checkbox"
                        checked={present.includes(s.value)}
                        onChange={() =>
                          setPresent((prev) =>
                            prev.includes(s.value) ? prev.filter((x) => x !== s.value) : [...prev, s.value],
                          )
                        }
                      />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </div>
                <div className="form-actions mt">
                  <button type="button" className="btn primary" disabled={busy} onClick={() => void saveAttendance()}>
                    حفظ الحضور
                  </button>
                </div>
              </div>
              <div className="panel">
                <h2>المتابعة اليومية</h2>
                {list.map((s) => (
                  <div key={s.value} className="pair-row" style={{ gridTemplateColumns: '1.4fr 1fr 1fr 1fr' }}>
                    <strong>{s.label}</strong>
                    <select
                      value={follow[s.value]?.hw ?? ''}
                      onChange={(e) =>
                        setFollow((f) => ({ ...f, [s.value]: { hw: e.target.value, behavior: f[s.value]?.behavior ?? '', study: f[s.value]?.study ?? '' } }))
                      }
                    >
                      <option value="">الواجب</option>
                      {(options.homeworkStatuses ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <select
                      value={follow[s.value]?.behavior ?? ''}
                      onChange={(e) =>
                        setFollow((f) => ({ ...f, [s.value]: { hw: f[s.value]?.hw ?? '', behavior: e.target.value, study: f[s.value]?.study ?? '' } }))
                      }
                    >
                      <option value="">السلوك</option>
                      {(options.behaviors ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <select
                      value={follow[s.value]?.study ?? ''}
                      onChange={(e) =>
                        setFollow((f) => ({ ...f, [s.value]: { hw: f[s.value]?.hw ?? '', behavior: f[s.value]?.behavior ?? '', study: e.target.value } }))
                      }
                    >
                      <option value="">المذاكرة</option>
                      {(options.dailyStudies ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                ))}
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn primary"
                    disabled={busy}
                    onClick={() => void saveFollowUp(list.map((s) => s.value))}
                  >
                    حفظ المتابعة
                  </button>
                </div>
              </div>
              {message ? <div className="alert info">{message}</div> : null}
            </div>
          );
        }}
      </LoadGate>
    </div>
  );
}
