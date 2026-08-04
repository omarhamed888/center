import { listJobTitles } from '../../api/authorization';
import type { JobTitle } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function JobTitlesPage() {
  const state = useAsyncData(() => listJobTitles({ limit: 100 }), []);

  return (
    <div>
      <PageHeader title="المسميات الوظيفية" subtitle="GET /authorization/job-titles" />
      <LoadGate state={state}>
        {(page) => (
          <DataTable<JobTitle>
            rows={page.items}
            rowKey={(row) => row.id}
            columns={[
              { key: 'id', header: 'المعرّف', render: (r) => r.id },
              { key: 'key', header: 'المفتاح', render: (r) => r.jobTitleKey },
              { key: 'name', header: 'الاسم', render: (r) => r.displayName },
              { key: 'type', header: 'النوع', render: (r) => r.principalType },
              { key: 'status', header: 'الحالة', render: (r) => r.status },
              {
                key: 'protected',
                header: 'محمي',
                render: (r) => (r.isProtected ? 'نعم' : 'لا'),
              },
            ]}
          />
        )}
      </LoadGate>
    </div>
  );
}
