/**
 * Phase 9 Spatie → Nest authorization catalog backfill rehearsal CLI.
 *
 * Default mode is --dry-run (no DB writes). Apply/execute is gated by the
 * existing AUTHZ migration acknowledgements and currently refuses to mutate
 * any catalog (scaffolding only).
 *
 * Usage:
 *   npx ts-node scripts/backfill-authorization.ts
 *   npx ts-node scripts/backfill-authorization.ts --dry-run --manifest=./manifest.json --snapshot=./spatie.json
 *   npx ts-node scripts/backfill-authorization.ts --dry-run --write-report
 *   npx ts-node scripts/backfill-authorization.ts --execute   # requires AUTHZ_MIGRATIONS_* acks; still refuses writes
 *
 * Never targets courses_nestjs_dev / source / staging / production.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import type { AuthorizationCatalogManifest } from '../src/authorization/catalog/authorization-catalog';
import type { LegacyAuthorizationSnapshot } from '../src/authorization/catalog/legacy-mapping-dry-run';
import { assertAuthorizationBackfillExecuteGates } from '../src/backfill/authorization/assert-authz-backfill-execute-gates';
import { planExceptionScopeDryRun } from '../src/backfill/authorization/exception-scope-dry-run-stubs';
import {
  planPrincipalAssignmentsDryRun,
  type SpatiePrincipalSourceBundle,
} from '../src/backfill/authorization/principal-assignment-dry-run-planner';
import { planAuthorizationBackfillDryRun } from '../src/backfill/authorization/spatie-authz-backfill-planner';
import {
  defaultValidationReportFileName,
  writeAuthorizationBackfillValidationReport,
} from '../src/backfill/authorization/validation-report-writer';

loadEnv({ path: resolve(process.cwd(), '../../.env'), override: false, quiet: true });
loadEnv({ path: resolve(process.cwd(), '.env'), override: false, quiet: true });

function readArg(args: string[], name: string): string | undefined {
  const prefix = `${name}=`;
  const hit = args.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

function readJsonFile<T>(path: string): T {
  return JSON.parse(readFileSync(resolve(path), 'utf8')) as T;
}

/** Minimal fixture used when --manifest/--snapshot are omitted (offline unit rehearsal). */
function builtinFixture(): { manifest: AuthorizationCatalogManifest; snapshot: LegacyAuthorizationSnapshot } {
  return {
    manifest: {
      version: 'phase9.cli.fixture.v1',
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
      ],
      jobTitles: [
        { key: 'admin.super', displayName: 'Super', principalType: 'admin', primaryRoleKey: 'admin.super', protected: true },
      ],
      legacyGuardPrincipalTypes: [{ guardName: 'admin', principalType: 'admin' }],
      legacyRoleMappings: [
        { guardName: 'admin', legacyRoleId: '1', legacyRoleName: 'Super Admin', roleKey: 'admin.super' },
      ],
      legacyPermissionMappings: [
        { guardName: 'admin', legacyPermissionId: '10', legacyPermissionName: 'View Departments', permissionKey: 'settings.departments:view' },
      ],
      explicitSuperLegacyRoles: [{ guardName: 'admin', legacyRoleId: '1' }],
      bootstrapSuperAdministrator: { principalType: 'admin', principalId: '1', jobTitleKey: 'admin.super' },
    },
    snapshot: {
      roles: [{ id: '1', name: 'Super Admin', guardName: 'admin' }],
      permissions: [{ id: '10', name: 'View Departments', guardName: 'admin' }],
      rolePermissions: [],
      principals: [{ guardName: 'admin', principalType: 'admin', principalId: '1', active: true }],
      principalRoles: [{ guardName: 'admin', principalType: 'admin', principalId: '1', roleId: '1' }],
      directPermissions: [],
    },
  };
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const flags = new Set(argv.filter((arg) => !arg.includes('=')));
  const wantsExecute = flags.has('--execute');
  const wantsWriteReport = flags.has('--write-report');
  // Default is dry-run; --dry-run is accepted explicitly for clarity.
  if (flags.has('--help') || flags.has('-h')) {
    console.log([
      'Phase 9 authorization backfill rehearsal',
      '  --dry-run                 default; plan only, no DB / authz writes',
      '  --execute                 requires existing AUTHZ_MIGRATIONS_* acks; apply is not implemented yet',
      '  --manifest=<path.json>    AuthorizationCatalogManifest',
      '  --snapshot=<path.json>    LegacyAuthorizationSnapshot (Spatie export)',
      '  --principals=<path.json>  optional SpatiePrincipalSourceBundle for assignment planner',
      '  --write-report            write JSON under apps/api/storage/backfill (gitignored)',
      '  --report-root=storage|tmp validation report root (with --write-report)',
    ].join('\n'));
    return;
  }

  if (wantsExecute) {
    assertAuthorizationBackfillExecuteGates(process.env);
    // Scaffolding intentionally refuses mutation even after acks succeed.
    const fixture = builtinFixture();
    const report = planAuthorizationBackfillDryRun(
      fixture.manifest,
      fixture.snapshot,
      { mode: 'execute_refused' },
    );
    console.log(JSON.stringify({
      event: 'authorization_backfill_cli_result',
      ...report,
      executeStatus: 'refused_phase9_scaffolding_dry_run_only',
      message: 'Phase 9 scaffolding does not apply catalog writes. Re-run without --execute for dry-run planning.',
    }, null, 2));
    process.exitCode = report.exitCode;
    return;
  }

  const manifestPath = readArg(argv, '--manifest');
  const snapshotPath = readArg(argv, '--snapshot');
  const principalsPath = readArg(argv, '--principals');
  const reportRootArg = readArg(argv, '--report-root');
  const fixture = builtinFixture();
  const manifest = manifestPath
    ? readJsonFile<AuthorizationCatalogManifest>(manifestPath)
    : fixture.manifest;
  const snapshot = snapshotPath
    ? readJsonFile<LegacyAuthorizationSnapshot>(snapshotPath)
    : fixture.snapshot;
  const principalAssignments = principalsPath
    ? planPrincipalAssignmentsDryRun(
      manifest,
      readJsonFile<SpatiePrincipalSourceBundle>(principalsPath),
    )
    : null;

  let report = planAuthorizationBackfillDryRun(manifest, snapshot, {
    mode: 'dry_run',
    principalAssignments,
    exceptionScopes: planExceptionScopeDryRun({
      scopeRequiredPermissionKeys: [],
    }),
  });

  if (wantsWriteReport) {
    const targetRoot = reportRootArg === 'tmp' ? 'tmp' : 'storage';
    const written = writeAuthorizationBackfillValidationReport({
      apiRoot: process.cwd(),
      targetRoot,
      relativeDir: 'backfill',
      fileName: defaultValidationReportFileName(report.sourceFingerprint),
      report,
    });
    report = planAuthorizationBackfillDryRun(manifest, snapshot, {
      mode: 'dry_run',
      principalAssignments,
      exceptionScopes: planExceptionScopeDryRun({
        scopeRequiredPermissionKeys: report.mapping.problems.scopeRequiredConversions,
      }),
      reportArtifact: {
        relativeToApiRoot: written.relativeToApiRoot,
        authzRowsWritten: 0,
      },
    });
  }

  console.log(JSON.stringify({
    event: 'authorization_backfill_cli_result',
    ...report,
  }, null, 2));
  process.exitCode = report.exitCode;
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
