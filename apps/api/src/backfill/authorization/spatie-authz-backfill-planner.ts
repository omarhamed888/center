import { AUTHORIZATION_MIGRATION_DATABASE } from '../../authorization/migration/authorization-migration.data-source';
import type { AuthorizationCatalogManifest } from '../../authorization/catalog/authorization-catalog';
import {
  dryRunLegacyAuthorizationMapping,
  type LegacyAuthorizationSnapshot,
  type LegacyMappingDryRunReport,
} from '../../authorization/catalog/legacy-mapping-dry-run';
import { authorizationBackfillForbiddenTargets } from './assert-authz-backfill-execute-gates';
import {
  AUTHORIZATION_BACKFILL_CHECKPOINT_KEYS,
  type AuthorizationBackfillCheckpointPlan,
  type AuthorizationBackfillCountSnapshot,
  type AuthorizationBackfillMode,
  type AuthorizationBackfillValidationReport,
} from './backfill.types';
import {
  planExceptionScopeDryRun,
  type ExceptionScopeDryRunReport,
} from './exception-scope-dry-run-stubs';
import type { PrincipalAssignmentDryRunPlan } from './principal-assignment-dry-run-planner';
import { resolveSpatiePermissionCell } from './spatie-permission-name-catalog';

const CHECKPOINT_META: Record<(typeof AUTHORIZATION_BACKFILL_CHECKPOINT_KEYS)[number], {
  description: string;
  idempotencyKeyPattern: string;
  writesCatalog: boolean;
}> = {
  load_source_snapshot: {
    description: 'Load Spatie roles/permissions/principals snapshot (read-only).',
    idempotencyKeyPattern: 'sourceFingerprint',
    writesCatalog: false,
  },
  validate_catalog_manifest: {
    description: 'Validate AuthorizationCatalogManifest (fail-closed).',
    idempotencyKeyPattern: 'manifestVersion+sourceFingerprint',
    writesCatalog: false,
  },
  map_legacy_roles: {
    description: 'Propose authz_legacy_role_maps upserts.',
    idempotencyKeyPattern: 'legacy_guard_name+legacy_role_id',
    writesCatalog: true,
  },
  map_legacy_permissions: {
    description: 'Propose authz_legacy_permission_maps upserts.',
    idempotencyKeyPattern: 'legacy_guard_name+legacy_permission_id',
    writesCatalog: true,
  },
  map_role_decisions: {
    description: 'Propose authz_role_decisions from mapped role↔permission links.',
    idempotencyKeyPattern: 'role_key+permission_key+effect',
    writesCatalog: true,
  },
  map_principal_assignments: {
    description: 'Propose primary/additional principal role assignments + job titles.',
    idempotencyKeyPattern: 'principal_type+principal_id+role_key+assignment_kind',
    writesCatalog: true,
  },
  map_principal_exceptions: {
    description: 'Propose principal allow exceptions from direct Spatie permissions.',
    idempotencyKeyPattern: 'principal_type+principal_id+permission_key+effect',
    writesCatalog: true,
  },
  verify_before_after_counts: {
    description: 'Compare before/after counts; dry-run after === before.',
    idempotencyKeyPattern: 'sourceFingerprint+manifestVersion',
    writesCatalog: false,
  },
  write_validation_report: {
    description: 'Emit structured validation report (stdout / artifact).',
    idempotencyKeyPattern: 'sourceFingerprint+manifestVersion+mode',
    writesCatalog: false,
  },
};

function buildCheckpointPlan(): AuthorizationBackfillCheckpointPlan[] {
  return AUTHORIZATION_BACKFILL_CHECKPOINT_KEYS.map((key, index) => ({
    key,
    order: index + 1,
    description: CHECKPOINT_META[key].description,
    idempotencyKeyPattern: CHECKPOINT_META[key].idempotencyKeyPattern,
    restartable: true as const,
    writesCatalog: CHECKPOINT_META[key].writesCatalog,
  }));
}

