import type { LegacyMappingDryRunReport } from '../../authorization/catalog/legacy-mapping-dry-run';
import type { ExceptionScopeDryRunReport } from './exception-scope-dry-run-stubs';
import type { PrincipalAssignmentDryRunPlan } from './principal-assignment-dry-run-planner';

/** Planned backfill checkpoint keys. Persisted only on a future execute path. */
export const AUTHORIZATION_BACKFILL_CHECKPOINT_KEYS = [
  'load_source_snapshot',
  'validate_catalog_manifest',
  'map_legacy_roles',
  'map_legacy_permissions',
  'map_role_decisions',
  'map_principal_assignments',
  'map_principal_exceptions',
  'verify_before_after_counts',
  'write_validation_report',
] as const;

export type AuthorizationBackfillCheckpointKey = (typeof AUTHORIZATION_BACKFILL_CHECKPOINT_KEYS)[number];

export type AuthorizationBackfillMode = 'dry_run' | 'execute_refused';

export interface AuthorizationBackfillCountSnapshot {
  readonly sourceRoles: number;
  readonly sourcePermissions: number;
  readonly sourcePrincipals: number;
  readonly sourceRolePermissions: number;
  readonly sourcePrincipalRoles: number;
  readonly sourceDirectPermissions: number;
  readonly proposedRoleProvenance: number;
  readonly proposedPermissionProvenance: number;
  readonly proposedRoleDecisions: number;
  readonly proposedAssignments: number;
  readonly proposedPrincipalExceptions: number;
  readonly problemBuckets: number;
  readonly problemItems: number;
}

export interface AuthorizationBackfillCheckpointPlan {
  readonly key: AuthorizationBackfillCheckpointKey;
  readonly order: number;
  readonly description: string;
  readonly idempotencyKeyPattern: string;
  readonly restartable: true;
  readonly writesCatalog: boolean;
}

export interface AuthorizationBackfillIdempotencyDesign {
  readonly strategy: 'upsert_by_natural_key';
  readonly ledgerTable: 'nest_authz_backfill_checkpoints';
  readonly naturalKeys: Readonly<Record<string, string>>;
  readonly notes: readonly string[];
}

export interface AuthorizationBackfillRollbackInstructions {
  readonly disposableOnly: true;
  readonly steps: readonly string[];
}

export interface AuthorizationBackfillSafetyRecord {
  readonly allowedHosts: readonly ['127.0.0.1'];
  readonly allowedPort: 33307;
  readonly allowedDatabase: 'courses_nestjs_authz_e2e';
  readonly forbiddenDatabases: readonly string[];
  readonly executeRequiresExistingAuthzMigrationAcks: true;
  readonly mutatedSharedSchema: false;
  readonly catalogMutated: false;
}

export interface AuthorizationBackfillValidationReport {
  readonly phase: 'phase9.backfill_rehearsal';
  readonly mode: AuthorizationBackfillMode;
  readonly blocked: boolean;
  readonly exitCode: 0 | 1 | 2;
  readonly sourceFingerprint: string;
  readonly manifestVersion: string;
  readonly mapping: LegacyMappingDryRunReport;
  /** Present when principal/job-title/assignment planner was supplied. */
  readonly principalAssignments: PrincipalAssignmentDryRunPlan | null;
  /** Fail-closed Spatie↔Nest scope/exception stubs (teams=false → no equivalent). */
  readonly exceptionScopes: ExceptionScopeDryRunReport;
  readonly counts: {
    readonly before: AuthorizationBackfillCountSnapshot;
    /** Proposed catalog writes — identical to before in dry-run (no mutation). */
    readonly after: AuthorizationBackfillCountSnapshot;
    readonly deltas: Readonly<Record<keyof AuthorizationBackfillCountSnapshot, number>>;
  };
  readonly checkpoints: readonly AuthorizationBackfillCheckpointPlan[];
  readonly idempotency: AuthorizationBackfillIdempotencyDesign;
  readonly rollback: AuthorizationBackfillRollbackInstructions;
  readonly safety: AuthorizationBackfillSafetyRecord;
  readonly blockingReasons: readonly string[];
  readonly reportArtifact: null | {
    readonly relativeToApiRoot: string;
    readonly authzRowsWritten: 0;
  };
}
