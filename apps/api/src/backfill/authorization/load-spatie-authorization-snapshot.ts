import type { DataSource } from 'typeorm';
import type { LegacyAuthorizationSnapshot } from '../../authorization/catalog/legacy-mapping-dry-run';
import type { AuthorizationCatalogManifest } from '../../authorization/catalog/authorization-catalog';
import {
  mergePrincipalPlanIntoSnapshot,
  planPrincipalAssignmentsDryRun,
  type PrincipalAssignmentDryRunPlan,
  type SpatiePrincipalSourceBundle,
} from './principal-assignment-dry-run-planner';

type SqlRow = Record<string, unknown>;

function text(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function boolish(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return value === '1' || value.toLowerCase() === 'true';
  return Boolean(value);
}

function deletedAt(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

/**
 * Read-only Spatie → snapshot loader for disposable authz e2e dry-run.
 * Issues SELECT only; never INSERT/UPDATE/DELETE against any table.
 */
export async function loadSpatieAuthorizationSourceBundle(
  dataSource: DataSource,
): Promise<SpatiePrincipalSourceBundle & {
  readonly roles: LegacyAuthorizationSnapshot['roles'];
  readonly permissions: LegacyAuthorizationSnapshot['permissions'];
  readonly rolePermissions: LegacyAuthorizationSnapshot['rolePermissions'];
}> {
  const [roles, permissions, rolePermissions, modelHasRoles, modelHasPermissions, admins, teachers, students] = await Promise.all([
    dataSource.query(`SELECT id, name, guard_name AS guardName FROM roles ORDER BY id`) as Promise<SqlRow[]>,
    dataSource.query(`SELECT id, name, guard_name AS guardName FROM permissions ORDER BY id`) as Promise<SqlRow[]>,
    dataSource.query(
      `SELECT rhp.role_id AS roleId, rhp.permission_id AS permissionId, r.guard_name AS guardName
       FROM role_has_permissions rhp
       INNER JOIN roles r ON r.id = rhp.role_id
       ORDER BY rhp.role_id, rhp.permission_id`,
    ) as Promise<SqlRow[]>,
    dataSource.query(
      `SELECT role_id AS roleId, model_id AS modelId, model_type AS modelType
       FROM model_has_roles ORDER BY model_type, model_id, role_id`,
    ) as Promise<SqlRow[]>,
    dataSource.query(
      `SELECT permission_id AS permissionId, model_id AS modelId, model_type AS modelType
       FROM model_has_permissions ORDER BY model_type, model_id, permission_id`,
    ) as Promise<SqlRow[]>,
    dataSource.query(
      `SELECT id, active, deleted_at AS deletedAt FROM admins ORDER BY id`,
    ) as Promise<SqlRow[]>,
    dataSource.query(
      `SELECT id, active, deleted_at AS deletedAt FROM teachers ORDER BY id`,
    ) as Promise<SqlRow[]>,
    dataSource.query(
      `SELECT id, active, deleted_at AS deletedAt FROM students ORDER BY id`,
    ) as Promise<SqlRow[]>,
  ]);

  return {
    roles: roles.map((row) => ({
      id: text(row.id),
      name: text(row.name),
      guardName: text(row.guardName),
    })),
    permissions: permissions.map((row) => ({
      id: text(row.id),
      name: text(row.name),
      guardName: text(row.guardName),
    })),
    rolePermissions: rolePermissions.map((row) => ({
      guardName: text(row.guardName),
      roleId: text(row.roleId),
      permissionId: text(row.permissionId),
    })),
    modelHasRoles: modelHasRoles.map((row) => ({
      roleId: text(row.roleId),
      modelId: text(row.modelId),
      modelType: text(row.modelType),
    })),
    modelHasPermissions: modelHasPermissions.map((row) => ({
      permissionId: text(row.permissionId),
      modelId: text(row.modelId),
      modelType: text(row.modelType),
    })),
    admins: admins.map((row) => ({
      id: text(row.id),
      active: boolish(row.active),
      deletedAt: deletedAt(row.deletedAt),
    })),
    teachers: teachers.map((row) => ({
      id: text(row.id),
      active: boolish(row.active),
      deletedAt: deletedAt(row.deletedAt),
    })),
    students: students.map((row) => ({
      id: text(row.id),
      active: boolish(row.active),
      deletedAt: deletedAt(row.deletedAt),
    })),
  };
}

export function buildSnapshotAndPrincipalPlanFromSpatieBundle(
  manifest: AuthorizationCatalogManifest,
  bundle: Awaited<ReturnType<typeof loadSpatieAuthorizationSourceBundle>>,
): {
  readonly snapshot: LegacyAuthorizationSnapshot;
  readonly principalPlan: PrincipalAssignmentDryRunPlan;
} {
  const principalPlan = planPrincipalAssignmentsDryRun(manifest, bundle);
  const snapshot = mergePrincipalPlanIntoSnapshot(
    {
      roles: bundle.roles,
      permissions: bundle.permissions,
      rolePermissions: bundle.rolePermissions,
    },
    principalPlan,
  );
  return { snapshot, principalPlan };
}
