export type PrincipalType = 'admin' | 'teacher' | 'student';
export type AuthorizationEffect = 'allow' | 'deny';
export type ScopeValueKind = 'uint64' | 'uuid' | 'ascii_key';

export interface ScopeDefinitionSnapshot {
  readonly scopeDefinitionId: string;
  readonly scopeKey: string;
  readonly providerKey: string;
  readonly valueKind: ScopeValueKind;
  readonly status: 'active' | 'inactive';
}

export interface ScopeValueSnapshot {
  readonly scopeDefinitionId: string;
  readonly scopeKey: string;
  readonly providerKey: string;
  readonly value: string;
}

export interface AuthorizationAssignmentSnapshot {
  readonly assignmentId: string;
  readonly principalType: PrincipalType;
  readonly principalId: string;
  readonly roleId: string;
  readonly assignmentKind: 'primary' | 'additional';
  readonly jobTitleId: string | null;
  readonly validFromEpochMs: number;
  readonly expiresAtEpochMs: number | null;
  readonly revokedAtEpochMs: number | null;
  readonly role: {
    readonly roleId: string;
    readonly principalType: PrincipalType;
    readonly roleKind: 'job_title_primary' | 'additional';
    readonly status: 'active' | 'inactive';
    readonly validFromEpochMs: number;
    readonly expiresAtEpochMs: number | null;
    readonly isSuperAdministrator: boolean;
  };
  readonly jobTitle: null | {
    readonly jobTitleId: string;
    readonly principalType: PrincipalType;
    readonly primaryRoleId: string;
    readonly status: 'active' | 'inactive';
  };
  readonly scopeValues: readonly ScopeValueSnapshot[];
}

export interface RoleDecisionSnapshot {
  readonly roleId: string;
  readonly resourceId: string;
  readonly actionId: string;
  readonly effect: AuthorizationEffect;
  readonly resourceStatus: 'active' | 'inactive';
  readonly actionStatus: 'active' | 'inactive';
  readonly resourceActionStatus: 'active' | 'inactive';
}

export interface ResourcePathNodeSnapshot {
  readonly resourceId: string;
  readonly status: 'active' | 'inactive';
}

export interface PrincipalExceptionSnapshot {
  readonly exceptionId: string;
  readonly principalType: PrincipalType;
  readonly principalId: string;
  readonly resourceActionId: string;
  readonly effect: AuthorizationEffect;
  readonly validFromEpochMs: number;
  readonly expiresAtEpochMs: number | null;
  readonly revokedAtEpochMs: number | null;
  readonly scopeValues: readonly ScopeValueSnapshot[];
}

export interface AuthorizationResolverInput {
  readonly nowEpochMs: number;
  readonly principal: {
    readonly principalType: PrincipalType;
    readonly principalId: string;
    readonly authorizationStatus: 'active' | 'suspended';
    readonly primaryJobTitleId: string | null;
  };
  readonly target: {
    readonly resourceId: string;
    readonly actionId: string;
    readonly resourceActionId: string;
    readonly resourceStatus: 'active' | 'inactive';
    readonly actionStatus: 'active' | 'inactive';
    readonly resourceActionStatus: 'active' | 'inactive';
    readonly applicable: boolean;
    readonly requiredScopes: readonly ScopeDefinitionSnapshot[];
  };
  /** Ordered strictly from the target resource to the root. */
  readonly resourcePath: readonly ResourcePathNodeSnapshot[];
  readonly assignments: readonly AuthorizationAssignmentSnapshot[];
  readonly roleDecisions: readonly RoleDecisionSnapshot[];
  readonly principalExceptions: readonly PrincipalExceptionSnapshot[];
}

export interface ScopeDimensionPlan {
  readonly scopeKey: string;
  readonly providerKey: string;
  readonly values: readonly string[];
}

export interface ScopeContributionPlan {
  /** Dimensions are ANDed. Values inside one dimension are an IN/OR set. */
  readonly dimensions: readonly ScopeDimensionPlan[];
}

export interface AuthorizationResolution {
  readonly allowed: boolean;
  readonly reason:
    | 'invalid_input'
    | 'principal_suspended'
    | 'target_inactive'
    | 'action_not_applicable'
    | 'principal_exception_deny'
    | 'scope_requirements_unsatisfied'
    | 'no_applicable_allow'
    | 'allowed_by_role'
    | 'allowed_by_principal_exception';
  readonly scopePlan: { readonly contributions: readonly ScopeContributionPlan[] };
}
