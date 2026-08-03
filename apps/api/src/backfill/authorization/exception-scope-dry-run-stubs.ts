/**
 * Phase 9 exception / scope dry-run stubs.
 *
 * Nest authorization has assignment and exception scope-value tables
 * (`authz_assignment_scope_values`, `authz_exception_scope_values`) plus
 * cells that declare `requiredScopeKeys`.
 *
 * Spatie in this project has **no equivalent**:
 * - `config/permission.php` sets `teams => false`
 * - `model_has_roles` / `model_has_permissions` have no `team_id`
 * - There is no Spatie store for Nest campus (or other) scope values
 *
 * Therefore any proposed Nest scope-value conversion from Spatie must
 * fail closed. These stubs never invent scope rows and never write.
 */

export const SPATIE_SCOPE_EQUIVALENCE = {
  teamsEnabledInLaravel: false,
  teamForeignKeyPresentOnPivots: false,
  nestAssignmentScopeValuesTable: 'authz_assignment_scope_values',
  nestExceptionScopeValuesTable: 'authz_exception_scope_values',
  documentation: [
    'Spatie permission teams are disabled (`config/permission.php` → teams=false).',
    'Pivots model_has_roles / model_has_permissions carry no team/scope column.',
    'Nest authz_assignment_scope_values and authz_exception_scope_values have no Spatie source.',
    'Any attempt to backfill Nest scope values from Spatie must block (fail-closed).',
    'Scope-required Nest cells remain blocked by Phase 5A dry-run (scopeRequiredConversions).',
  ],
} as const;

export type ExceptionScopeDryRunMode = 'dry_run';

export interface ExceptionScopeDryRunRequest {
  /** Proposed assignment scope rows someone might try to invent from Spatie. */
  readonly proposedAssignmentScopeValues?: readonly {
    readonly principalType: string;
    readonly principalId: string;
    readonly roleKey: string;
    readonly scopeKey: string;
    readonly scopeValue: string;
  }[];
  /** Proposed exception scope rows invented from Spatie. */
  readonly proposedExceptionScopeValues?: readonly {
    readonly principalType: string;
    readonly principalId: string;
    readonly permissionKey: string;
    readonly scopeKey: string;
    readonly scopeValue: string;
  }[];
  /** Nest cells (or permission keys) that require scopes. */
  readonly scopeRequiredPermissionKeys?: readonly string[];
}

export interface ExceptionScopeDryRunReport {
  readonly mode: ExceptionScopeDryRunMode;
  readonly blocked: boolean;
  readonly catalogMutated: false;
  readonly spatieHasScopeEquivalent: false;
  readonly equivalence: typeof SPATIE_SCOPE_EQUIVALENCE;
  readonly proposedAssignmentScopeValues: readonly never[];
  readonly proposedExceptionScopeValues: readonly never[];
  readonly problems: {
    readonly missingSpatieScopeEquivalent: readonly string[];
    readonly inventedAssignmentScopes: readonly string[];
    readonly inventedExceptionScopes: readonly string[];
    readonly scopeRequiredWithoutSource: readonly string[];
  };
  readonly blockingReasons: readonly string[];
}

function uniqueSorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort();
}

/**
 * Fail-closed dry-run for Nest exception/assignment scopes.
 * Always reports `spatieHasScopeEquivalent: false`.
 * Any non-empty proposed scope value list or scope-required permission key blocks.
 */
export function planExceptionScopeDryRun(
  request: ExceptionScopeDryRunRequest = {},
): ExceptionScopeDryRunReport {
  const inventedAssignmentScopes = (request.proposedAssignmentScopeValues ?? []).map(
    (row) => `assignment_scope:${row.principalType}:${row.principalId}:${row.roleKey}:${row.scopeKey}:${row.scopeValue}`,
  );
  const inventedExceptionScopes = (request.proposedExceptionScopeValues ?? []).map(
    (row) => `exception_scope:${row.principalType}:${row.principalId}:${row.permissionKey}:${row.scopeKey}:${row.scopeValue}`,
  );
  const scopeRequiredWithoutSource = (request.scopeRequiredPermissionKeys ?? []).map(
    (permissionKey) => `scope_required:${permissionKey}`,
  );

  const missingSpatieScopeEquivalent: string[] = [];
  if (
    inventedAssignmentScopes.length > 0
    || inventedExceptionScopes.length > 0
    || scopeRequiredWithoutSource.length > 0
  ) {
    missingSpatieScopeEquivalent.push('spatie.teams=false:no_team_or_scope_pivot');
  }

  const problems = {
    missingSpatieScopeEquivalent: uniqueSorted(missingSpatieScopeEquivalent),
    inventedAssignmentScopes: uniqueSorted(inventedAssignmentScopes),
    inventedExceptionScopes: uniqueSorted(inventedExceptionScopes),
    scopeRequiredWithoutSource: uniqueSorted(scopeRequiredWithoutSource),
  };
  const blockingReasons: string[] = [];
  for (const [label, values] of Object.entries(problems)) {
    if (values.length > 0) blockingReasons.push(`${label}:${values.length}`);
  }

  return {
    mode: 'dry_run',
    blocked: blockingReasons.length > 0,
    catalogMutated: false,
    spatieHasScopeEquivalent: false,
    equivalence: SPATIE_SCOPE_EQUIVALENCE,
    proposedAssignmentScopeValues: [],
    proposedExceptionScopeValues: [],
    problems,
    blockingReasons,
  };
}
