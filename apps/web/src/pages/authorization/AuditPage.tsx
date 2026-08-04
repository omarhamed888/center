import { listAuditEvents } from '../../api/authorization';
import type { AuditEvent } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function AuditPage() {
  const state = useAsyncData(() => listAuditEvents({ limit: 100 }), []);

  return (
    <div>
      <PageHeader title="سجل التدقيق" subtitle="GET /authorization/audit-events" />
      <LoadGate state={state}>
        {(page) => (
          <DataTable<AuditEvent>
            rows={page.items}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'at',
                header: 'الوقت',
                render: (r) => new Date(r.occurredAt).toLocaleString('ar'),
              },
              { key: 'category', header: 'الفئة', render: (r) => r.category },
              { key: 'type', header: 'النوع', render: (r) => r.eventType },
              { key: 'outcome', header: 'النتيجة', render: (r) => r.outcome },
              {
                key: 'actor',
                header: 'الفاعل',
                render: (r) =>
                  r.actorPrincipalType
                    ? `${r.actorPrincipalType}:${r.actorPrincipalId ?? ''}`
                    : '—',
              },
              { key: 'target', header: 'الهدف', render: (r) => r.targetKey ?? '—' },
            ]}
          />
        )}
      </LoadGate>
    </div>
  );
}
