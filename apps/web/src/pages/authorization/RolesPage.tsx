import { useMemo, useState } from 'react';
import { ApiError } from '../../api/client';
import {
  getRole,
  getSystemState,
  listAllCatalogCells,
  listRoles,
  setRoleDecision,
  type CatalogCell,
  type RoleDetail,
} from '../../api/authorization';
import type { Role } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function RolesPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const listState = useAsyncData(() => listRoles({ limit: 100 }), [reloadKey]);
  const matrixState = useAsyncData(async () => {
    if (!selectedId) return null;
    const [role, cells, system] = await Promise.all([
      getRole(selectedId),
      listAllCatalogCells(),
      getSystemState(),
    ]);
    return { role, cells, globalVersion: system.globalVersion };
  }, [selectedId, reloadKey]);

  async function toggleDecision(
    role: RoleDetail,
    cell: CatalogCell,
    globalVersion: string,
    next: 'allow' | 'deny',
  ) {
    setBusy(true);
    setMessage(null);
    try {
      await setRoleDecision({
        roleId: role.id,
        resourceActionId: cell.id,
        effect: next,
        expectedGlobalVersion: globalVersion,
        expectedRoleVersion: role.rowVersion,
        reasonCode: 'admin_ui_matrix',
      });
      setMessage(`تم تعيين ${cell.permissionKey} → ${next}`);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر تحديث الصلاحية.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="الصلاحيات"
        subtitle="اختر مستوى الصلاحية ثم فعّل أو امنع كل إجراء بسهولة"
      />
      <LoadGate state={listState}>
        {(page) => (
          <DataTable<Role>
            rows={page.items}
            rowKey={(row) => row.id}
            columns={[
              { key: 'id', header: 'المعرّف', render: (r) => r.id },
              { key: 'name', header: 'مستوى الصلاحية', render: (r) => r.displayName },
              { key: 'type', header: 'نوع الحساب', render: (r) => principalTypeLabel(r.principalType) },
              { key: 'status', header: 'الحالة', render: (r) => r.status === 'active' ? 'نشط' : r.status },
              {
                key: 'actions',
                header: 'إجراء',
                render: (r) => (
                  <button type="button" className="btn ghost small" onClick={() => setSelectedId(r.id)}>
                    تعديل الصلاحيات
                  </button>
                ),
              },
            ]}
          />
        )}
      </LoadGate>

      {selectedId ? (
        <div className="panel mt">
          <h2>تعديل الصلاحيات</h2>
          {message ? <div className="alert info">{message}</div> : null}
          <LoadGate state={matrixState}>
            {(data) =>
              data ? (
                <RoleMatrix
                  role={data.role}
                  cells={data.cells}
                  globalVersion={data.globalVersion}
                  busy={busy}
                  onToggle={toggleDecision}
                />
              ) : null
            }
          </LoadGate>
        </div>
      ) : null}
    </div>
  );
}

function RoleMatrix({
  role,
  cells,
  globalVersion,
  busy,
  onToggle,
}: {
  role: RoleDetail;
  cells: CatalogCell[];
  globalVersion: string;
  busy: boolean;
  onToggle: (
    role: RoleDetail,
    cell: CatalogCell,
    globalVersion: string,
    next: 'allow' | 'deny',
  ) => void;
}) {
  const [query, setQuery] = useState('');
  const decisionMap = useMemo(() => {
    const map = new Map<string, 'allow' | 'deny'>();
    for (const d of role.decisions) map.set(d.resourceActionId, d.effect);
    return map;
  }, [role.decisions]);
  const normalizedQuery = query.trim().toLowerCase();
  const filteredCells = useMemo(
    () => normalizedQuery
      ? cells.filter((cell) => cell.permissionKey.toLowerCase().includes(normalizedQuery))
      : cells,
    [cells, normalizedQuery],
  );

  return (
    <div>
      <div className="toolbar compact permission-toolbar">
        <div>
          <strong>{role.displayName}</strong>
          <div className="muted small">{principalTypeLabel(role.principalType)} · {filteredCells.length} صلاحية</div>
        </div>
        <label className="field grow">
          <span>بحث في الصلاحيات</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="مثال: students أو create" />
        </label>
      </div>
      <div className="table-wrap">
        <table className="table">
        <thead>
          <tr>
            <th>الصلاحية</th>
            <th>الإجراء</th>
          </tr>
        </thead>
        <tbody>
          {filteredCells.map((cell) => {
            const current = decisionMap.get(cell.id) ?? 'deny';
            return (
              <tr key={cell.id}>
                <td>
                  <strong>{permissionLabel(cell.permissionKey)}</strong>
                  <div><code>{cell.permissionKey}</code></div>
                </td>
                <td>
                  <select
                    aria-label={`صلاحية ${cell.permissionKey}`}
                    value={current}
                    disabled={busy}
                    onChange={(event) => onToggle(role, cell, globalVersion, event.target.value as 'allow' | 'deny')}
                  >
                    <option value="allow">مسموح</option>
                    <option value="deny">ممنوع</option>
                  </select>
                </td>
              </tr>
            );
          })}
        </tbody>
        </table>
      </div>
    </div>
  );
}

function principalTypeLabel(type: string): string {
  if (type === 'admin') return 'مدير';
  if (type === 'teacher') return 'معلم';
  if (type === 'student') return 'طالب';
  return type;
}

function permissionLabel(permissionKey: string): string {
  const [resource, action] = permissionKey.split(':');
  const actionLabels: Record<string, string> = {
    view: 'عرض',
    create: 'إضافة',
    update: 'تعديل',
    delete: 'حذف',
    export: 'تصدير',
    import: 'استيراد',
    execute: 'تنفيذ',
  };
  return `${resource} — ${actionLabels[action] ?? action ?? 'صلاحية'}`;
}
