import { listRoles } from '../../api/authorization';
import type { Role } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function RolesPage() {
  const state = useAsyncData(() => listRoles({ limit: 100 }), []);

  return (
    <div>
      <PageHeader title="الأدوار" subtitle="GET /authorization/roles" />
      <LoadGate state={state}>
        {(page) => (
          <DataTable<Role>
            rows={page.items}
            rowKey={(row) => row.id}
            columns={[
              { key: 'id', header: 'المعرّف', render: (r) => r.id },
              { key: 'key', header: 'المفتاح', render: (r) => r.roleKey },
              { key: 'name', header: 'الاسم', render: (r) => r.displayName },
              { key: 'type', header: 'النوع', render: (r) => r.principalType },
              { key: 'kind', header: 'الصنف', render: (r) => r.roleKind },
              { key: 'status', header: 'الحالة', render: (r) => r.status },
              {
                key: 'super',
                header: 'سوبر',
                render: (r) => (r.isSuperAdministrator ? 'نعم' : 'لا'),
              },
            ]}
          />
        )}
      </LoadGate>
    </div>
  );
}
