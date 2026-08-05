import { useMemo, useState } from 'react';
import { ApiError } from '../../api/client';
import {
  getRole,
  getSystemState,
  listCatalogCells,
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
    const [role, cellsPage, system] = await Promise.all([
      getRole(selectedId),
      listCatalogCells({ limit: 500 }),
      getSystemState(),
    ]);
    return { role, cells: cellsPage.items, globalVersion: system.globalVersion };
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
        title="الصلاحيات / الأدوار"
        subtitle="قائمة الأدوار + مصفوفة القرارات عبر Nest set-role-decision"
      />
      <LoadGate state={listState}>
        {(page) => (
          <DataTable<Role>
            rows={page.items}
            rowKey={(row) => row.id}
            columns={[
              { key: 'id', header: 'المعرّف', render: (r) => r.id },
              { key: 'key', header: 'المفتاح', render: (r) => r.roleKey },
              { key: 'name', header: 'الاسم', render: (r) => r.displayName },
              { key: 'type', header: 'النوع', render: (r) => r.principalType },
              { key: 'status', header: 'الحالة', render: (r) => r.status },
              {
                key: 'actions',
                header: 'إجراء',
                render: (r) => (
                  <button type="button" className="btn ghost small" onClick={() => setSelectedId(r.id)}>
                    مصفوفة الصلاحيات
                  </button>
                ),
              },
            ]}
          />
        )}
      </LoadGate>

      {selectedId ? (
        <div className="panel mt">
          <h2>مصفوفة الدور #{selectedId}</h2>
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
  const decisionMap = useMemo(() => {
    const map = new Map<string, 'allow' | 'deny'>();
    for (const d of role.decisions) map.set(d.resourceActionId, d.effect);
    return map;
  }, [role.decisions]);

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>الصلاحية</th>
            <th>الحالة الحالية</th>
            <th>إجراء</th>
          </tr>
        </thead>
        <tbody>
          {cells.map((cell) => {
            const current = decisionMap.get(cell.id) ?? 'deny';
            return (
              <tr key={cell.id}>
                <td>
                  <code>{cell.permissionKey}</code>
                </td>
                <td>
                  <span className={current === 'allow' ? 'badge ok' : 'badge off'}>{current}</span>
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn ghost small"
                      disabled={busy || current === 'allow'}
                      onClick={() => onToggle(role, cell, globalVersion, 'allow')}
                    >
                      Allow
                    </button>
                    <button
                      type="button"
                      className="btn ghost small danger"
                      disabled={busy || current === 'deny'}
                      onClick={() => onToggle(role, cell, globalVersion, 'deny')}
                    >
                      Deny
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
