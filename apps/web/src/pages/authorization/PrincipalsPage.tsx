import { listPrincipals } from '../../api/authorization';
import type { Principal } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function PrincipalsPage() {
  const state = useAsyncData(() => listPrincipals({ limit: 100 }), []);

  return (
    <div>
      <PageHeader title="المسؤولون (Principals)" subtitle="GET /authorization/principals" />
      <LoadGate state={state}>
        {(page) => (
          <DataTable<Principal>
            rows={page.items}
            rowKey={(row) => `${row.principalType}:${row.principalId}`}
            columns={[
              { key: 'type', header: 'النوع', render: (r) => r.principalType },
              { key: 'id', header: 'المعرّف', render: (r) => r.principalId },
              {
                key: 'job',
                header: 'المسمى الوظيفي',
                render: (r) => r.primaryJobTitleId ?? '—',
              },
              { key: 'status', header: 'الحالة', render: (r) => r.authorizationStatus },
              {
                key: 'protected',
                header: 'محمي',
                render: (r) => (r.isProtected ? 'نعم' : 'لا'),
              },
              { key: 'version', header: 'الإصدار', render: (r) => r.authorizationVersion },
            ]}
          />
        )}
      </LoadGate>
    </div>
  );
}