function countProblems(mapping: LegacyMappingDryRunReport): { buckets: number; items: number } {
  let buckets = 0;
  let items = 0;
  for (const values of Object.values(mapping.problems)) {
    if (values.length > 0) {
      buckets += 1;
      items += values.length;
    }
  }
  return { buckets, items };
}

function snapshotCounts(mapping: LegacyMappingDryRunReport): AuthorizationBackfillCountSnapshot {
  const problems = countProblems(mapping);
  return {
    sourceRoles: mapping.counts.sourceRoles,
    sourcePermissions: mapping.counts.sourcePermissions,
    sourcePrincipals: mapping.counts.sourcePrincipals,
    sourceRolePermissions: mapping.counts.sourceRolePermissions,
    sourcePrincipalRoles: mapping.counts.sourcePrincipalRoles,
    sourceDirectPermissions: mapping.counts.sourceDirectPermissions,
    proposedRoleProvenance: mapping.proposed.roleProvenance.length,
    proposedPermissionProvenance: mapping.proposed.permissionProvenance.length,
    proposedRoleDecisions: mapping.counts.proposedRoleDecisions,
    proposedAssignments: mapping.counts.proposedAssignments,
    proposedPrincipalExceptions: mapping.counts.proposedPrincipalExceptions,
    problemBuckets: problems.buckets,
    problemItems: problems.items,
  };
}

function zeroDeltas(
  counts: AuthorizationBackfillCountSnapshot,
): Record<keyof AuthorizationBackfillCountSnapshot, number> {
  return Object.fromEntries(
    Object.keys(counts).map((key) => [key, 0]),
  ) as Record<keyof AuthorizationBackfillCountSnapshot, number>;
}

function collectBlockingReasons(mapping: LegacyMappingDryRunReport): string[] {
  const reasons: string[] = [];
  const push = (label: string, values: readonly string[]) => {
    if (values.length > 0) reasons.push(`${label}:${values.length}`);
  };
  push('manifest', mapping.problems.manifest);
  push('unmappedRoles', mapping.problems.unmappedRoles);
  push('unmappedPermissions', mapping.problems.unmappedPermissions);
  push('ambiguousMappings', mapping.problems.ambiguousMappings);
  push('staleMappings', mapping.problems.staleMappings);
  push('crossGuardReferences', mapping.problems.crossGuardReferences);
  push('guardTypeMismatches', mapping.problems.guardTypeMismatches);
  push('orphanReferences', mapping.problems.orphanReferences);
  push('unsupportedPrincipals', mapping.problems.unsupportedPrincipals);
  push('scopeRequiredConversions', mapping.problems.scopeRequiredConversions);
  push('missingJobTitles', mapping.problems.missingJobTitles);
  return reasons;
}

export interface PlanAuthorizationBackfillDryRunOptions {
  readonly mode?: AuthorizationBackfillMode;
  readonly principalAssignments?: PrincipalAssignmentDryRunPlan | null;
  readonly exceptionScopes?: ExceptionScopeDryRunReport;
  readonly reportArtifact?: AuthorizationBackfillValidationReport['reportArtifact'];
}

/**
 * Pure Phase 9 planner: wraps Phase 5A dry-run mapping and attaches
 * idempotency / checkpoint / validation-report scaffolding.
 * Never opens a database connection and never writes authz rows.
 */
