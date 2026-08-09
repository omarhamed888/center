import { useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { columnLabel } from '../../modules/catalog';

type NotificationRow = Record<string, unknown> & { id?: string };

function unwrap(payload: unknown): NotificationRow[] {
  if (Array.isArray(payload)) return payload as NotificationRow[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as NotificationRow[];
    if (Array.isArray(obj.items)) return obj.items as NotificationRow[];
  }
  return [];
}

export function NotificationsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const state = useAsyncData(
    async () => unwrap(await apiFetch<unknown>('/integrations/notifications', { query: { limit: 50 } })),
    [reloadKey],
  );

  async function markSeen(id: string) {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/integrations/notifications/${id}/mark-as-seen`, { method: 'POST' });
      setMessage('تم تعليم الإشعار كمقروء.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر التحديث.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="الإشعارات" subtitle="GET /integrations/notifications" />
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows);
          return (
            <DataTable<NotificationRow>
              rows={rows}
              rowKey={(row, i) => rowId(row, i)}
              columns={[
                ...keys.map((key) => ({
                  key,
                  header: columnLabel(key),
                  render: (r: NotificationRow) => formatCell(r[key], key),
                })),
                {
                  key: 'actions',
                  header: 'إجراء',
                  render: (r) =>
                    r.id ? (
                      <button
                        type="button"
                        className="btn ghost small"
                        disabled={busy}
                        onClick={() => void markSeen(String(r.id))}
                      >
                        تعليم كمقروء
                      </button>
                    ) : (
                      '—'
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
