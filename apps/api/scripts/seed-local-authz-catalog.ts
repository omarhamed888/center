/**
 * Local-only authz catalog bootstrap for courses_app runtime DB.
 * Seeds Nest permission cells and grants admin.super (role id 1) allow-all.
 * Run: node -r ts-node/register scripts/seed-local-authz-catalog.ts
 */
import { createConnection, type RowDataPacket } from 'mysql2/promise';

const resources: Array<{ id: number; key: string; parent?: number }> = [
  { id: 1, key: 'root' },
  { id: 20, key: 'authorization.system' },
  { id: 21, key: 'authorization.catalog' },
  { id: 22, key: 'authorization.job_titles' },
  { id: 23, key: 'authorization.principals' },
  { id: 24, key: 'authorization.assignments' },
  { id: 25, key: 'authorization.audit' },
  { id: 26, key: 'authorization.roles' },
  { id: 30, key: 'settings.departments' },
  { id: 35, key: 'settings.languages' },
  { id: 36, key: 'settings.general' },
  { id: 40, key: 'settings.types' },
  { id: 50, key: 'settings.academic-years' },
  { id: 60, key: 'settings.study-classes' },
  { id: 70, key: 'settings.subjects' },
  { id: 80, key: 'settings.classrooms' },
  { id: 90, key: 'settings.behaviors' },
  { id: 100, key: 'settings.homework-statuses' },
  { id: 110, key: 'settings.payment-statuses' },
  { id: 120, key: 'settings.expense-types' },
  { id: 130, key: 'settings.grades' },
  { id: 140, key: 'settings.daily-studies' },
  { id: 150, key: 'settings.subject-grades' },
  { id: 160, key: 'settings.total-grades' },
  { id: 170, key: 'people.teachers' },
  { id: 180, key: 'people.students' },
  { id: 190, key: 'people.admins' },
  { id: 200, key: 'groups.groups' },
  { id: 210, key: 'groups.student-groups' },
  { id: 220, key: 'groups.group-schedules' },
  { id: 230, key: 'groups.group-sessions' },
  { id: 240, key: 'exams.exam-enrollments' },
  { id: 250, key: 'exams.exam-grades' },
  { id: 260, key: 'financials.student-transactions' },
  { id: 270, key: 'financials.teacher-transactions' },
  { id: 280, key: 'financials.group-transactions' },
  { id: 290, key: 'financials.expenses' },
  { id: 10, key: 'reports.track-financials', parent: 1 },
  { id: 300, key: 'reports.students-payments', parent: 1 },
  { id: 301, key: 'reports.attendance-absence', parent: 1 },
  { id: 302, key: 'reports.students-grades', parent: 1 },
  { id: 303, key: 'reports.daily-follow-up', parent: 1 },
  { id: 304, key: 'reports.schedules', parent: 1 },
  { id: 305, key: 'reports.full-report', parent: 1 },
  { id: 310, key: 'integrations.notifications' },
  { id: 320, key: 'integrations.file-manager', parent: 1 },
];

const crud = ['view', 'create', 'update', 'delete'] as const;
const actionIds: Record<string, number> = { view: 1, create: 2, update: 3, delete: 4, attendance: 5, assign: 6, suspend: 7, revoke: 8 };

