import { BadRequestException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

type MappingRow = {
  roleId: string;
  jobTitleId: string;
};

type AssignmentRow = {
  id: string;
  roleId: string;
  jobTitleId: string | null;
};

/** Keep the Nest authorization principal aligned with the selected legacy admin role. */
export async function syncAdminAuthorization(
  manager: EntityManager,
  adminId: string,
  legacyRoleId: string,
): Promise<void> {
  const mappings = await manager.query(
    `SELECT CAST(mapping.new_role_id AS CHAR) AS roleId,
            CAST(job_title.id AS CHAR) AS jobTitleId
       FROM authz_legacy_role_maps mapping
       JOIN authz_roles role_row
         ON role_row.id = mapping.new_role_id
        AND role_row.principal_type = 'admin'
        AND role_row.status = 'active'
       JOIN authz_job_titles job_title
         ON job_title.primary_role_id = role_row.id
        AND job_title.principal_type = 'admin'
        AND job_title.status = 'active'
      WHERE mapping.legacy_guard_name = 'admin'
        AND mapping.legacy_role_id = ?
      LIMIT 1`,
    [legacyRoleId],
  ) as MappingRow[];
  const mapping = mappings[0];
  if (!mapping) {
    throw new BadRequestException('Selected admin role is not synchronized with Nest authorization.');
  }

  const now = new Date();
  await manager.query(
    `INSERT INTO authz_principals
      (principal_type, principal_id, primary_job_title_id, authorization_status, is_protected,
       authorization_version, row_version, created_at, updated_at)
     VALUES ('admin', ?, ?, 'active', 0, 1, 1, ?, ?)
     ON DUPLICATE KEY UPDATE
       primary_job_title_id = VALUES(primary_job_title_id),
       authorization_status = 'active',
       authorization_version = authorization_version + 1,
       row_version = row_version + 1,
       updated_at = VALUES(updated_at)`,
    [adminId, mapping.jobTitleId, now, now],
  );

  const assignments = await manager.query(
    `SELECT CAST(id AS CHAR) AS id,
            CAST(role_id AS CHAR) AS roleId,
            CAST(job_title_id AS CHAR) AS jobTitleId
       FROM authz_principal_role_assignments
      WHERE principal_type = 'admin'
        AND principal_id = ?
        AND assignment_kind = 'primary'
        AND revoked_at IS NULL
      LIMIT 1
      FOR UPDATE`,
    [adminId],
  ) as AssignmentRow[];
  const active = assignments[0];

  if (active && (active.roleId !== mapping.roleId || active.jobTitleId !== mapping.jobTitleId)) {
    await manager.query(
      `UPDATE authz_principal_role_assignments
          SET revoked_at = ?, revoke_reason = 'identity_role_changed', row_version = row_version + 1
        WHERE id = ?`,
      [now, active.id],
    );
  }

  if (!active || active.roleId !== mapping.roleId || active.jobTitleId !== mapping.jobTitleId) {
    await manager.query(
      `INSERT INTO authz_principal_role_assignments
        (principal_type, principal_id, role_id, assignment_kind, job_title_id, valid_from,
         expires_at, revoked_at, revoke_reason, row_version, created_at)
       VALUES ('admin', ?, ?, 'primary', ?, ?, NULL, NULL, NULL, 1, ?)`,
      [adminId, mapping.roleId, mapping.jobTitleId, now, now],
    );
  }

  await manager.query(
    `UPDATE authz_system_state
        SET global_version = global_version + 1, updated_at = ?
      WHERE singleton_id = 1`,
    [now],
  );
}
