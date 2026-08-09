/**
 * Local runtime bridge: mirrors legacy Spatie admin roles into the Nest
 * authorization kernel and assigns every active admin to its selected role.
 */
import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import { createConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { resolveSpatiePermissionCell } from '../src/backfill/authorization/spatie-permission-name-catalog';

loadEnv({ path: resolve(process.cwd(), '../../.env'), override: false, quiet: true });
loadEnv({ path: resolve(process.cwd(), '.env'), override: false, quiet: true });

type LegacyRole = RowDataPacket & { id: string; name: string };
type PermissionRow = RowDataPacket & { id: string; name: string };
type MappingRow = RowDataPacket & { roleId: string; jobTitleId: string };
type CellRow = RowDataPacket & { id: string; permissionKey: string };
type AdminRow = RowDataPacket & { adminId: string; legacyRoleId: string };
type AssignmentRow = RowDataPacket & { id: string; roleId: string; jobTitleId: string | null };

const ADMIN_MODEL_TYPE = 'Modules\\AdminRoleAuthModule\\Models\\Admin';
const MANIFEST_VERSION = 'local.admin-role-sync.v1';

async function main(): Promise<void> {
  const host = process.env.NEST_DB_HOST ?? '';
  const port = Number(process.env.NEST_DB_PORT ?? 0);
  const database = process.env.NEST_DB_DATABASE ?? '';
  if (host !== '127.0.0.1' || port !== 33307 || database !== 'courses_nestjs_authz_e2e') {
    throw new Error('Refusing admin authorization sync outside the dedicated local authz database.');
  }

  const connection = await createConnection({
    host,
    port,
    user: process.env.NEST_DB_USERNAME,
    password: process.env.NEST_DB_PASSWORD,
    database,
  });

  let rolesSynced = 0;
  let principalsSynced = 0;
  const unmappedPermissions = new Set<string>();

  try {
    await connection.beginTransaction();

    const [cellRows] = await connection.query<CellRow[]>(
      `SELECT CAST(id AS CHAR) AS id, permission_key AS permissionKey
         FROM authz_resource_actions
        WHERE status = 'active'`,
    );
    const cellByKey = new Map(cellRows.map((cell) => [cell.permissionKey, cell.id]));

    const [legacyRoles] = await connection.query<LegacyRole[]>(
      `SELECT CAST(id AS CHAR) AS id, name
         FROM roles
        WHERE guard_name = 'admin'
        ORDER BY id`,
    );
    const mappingByLegacyRole = new Map<string, MappingRow>();

    for (const legacyRole of legacyRoles) {
      let [mappingRows] = await connection.query<MappingRow[]>(
        `SELECT CAST(mapping.new_role_id AS CHAR) AS roleId,
                CAST(job_title.id AS CHAR) AS jobTitleId
           FROM authz_legacy_role_maps mapping
           JOIN authz_job_titles job_title ON job_title.primary_role_id = mapping.new_role_id
          WHERE mapping.legacy_guard_name = 'admin'
            AND mapping.legacy_role_id = ?
          LIMIT 1`,
        [legacyRole.id],
      );

      if (mappingRows.length === 0) {
        let roleId: string;
        if (legacyRole.id === '1') {
          const [superRows] = await connection.query<RowDataPacket[]>(
            `SELECT CAST(id AS CHAR) AS id FROM authz_roles WHERE role_key = 'admin.super' LIMIT 1`,
          );
          if (!superRows[0]) throw new Error('Missing admin.super authorization role.');
          roleId = String(superRows[0].id);
        } else {
          const [inserted] = await connection.execute<ResultSetHeader>(
            `INSERT INTO authz_roles
              (role_key, principal_type, display_name, role_kind, status, valid_from, expires_at,
               is_super_administrator, is_protected, row_version, created_at, updated_at)
             VALUES (?, 'admin', ?, 'job_title_primary', 'active', '2020-01-01 00:00:00.000', NULL,
                     0, 0, 1, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))`,
            [`legacy.admin.${legacyRole.id}`, legacyRole.name],
          );
          roleId = String(inserted.insertId);
        }

        let [jobTitleRows] = await connection.query<RowDataPacket[]>(
          `SELECT CAST(id AS CHAR) AS id FROM authz_job_titles WHERE primary_role_id = ? LIMIT 1`,
          [roleId],
        );
        let jobTitleId = jobTitleRows[0] ? String(jobTitleRows[0].id) : '';
        if (!jobTitleId) {
          const [inserted] = await connection.execute<ResultSetHeader>(
            `INSERT INTO authz_job_titles
              (job_title_key, principal_type, display_name, primary_role_id, status, is_protected,
               row_version, created_at, updated_at)
             VALUES (?, 'admin', ?, ?, 'active', 0, 1, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))`,
            [`legacy.admin.${legacyRole.id}`, legacyRole.name, roleId],
          );
          jobTitleId = String(inserted.insertId);
        }

        await connection.execute(
          `INSERT INTO authz_legacy_role_maps
            (legacy_guard_name, legacy_role_id, legacy_role_name, new_role_id, source_fingerprint,
             manifest_version, mapped_at)
           VALUES ('admin', ?, ?, ?, UNHEX(SHA2(?, 256)), ?, UTC_TIMESTAMP(3))`,
          [legacyRole.id, legacyRole.name, roleId, `admin:${legacyRole.id}:${legacyRole.name}`, MANIFEST_VERSION],
        );
        mappingRows = [{ roleId, jobTitleId } as MappingRow];
      }

      const mapping = mappingRows[0];
      await connection.execute(
        `UPDATE authz_roles
            SET display_name = ?, row_version = row_version + 1, updated_at = UTC_TIMESTAMP(3)
          WHERE id = ? AND principal_type = 'admin'`,
        [legacyRole.name, mapping.roleId],
      );
      await connection.execute(
        `UPDATE authz_job_titles
            SET display_name = ?, row_version = row_version + 1, updated_at = UTC_TIMESTAMP(3)
          WHERE id = ? AND principal_type = 'admin'`,
        [legacyRole.name, mapping.jobTitleId],
      );
      await connection.execute(
        `UPDATE authz_legacy_role_maps
            SET legacy_role_name = ?, source_fingerprint = UNHEX(SHA2(?, 256)),
                manifest_version = ?, mapped_at = UTC_TIMESTAMP(3)
          WHERE legacy_guard_name = 'admin' AND legacy_role_id = ?`,
        [legacyRole.name, `admin:${legacyRole.id}:${legacyRole.name}`, MANIFEST_VERSION, legacyRole.id],
      );
      mappingByLegacyRole.set(legacyRole.id, mapping);
      rolesSynced += 1;

      const [permissions] = await connection.query<PermissionRow[]>(
        `SELECT CAST(permission_row.id AS CHAR) AS id, permission_row.name
           FROM role_has_permissions link
           JOIN permissions permission_row ON permission_row.id = link.permission_id
          WHERE link.role_id = ? AND permission_row.guard_name = 'admin'
          ORDER BY permission_row.id`,
        [legacyRole.id],
      );
      const allowedCells = new Set<string>(['authorization.system:view']);
      for (const permission of permissions) {
        const permissionKey = resolveSpatiePermissionCell(permission.name);
        if (!permissionKey) {
          unmappedPermissions.add(permission.name);
          continue;
        }
        allowedCells.add(permissionKey);
        const cellId = cellByKey.get(permissionKey);
        if (cellId) {
          await connection.execute(
            `INSERT IGNORE INTO authz_legacy_permission_maps
              (legacy_guard_name, legacy_permission_id, legacy_permission_name, resource_action_id,
               source_fingerprint, manifest_version, mapped_at)
             VALUES ('admin', ?, ?, ?, UNHEX(SHA2(?, 256)), ?, UTC_TIMESTAMP(3))`,
            [permission.id, permission.name, cellId, `admin:${permission.id}:${permission.name}`, MANIFEST_VERSION],
          );
        }
      }
      for (const permissionKey of allowedCells) {
        const cellId = cellByKey.get(permissionKey);
        if (!cellId) continue;
        await connection.execute(
          `INSERT IGNORE INTO authz_role_decisions
            (role_id, resource_action_id, effect, row_version, created_at, updated_at)
           VALUES (?, ?, 'allow', 1, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))`,
          [mapping.roleId, cellId],
        );
      }
    }

    const [admins] = await connection.query<AdminRow[]>(
      `SELECT CAST(admin_row.id AS CHAR) AS adminId, CAST(link.role_id AS CHAR) AS legacyRoleId
         FROM admins admin_row
         JOIN model_has_roles link
           ON link.model_id = admin_row.id
          AND link.model_type = ?
        WHERE admin_row.deleted_at IS NULL AND admin_row.active = 1
        ORDER BY admin_row.id`,
      [ADMIN_MODEL_TYPE],
    );

    for (const admin of admins) {
      const mapping = mappingByLegacyRole.get(admin.legacyRoleId);
      if (!mapping) throw new Error(`Missing authorization mapping for admin role ${admin.legacyRoleId}.`);
      await connection.execute(
        `INSERT INTO authz_principals
          (principal_type, principal_id, primary_job_title_id, authorization_status, is_protected,
           authorization_version, row_version, created_at, updated_at)
         VALUES ('admin', ?, ?, 'active', 0, 1, 1, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
         ON DUPLICATE KEY UPDATE
           primary_job_title_id = VALUES(primary_job_title_id), authorization_status = 'active',
           authorization_version = authorization_version + 1, row_version = row_version + 1,
           updated_at = UTC_TIMESTAMP(3)`,
        [admin.adminId, mapping.jobTitleId],
      );

      const [activeRows] = await connection.query<AssignmentRow[]>(
        `SELECT CAST(id AS CHAR) AS id, CAST(role_id AS CHAR) AS roleId,
                CAST(job_title_id AS CHAR) AS jobTitleId
           FROM authz_principal_role_assignments
          WHERE principal_type = 'admin' AND principal_id = ?
            AND assignment_kind = 'primary' AND revoked_at IS NULL
          LIMIT 1 FOR UPDATE`,
        [admin.adminId],
      );
      const active = activeRows[0];
      if (active && (active.roleId !== mapping.roleId || active.jobTitleId !== mapping.jobTitleId)) {
        await connection.execute(
          `UPDATE authz_principal_role_assignments
              SET revoked_at = UTC_TIMESTAMP(3), revoke_reason = 'legacy_role_sync', row_version = row_version + 1
            WHERE id = ?`,
          [active.id],
        );
      }
      if (!active || active.roleId !== mapping.roleId || active.jobTitleId !== mapping.jobTitleId) {
        await connection.execute(
          `INSERT INTO authz_principal_role_assignments
            (principal_type, principal_id, role_id, assignment_kind, job_title_id, valid_from,
             expires_at, revoked_at, revoke_reason, row_version, created_at)
           VALUES ('admin', ?, ?, 'primary', ?, UTC_TIMESTAMP(3), NULL, NULL, NULL, 1, UTC_TIMESTAMP(3))`,
          [admin.adminId, mapping.roleId, mapping.jobTitleId],
        );
      }
      principalsSynced += 1;
    }

    await connection.execute(
      `UPDATE authz_system_state
          SET global_version = global_version + 1, catalog_version = catalog_version + 1,
              updated_at = UTC_TIMESTAMP(3)
        WHERE singleton_id = 1`,
    );
    await connection.commit();

    console.log(JSON.stringify({
      event: 'local_admin_authorization_synced',
      rolesSynced,
      principalsSynced,
      unmappedPermissions: [...unmappedPermissions].sort(),
    }, null, 2));
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
