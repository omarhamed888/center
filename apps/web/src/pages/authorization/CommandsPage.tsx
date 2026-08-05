import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { getSystemState, listJobTitles, listPrincipals, listRoles } from '../../api/authorization';
import type { PrincipalType } from '../../api/types';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function AuthorizationCommandsPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const meta = useAsyncData(async () => {
    const [system, jobTitles, roles, principals] = await Promise.all([
      getSystemState(),
      listJobTitles({ limit: 50 }),
      listRoles({ limit: 50 }),
      listPrincipals({ limit: 50 }),
    ]);
    return { system, jobTitles, roles, principals };
  }, []);

  const [jobForm, setJobForm] = useState({
    subjectPrincipalType: 'admin' as PrincipalType,
    subjectPrincipalId: '1',
    newJobTitleId: '',
    expectedPrincipalVersion: '',
    reasonCode: 'admin_ui',
  });

  const [suspendForm, setSuspendForm] = useState({
    subjectPrincipalType: 'admin' as PrincipalType,
    subjectPrincipalId: '1',
    expectedPrincipalVersion: '',
    reasonCode: 'admin_ui',
  });

  async function postCommand(path: string, body: Record<string, unknown>) {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/authorization/commands/${path}`, { method: 'POST', body });
      setMessage(`تم تنفيذ الأمر: ${path}`);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'فشل الأمر.');
    } finally {
      setBusy(false);
    }
  }

  async function onChangeJobTitle(event: FormEvent) {
    event.preventDefault();
    if (meta.status !== 'ready') return;
    await postCommand('change-primary-job-title', {
      ...jobForm,
      expectedGlobalVersion: meta.data.system.globalVersion,
      expectedPrincipalVersion: jobForm.expectedPrincipalVersion,
    });
  }

  async function onSuspend(event: FormEvent) {
    event.preventDefault();
    if (meta.status !== 'ready') return;
    await postCommand('suspend-principal', {
      ...suspendForm,
      expectedGlobalVersion: meta.data.system.globalVersion,
      expectedPrincipalVersion: suspendForm.expectedPrincipalVersion,
    });
  }

  return (
    <div>
      <PageHeader
        title="أوامر التفويض"
        subtitle="POST /authorization/commands/*"
      />
      <LoadGate state={meta}>
        {(data) => (
          <div className="stack">
            <div className="panel">
              <h2>إصدار النظام</h2>
              <p className="muted">globalVersion: {data.system.globalVersion}</p>
              <p className="muted">اختر principalVersion من قائمة المسؤولين أدناه.</p>
            </div>

            <form className="form-grid panel" onSubmit={(e) => void onChangeJobTitle(e)}>
              <h2 className="full">تغيير المسمى الوظيفي الأساسي</h2>
              <label className="field">
                <span>نوع المسؤول</span>
                <select
                  value={jobForm.subjectPrincipalType}
                  onChange={(e) =>
                    setJobForm((f) => ({
                      ...f,
                      subjectPrincipalType: e.target.value as PrincipalType,
                    }))
                  }
                >
                  <option value="admin">admin</option>
                  <option value="teacher">teacher</option>
                  <option value="student">student</option>
                </select>
              </label>
              <label className="field">
                <span>معرّف المسؤول</span>
                <input
                  value={jobForm.subjectPrincipalId}
                  required
                  onChange={(e) => setJobForm((f) => ({ ...f, subjectPrincipalId: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>المسمى الجديد</span>
                <select
                  value={jobForm.newJobTitleId}
                  required
                  onChange={(e) => setJobForm((f) => ({ ...f, newJobTitleId: e.target.value }))}
                >
                  <option value="">—</option>
                  {data.jobTitles.items.map((jt) => (
                    <option key={jt.id} value={jt.id}>
                      {jt.displayName} ({jt.id})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>expectedPrincipalVersion</span>
                <input
                  value={jobForm.expectedPrincipalVersion}
                  required
                  onChange={(e) =>
                    setJobForm((f) => ({ ...f, expectedPrincipalVersion: e.target.value }))
                  }
                />
              </label>
              <div className="form-actions">
                <button className="btn primary" type="submit" disabled={busy}>
                  تنفيذ
                </button>
              </div>
            </form>

            <form className="form-grid panel" onSubmit={(e) => void onSuspend(e)}>
              <h2 className="full">تعليق مسؤول</h2>
              <label className="field">
                <span>نوع المسؤول</span>
                <select
                  value={suspendForm.subjectPrincipalType}
                  onChange={(e) =>
                    setSuspendForm((f) => ({
                      ...f,
                      subjectPrincipalType: e.target.value as PrincipalType,
                    }))
                  }
                >
                  <option value="admin">admin</option>
                  <option value="teacher">teacher</option>
                  <option value="student">student</option>
                </select>
              </label>
              <label className="field">
                <span>معرّف المسؤول</span>
                <input
                  value={suspendForm.subjectPrincipalId}
                  required
                  onChange={(e) =>
                    setSuspendForm((f) => ({ ...f, subjectPrincipalId: e.target.value }))
                  }
                />
              </label>
              <label className="field">
                <span>expectedPrincipalVersion</span>
                <input
                  value={suspendForm.expectedPrincipalVersion}
                  required
                  onChange={(e) =>
                    setSuspendForm((f) => ({ ...f, expectedPrincipalVersion: e.target.value }))
                  }
                />
              </label>
              <div className="form-actions">
                <button className="btn primary" type="submit" disabled={busy}>
                  تعليق
                </button>
              </div>
            </form>

            <div className="panel">
              <h2>المسؤولون (نسخ الإصدارات)</h2>
              <pre className="json-block">
                {JSON.stringify(
                  data.principals.items.map((p) => ({
                    type: p.principalType,
                    id: p.principalId,
                    version: p.authorizationVersion,
                    status: p.authorizationStatus,
                    jobTitleId: p.primaryJobTitleId,
                  })),
                  null,
                  2,
                )}
              </pre>
              <h2>الأدوار</h2>
              <pre className="json-block">
                {JSON.stringify(
                  data.roles.items.map((r) => ({ id: r.id, key: r.roleKey, version: r.rowVersion })),
                  null,
                  2,
                )}
              </pre>
            </div>
            {message ? <div className="alert info">{message}</div> : null}
          </div>
        )}
      </LoadGate>
    </div>
  );
}