export function planAuthorizationBackfillDryRun(
  manifest: AuthorizationCatalogManifest,
  source: LegacyAuthorizationSnapshot,
  options: PlanAuthorizationBackfillDryRunOptions = {},
): AuthorizationBackfillValidationReport {
  const mode = options.mode ?? 'dry_run';
  const mapping = dryRunLegacyAuthorizationMapping(manifest, source);
  const before = snapshotCounts(mapping);
  const exceptionScopes = options.exceptionScopes ?? planExceptionScopeDryRun({
    // Only surface scope-required conversions that Phase 5A already flagged.
    // Catalog cells that declare scopes but were never targeted stay documented
    // via SPATIE_SCOPE_EQUIVALENCE without blocking a clean Spatie snapshot.
    scopeRequiredPermissionKeys: mapping.problems.scopeRequiredConversions,
  });
  const principalAssignments = options.principalAssignments ?? null;
  const blockingReasons = [
    ...collectBlockingReasons(mapping),
    ...(principalAssignments?.blockingReasons ?? []).map((reason) => `principalAssignments.${reason}`),
    ...exceptionScopes.blockingReasons.map((reason) => `exceptionScopes.${reason}`),
  ];
  const blocked = mapping.blocked
    || (principalAssignments?.blocked ?? false)
    || exceptionScopes.blocked;
  const exitCode: 0 | 1 | 2 = blocked ? 1 : mode === 'execute_refused' ? 2 : 0;

  return {
    phase: 'phase9.backfill_rehearsal',
    mode,
    blocked,
    exitCode,
    sourceFingerprint: mapping.sourceFingerprint,
    manifestVersion: mapping.manifestVersion,
    mapping,
    principalAssignments,
    exceptionScopes,
    counts: {
      before,
      after: before,
      deltas: zeroDeltas(before),
    },
    checkpoints: buildCheckpointPlan(),
    idempotency: {
      strategy: 'upsert_by_natural_key',
      ledgerTable: 'nest_authz_backfill_checkpoints',
      naturalKeys: {
        roleMaps: 'legacy_guard_name+legacy_role_id',
        permissionMaps: 'legacy_guard_name+legacy_permission_id',
        roleDecisions: 'role_id+resource_action_id',
        assignments: 'principal_type+principal_id+role_id+assignment_kind',
        exceptions: 'principal_type+principal_id+resource_action_id+effect',
        checkpoints: 'source_fingerprint+manifest_version+checkpoint_key',
      },
      notes: [
        'Re-running a completed checkpoint is a no-op when natural keys and sourceFingerprint match.',
        'A changed sourceFingerprint invalidates all checkpoints and requires a fresh dry-run.',
        'Scope-required cells never convert; they remain blocking problems.',
        'Unmapped Spatie roles/permissions always block execute.',
        'Spatie teams=false: Nest assignment/exception scope values have no Spatie equivalent (fail-closed).',
        'Principal/job-title assignments are planned from model_has_roles + admins/teachers/students.',
      ],
    },
    rollback: {
      disposableOnly: true,
      steps: [
        `Only permitted on 127.0.0.1:33307/${AUTHORIZATION_MIGRATION_DATABASE}.`,
        'Prefer AUTHZ migration drop acknowledgement to DROP the disposable schema entirely.',
        'Alternatively revert authz migrations with AUTHZ_MIGRATIONS_REVERT_ACK then re-run.',
        'Never roll back against courses_nestjs_dev, source, staging, or production.',
      ],
    },
    safety: {
      allowedHosts: ['127.0.0.1'],
      allowedPort: 33307,
      allowedDatabase: AUTHORIZATION_MIGRATION_DATABASE,
      forbiddenDatabases: [...authorizationBackfillForbiddenTargets()],
      executeRequiresExistingAuthzMigrationAcks: true,
      mutatedSharedSchema: false,
      catalogMutated: false,
    },
    blockingReasons,
    reportArtifact: options.reportArtifact ?? null,
  };
}

/**
 * Builds provisional legacyPermissionMappings from Spatie name→cell catalog.
 * Rows whose Spatie name is not in the catalog are omitted (remain unmapped → dry-run blocks).
 */
export function buildLegacyPermissionMappingsFromSpatieNames(
  permissions: readonly { id: string; name: string; guardName: string }[],
): AuthorizationCatalogManifest['legacyPermissionMappings'] {
  const mappings: AuthorizationCatalogManifest['legacyPermissionMappings'][number][] = [];
  for (const permission of permissions) {
    const permissionKey = resolveSpatiePermissionCell(permission.name);
    if (!permissionKey) continue;
    mappings.push({
      guardName: permission.guardName,
      legacyPermissionId: permission.id,
      legacyPermissionName: permission.name,
      permissionKey,
    });
  }
  return mappings.sort((left, right) => {
    const leftKey = `${left.guardName}:${left.legacyPermissionId}`;
    const rightKey = `${right.guardName}:${right.legacyPermissionId}`;
    return leftKey.localeCompare(rightKey);
  });
}
