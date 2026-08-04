import { useState, type FormEvent } from 'react';
import { changeDepartmentActive, createDepartment, listDepartments } from '../../api/departments';
import { ApiError } from '../../api/client';
import type { Department } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function DepartmentsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const state = useAsyncData(() => listDepartments({ limit: 50 }), [reloadKey]);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createDepartment(name.trim());
      setName('');
      setMessage('تم إنشاء القسم.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الإنشاء.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(row: Department) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await changeDepartmentActive(row.id, !row.active);
      setMessage(result.text);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر التحديث.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="الأقسام" subtitle="GET/POST /settings/departments" />
      <form className="inline-form panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field grow">
          <span>اسم قسم جديد</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <button className="btn primary" type="submit" disabled={busy || !name.trim()}>
          إضافة
        </button>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => (
          <DataTable<Department>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              { key: 'id', header: 'المعرّف', render: (r) => r.id },
              { key: 'name', header: 'الاسم', render: (r) => r.name },
              { key: 'locale', header: 'اللغة', render: (r) => r.locale },
              {
                key: 'active',
                header: 'نشط',
                render: (r) => (
                  <span className={r.active ? 'badge ok' : 'badge off'}>
                    {r.active ? 'نشط' : 'موقوف'}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: 'إجراء',
                render: (r) => (
                  <button
                    type="button"
                    className="btn ghost small"
                    disabled={busy}
                    onClick={() => void toggleActive(r)}
                  >
                    {r.active ? 'إيقاف' : 'تفعيل'}
                  </button>
                ),
              },
            ]}
          />
        )}
      </LoadGate>
    </div>
  );
}
