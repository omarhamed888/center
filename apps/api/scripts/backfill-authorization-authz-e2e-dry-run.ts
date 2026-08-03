/**
 * Optional Phase 9 Spatie dry-run against disposable authz e2e ONLY.
 *
 * Gates (all required; otherwise skip exit 0):
 *   - existing AUTHZ_MIGRATIONS_* acknowledgements + AUTHZ_DB_* @ 127.0.0.1:33307/courses_nestjs_authz_e2e
 *   - NEST_DB_ENABLED=true and NEST_DB_* locked to the same disposable schema
 *
 * Behavior: SELECT Spatie tables → plan dry-run → write JSON under apps/api/storage|tmp.
 * Writes zero authz_* rows. Never targets courses_nestjs_dev / source / staging / production.
 *
 *   npm run backfill:authorization:authz-e2e-dry-run
 */
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import type { AuthorizationCatalogManifest } from '../src/authorization/catalog/authorization-catalog';
import { AUTHORIZATION_MIGRATION_DATABASE } from '../src/authorization/migration/authorization-migration.data-source';
import { evaluateAuthzE2eSpatieDryRunGates } from '../src/backfill/authorization/assert-authz-e2e-dry-run-gates';
import {
  buildSnapshotAndPrincipalPlanFromSpatieBundle,
  loadSpatieAuthorizationSourceBundle,
} from '../src/backfill/authorization/load-spatie-authorization-snapshot';
import { planExceptionScopeDryRun } from '../src/backfill/authorization/exception-scope-dry-run-stubs';
import {
  buildLegacyPermissionMappingsFromSpatieNames,
  planAuthorizationBackfillDryRun,
} from '../src/backfill/authorization/spatie-authz-backfill-planner';
import {
  defaultValidationReportFileName,
  writeAuthorizationBackfillValidationReport,
} from '../src/backfill/authorization/validation-report-writer';

loadEnv({ path: resolve(process.cwd(), '../../.env'), override: false, quiet: true });
loadEnv({ path: resolve(process.cwd(), '.env'), override: false, quiet: true });

/** Minimal manifest shell; legacy permission mappings filled from Spatie names. */
function rehearsalManifestShell(
  permissionMappings: AuthorizationCatalogManifest['legacyPermissionMappings'],
  roleMappings: AuthorizationCatalogManifest['legacyRoleMappings'],
): AuthorizationCatalogManifest {
  return {
    version: 'phase9.authz.e2e.dryrun.v1',
    resources: [
      { key: 'root', parentKey: null, displayName: 'Root' },
      { key: 'settings.departments', parentKey: 'root', displayName: 'Departments' },
    ],
    actions: [
      { key: 'view', displayName: 'View' },
      { key: 'create', displayName: 'Create' },
      { key: 'update', displayName: 'Update' },
      { key: 'delete', displayName: 'Delete' },
    ],
    scopes: [],
    cells: [
      { resourceKey: 'root', actionKey: 'view', permissionKey: 'root:view', requiredScopeKeys: [] },
      { resourceKey: 'root', actionKey: 'create', permissionKey: 'root:create', requiredScopeKeys: [] },
      { resourceKey: 'root', actionKey: 'update', permissionKey: 'root:update', requiredScopeKeys: [] },
      { resourceKey: 'root', actionKey: 'delete', permissionKey: 'root:delete', requiredScopeKeys: [] },
      { resourceKey: 'settings.departments', actionKey: 'view', permissionKey: 'settings.departments:view', requiredScopeKeys: [] },
      { resourceKey: 'settings.departments', actionKey: 'create', permissionKey: 'settings.departments:create', requiredScopeKeys: [] },
      { resourceKey: 'settings.departments', actionKey: 'update', permissionKey: 'settings.departments:update', requiredScopeKeys: [] },
      { resourceKey: 'settings.departments', actionKey: 'delete', permissionKey: 'settings.departments:delete', requiredScopeKeys: [] },
    ],
    roles: [
      {
        key: 'admin.super', displayName: 'Super', principalType: 'admin', kind: 'job_title_primary',
        protected: true, superAdministrator: true,
        decisions: [
          { resourceKey: 'root', actionKey: 'view', effect: 'allow' },
          { resourceKey: 'root', actionKey: 'create', effect: 'allow' },
          { resourceKey: 'root', actionKey: 'update', effect: 'allow' },
          { resourceKey: 'root', actionKey: 'delete', effect: 'allow' },
        ],
      },
      {
        key: 'admin.employee', displayName: 'Employee', principalType: 'admin', kind: 'job_title_primary',
        protected: false, superAdministrator: false, decisions: [],
      },
      {
        key: 'teacher.base', displayName: 'Teacher', principalType: 'teacher', kind: 'job_title_primary',
        protected: false, superAdministrator: false, decisions: [],
      },
      {
        key: 'student.base', displayName: 'Student', principalType: 'student', kind: 'job_title_primary',
        protected: false, superAdministrator: false, decisions: [],
      },
    ],
    jobTitles: [
      { key: 'admin.super', displayName: 'Super', principalType: 'admin', primaryRoleKey: 'admin.super', protected: true },
      { key: 'admin.employee', displayName: 'Employee', principalType: 'admin', primaryRoleKey: 'admin.employee', protected: false },
      { key: 'teacher.base', displayName: 'Teacher', principalType: 'teacher', primaryRoleKey: 'teacher.base', protected: false },
      { key: 'student.base', displayName: 'Student', principalType: 'student', primaryRoleKey: 'student.base', protected: false },
    ],
    legacyGuardPrincipalTypes: [
      { guardName: 'admin', principalType: 'admin' },
      { guardName: 'teacher', principalType: 'teacher' },
      { guardName: 'student', principalType: 'student' },
    ],
    legacyRoleMappings: roleMappings,
    legacyPermissionMappings: permissionMappings,
    explicitSuperLegacyRoles: roleMappings
      .filter((mapping) => mapping.roleKey === 'admin.super')
      .map((mapping) => ({ guardName: mapping.guardName, legacyRoleId: mapping.legacyRoleId })),
    bootstrapSuperAdministrator: null,
  };
}