async function main(): Promise<void> {
  const conn = await createConnection({
    host: process.env.NEST_DB_HOST ?? '127.0.0.1',
    port: Number(process.env.NEST_DB_PORT ?? 33307),
    user: process.env.NEST_DB_USERNAME ?? 'courses_nestjs',
    password: process.env.NEST_DB_PASSWORD ?? 'CoursesNestjsDev_2026!',
    database: process.env.NEST_DB_DATABASE ?? 'courses_nestjs_authz_e2e',
    multipleStatements: true,
  });

  try {
    await conn.query(`UPDATE authz_system_state SET enforcement_mode='enforcing', catalog_version=catalog_version+1, updated_at=UTC_TIMESTAMP(3) WHERE singleton_id=1`);

    await conn.query(`INSERT IGNORE INTO authz_actions (id,action_key,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
      (1,'view','View','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      (2,'create','Create','active',1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      (3,'update','Update','active',2,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      (4,'delete','Delete','active',3,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      (5,'attendance','Attendance','active',4,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      (6,'assign','Assign','active',5,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      (7,'suspend','Suspend','active',6,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      (8,'revoke','Revoke','active',7,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);

    for (const resource of resources) {
      await conn.query(
        `INSERT INTO authz_resources (id,resource_key,parent_resource_id,display_name,status,sort_order,row_version,created_at,updated_at)
         VALUES (?,?,?,?, 'active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))
         ON DUPLICATE KEY UPDATE resource_key=VALUES(resource_key), parent_resource_id=VALUES(parent_resource_id), status='active', updated_at=UTC_TIMESTAMP(3)`,
        [resource.id, resource.key, resource.parent ?? null, resource.key],
      );
      await conn.query(
        `INSERT IGNORE INTO authz_resource_closure (ancestor_resource_id,descendant_resource_id,depth) VALUES (?,?,0)`,
        [resource.id, resource.id],
      );
      if (resource.parent) {
        await conn.query(
          `INSERT IGNORE INTO authz_resource_closure (ancestor_resource_id,descendant_resource_id,depth) VALUES (?,?,1)`,
          [resource.parent, resource.id],
        );
      }
    }

    const cells: Array<{ id: number; permissionKey: string }> = [];
    for (const resource of resources) {
      const actions =
        resource.key === 'reports.track-financials' || resource.key.startsWith('reports.')
          ? (['view'] as const)
          : resource.key === 'groups.group-sessions'
            ? ([...crud, 'attendance'] as const)
            : resource.key === 'settings.general'
              ? (['view', 'update'] as const)
              : resource.key.startsWith('authorization.')
                ? resource.key.includes('job_titles')
                  ? (['view', 'assign'] as const)
                  : resource.key.includes('principals')
                    ? (['view', 'suspend'] as const)
                    : resource.key.includes('assignments')
                      ? (['view', 'revoke'] as const)
                      : resource.key.includes('roles')
                        ? (['view', 'update'] as const)
                        : (['view'] as const)
                : resource.key === 'integrations.notifications'
                  ? (['view', 'update'] as const)
                  : crud;

      for (const action of actions) {
        const permissionKey = `${resource.key}:${action}`;
        // Omit fixed ids so newly added actions get auto-increment rows instead of
        // colliding with existing PK ids from a prior seed (immutable permission_key).
        await conn.query(
          `INSERT INTO authz_resource_actions (resource_id,action_id,permission_key,status,row_version,created_at,updated_at)
           VALUES (?,?,?,'active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))
           ON DUPLICATE KEY UPDATE status='active', updated_at=UTC_TIMESTAMP(3)`,
          [resource.id, actionIds[action], permissionKey],
        );
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT id FROM authz_resource_actions WHERE permission_key=? LIMIT 1`,
          [permissionKey],
        );
        if (!Array.isArray(rows) || !rows[0]) {
          throw new Error(`Failed to resolve resource action id for ${permissionKey}`);
        }
        cells.push({ id: Number(rows[0].id), permissionKey });
      }
    }

    // Ensure admin.super role + principal assignment exist
    await conn.query(`INSERT INTO authz_roles
      (id,role_key,principal_type,display_name,role_kind,status,valid_from,expires_at,is_super_administrator,is_protected,row_version,created_at,updated_at)
      VALUES (1,'admin.super','admin','Super','job_title_primary','active','2020-01-01 00:00:00.000',NULL,1,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE is_super_administrator=1, is_protected=1, status='active', updated_at=UTC_TIMESTAMP(3)`);
    await conn.query(`INSERT INTO authz_job_titles
      (id,job_title_key,principal_type,display_name,primary_role_id,status,is_protected,row_version,created_at,updated_at)
      VALUES (1,'admin.super','admin','Super',1,'active',1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE primary_role_id=1, status='active', updated_at=UTC_TIMESTAMP(3)`);
    await conn.query(`INSERT INTO authz_principals
      (principal_type,principal_id,primary_job_title_id,authorization_status,is_protected,authorization_version,row_version,created_at,updated_at)
      VALUES ('admin','1',1,'active',1,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE primary_job_title_id=1, authorization_status='active', authorization_version=authorization_version+1, updated_at=UTC_TIMESTAMP(3)`);
    await conn.query(`INSERT INTO authz_principal_role_assignments
      (id,principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at)
      VALUES (1,'admin','1',1,'primary',1,'2020-01-01 00:00:00.000',NULL,NULL,NULL,1,UTC_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE revoked_at=NULL, role_id=1, job_title_id=1`);

    // Allow every cell for role 1
    for (const cell of cells) {
      await conn.query(
        `INSERT INTO authz_role_decisions (role_id,resource_action_id,effect,row_version,created_at,updated_at)
         VALUES (1,?,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))
         ON DUPLICATE KEY UPDATE effect='allow', updated_at=UTC_TIMESTAMP(3)`,
        [cell.id],
      );
    }

    // Also keep root:view cell id=1 if present
    await conn.query(`INSERT IGNORE INTO authz_resource_actions (id,resource_id,action_id,permission_key,status,row_version,created_at,updated_at)
      VALUES (1,1,1,'root:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
    await conn.query(`INSERT INTO authz_role_decisions (role_id,resource_action_id,effect,row_version,created_at,updated_at)
      VALUES (1,1,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE effect='allow'`);

    console.log(`Seeded ${resources.length} resources and ${cells.length} cells for admin.super`);
  } finally {
    await conn.end();
  }
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
