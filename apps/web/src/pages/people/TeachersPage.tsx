import { listTeachers } from '../../api/people';
import type { PersonListItem } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function TeachersPage() {
  const state = useAsyncData(() => listTeachers({ limit: 50 }), []);

  return (
    <div>
      <PageHeader title="المعلمون" subtitle="GET /people/teachers" />
      <LoadGate state={state}>
        {(rows) => (
          <DataTable<PersonListItem>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              { key: 'id', header: 'المعرّف', render: (r) => r.id },
              { key: 'code', header: 'الكود', render: (r) => r.code ?? '—' },
              { key: 'name', header: 'الاسم', render: (r) => r.name },
              { key: 'user', header: 'اسم المستخدم', render: (r) => r.user_name },
              { key: 'phone', header: 'الهاتف', render: (r) => r.phone },
              { key: 'role', header: 'الدور', render: (r) => r.role ?? '—' },
              {
                key: 'active',
                header: 'نشط',
                render: (r) => (
                  <span className={r.active ? 'badge ok' : 'badge off'}>
                    {r.active ? 'نشط' : 'موقوف'}
                  </span>
                ),
              },
            ]}
          />
        )}
      </LoadGate>
    </div>
  );
}