function inferRoleMappings(
  roles: readonly { id: string; name: string; guardName: string }[],
): AuthorizationCatalogManifest['legacyRoleMappings'] {
  const mappings: AuthorizationCatalogManifest['legacyRoleMappings'][number][] = [];
  for (const role of roles) {
    let roleKey: string | null = null;
    if (role.guardName === 'admin' && /super/i.test(role.name)) roleKey = 'admin.super';
    else if (role.guardName === 'admin') roleKey = 'admin.employee';
    else if (role.guardName === 'teacher') roleKey = 'teacher.base';
    else if (role.guardName === 'student') roleKey = 'student.base';
    if (!roleKey) continue;
    mappings.push({
      guardName: role.guardName,
      legacyRoleId: role.id,
      legacyRoleName: role.name,
      roleKey,
    });
  }
  return mappings;
}

async function main(): Promise<void> {
  const gates = evaluateAuthzE2eSpatieDryRunGates(process.env);
  if (!gates.ok) {
    console.log(JSON.stringify({
      event: 'authorization_backfill_authz_e2e_dry_run_skipped',
      skipped: true,
      reason: gates.skipReason,
      nestDbLockedToAuthzE2e: gates.nestDbLockedToAuthzE2e,
      authzAcksPresent: gates.authzAcksPresent,
      catalogMutated: false,
      authzRowsWritten: 0,
      documentation: [
        'Optional script. Requires existing AUTHZ_MIGRATIONS_* acks and NEST_DB → 127.0.0.1:33307/courses_nestjs_authz_e2e.',
        'When env is not set, this command skips (exit 0) and performs no reads or writes.',
        'Even when gates pass, behavior is dry-run: read Spatie tables only; write zero authz rows.',
      ],
    }, null, 2));
    process.exitCode = 0;
    return;
  }

  const dataSource = new DataSource({
    type: 'mysql',
    host: process.env.NEST_DB_HOST,
    port: Number(process.env.NEST_DB_PORT),
    username: process.env.NEST_DB_USERNAME,
    password: process.env.NEST_DB_PASSWORD,
    database: process.env.NEST_DB_DATABASE,
    synchronize: false,
    migrationsRun: false,
    timezone: 'Z',
    ssl: process.env.NEST_DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });

  await dataSource.initialize();
  try {
    // Read-only Spatie load — no authz_* DML.
    const bundle = await loadSpatieAuthorizationSourceBundle(dataSource);
    const permissionMappings = buildLegacyPermissionMappingsFromSpatieNames(bundle.permissions);
    const roleMappings = inferRoleMappings(bundle.roles);
    const manifest = rehearsalManifestShell(permissionMappings, roleMappings);
    const { snapshot, principalPlan } = buildSnapshotAndPrincipalPlanFromSpatieBundle(manifest, bundle);
    const provisional = planAuthorizationBackfillDryRun(manifest, snapshot, {
      mode: 'dry_run',
      principalAssignments: principalPlan,
      exceptionScopes: planExceptionScopeDryRun({
        scopeRequiredPermissionKeys: [],
      }),
    });

    const written = writeAuthorizationBackfillValidationReport({
      apiRoot: process.cwd(),
      targetRoot: 'storage',
      relativeDir: 'backfill',
      fileName: defaultValidationReportFileName(provisional.sourceFingerprint),
      report: {
        ...provisional,
        liveSpatieRead: true,
        targetDatabase: AUTHORIZATION_MIGRATION_DATABASE,
        authzRowsWritten: 0,
        note: 'Phase 9 authz-e2e Spatie dry-run: SELECT only; authz catalog untouched.',
      },
    });

    const report = planAuthorizationBackfillDryRun(manifest, snapshot, {
      mode: 'dry_run',
      principalAssignments: principalPlan,
      exceptionScopes: planExceptionScopeDryRun({
        scopeRequiredPermissionKeys: provisional.mapping.problems.scopeRequiredConversions,
      }),
      reportArtifact: {
        relativeToApiRoot: written.relativeToApiRoot,
        authzRowsWritten: 0,
      },
    });

    console.log(JSON.stringify({
      event: 'authorization_backfill_authz_e2e_dry_run_result',
      skipped: false,
      blocked: report.blocked,
      exitCode: report.exitCode,
      sourceFingerprint: report.sourceFingerprint,
      reportArtifact: written.relativeToApiRoot,
      bytesWritten: written.bytesWritten,
      catalogMutated: false,
      authzRowsWritten: 0,
      mutatedSharedSchema: false,
      principalAssignmentCounts: principalPlan.counts,
      blockingReasons: report.blockingReasons,
    }, null, 2));
    process.exitCode = report.exitCode;
  } finally {
    await dataSource.destroy();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
