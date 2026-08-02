import type {
  AuthorizationAssignmentSnapshot,
  AuthorizationResolution,
  AuthorizationResolverInput,
  PrincipalExceptionSnapshot,
  ScopeContributionPlan,
  ScopeDefinitionSnapshot,
  ScopeValueSnapshot,
} from './authorization.types';

const MAX_UINT64 = 18_446_744_073_709_551_615n;
const MAX_PATH_LENGTH = 64;
const MAX_INPUT_ROWS = 2_048;
const MAX_CONTRIBUTIONS = 64;
const MAX_VALUES_PER_DIMENSION = 128;
const stableKeyPattern = /^[a-z][a-z0-9_.-]{0,127}$/;
const scopeKeyPattern = /^[a-z][a-z0-9_.-]{0,95}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const emptyPlan = Object.freeze({ contributions: Object.freeze([]) });

function deny(reason: AuthorizationResolution['reason']): AuthorizationResolution {
  return { allowed: false, reason, scopePlan: emptyPlan };
}

function validId(value: string | null): boolean {
  if (value === null || !/^[1-9][0-9]*$/.test(value)) return false;
  try { return BigInt(value) <= MAX_UINT64; } catch { return false; }
}

function validTime(value: number | null): boolean {
  return value === null || (Number.isSafeInteger(value) && value >= 0);
}

function activeWindow(now: number, from: number, expires: number | null, revoked: number | null): boolean {
  return revoked === null && from <= now && (expires === null || now < expires);
}

function validScopeValue(kind: ScopeDefinitionSnapshot['valueKind'], value: string): boolean {
  if (kind === 'uint64') return validId(value);
  if (kind === 'uuid') return uuidPattern.test(value);
  return stableKeyPattern.test(value);
}

function inputIsStructurallyValid(input: AuthorizationResolverInput): boolean {
  if (!Number.isSafeInteger(input.nowEpochMs) || input.nowEpochMs < 0) return false;
  if (!validId(input.principal.principalId) || !validId(input.target.resourceId)
    || !validId(input.target.actionId) || !validId(input.target.resourceActionId)) return false;
  if (input.resourcePath.length === 0 || input.resourcePath.length > MAX_PATH_LENGTH
    || input.resourcePath[0] !== input.target.resourceId
    || new Set(input.resourcePath).size !== input.resourcePath.length
    || input.resourcePath.some((id) => !validId(id))) return false;
  if (input.assignments.length > MAX_INPUT_ROWS || input.roleDecisions.length > MAX_INPUT_ROWS
    || input.principalExceptions.length > MAX_INPUT_ROWS || input.target.requiredScopes.length > MAX_PATH_LENGTH) return false;

  const scopeIds = new Set<string>();
  for (const scope of input.target.requiredScopes) {
    if (!validId(scope.scopeDefinitionId) || !scopeKeyPattern.test(scope.scopeKey)
      || !stableKeyPattern.test(scope.providerKey)
      || scopeIds.has(scope.scopeDefinitionId)) return false;
    scopeIds.add(scope.scopeDefinitionId);
  }

  const assignmentIds = new Set<string>();
  for (const assignment of input.assignments) {
    if (!validId(assignment.assignmentId) || !validId(assignment.principalId) || !validId(assignment.roleId)
      || !validId(assignment.role.roleId) || assignment.roleId !== assignment.role.roleId
      || !validTime(assignment.validFromEpochMs) || !validTime(assignment.expiresAtEpochMs)
      || !validTime(assignment.revokedAtEpochMs) || !validTime(assignment.role.validFromEpochMs)
      || !validTime(assignment.role.expiresAtEpochMs) || assignment.scopeValues.length > MAX_INPUT_ROWS
      || assignmentIds.has(assignment.assignmentId)) return false;
    assignmentIds.add(assignment.assignmentId);
    if (assignment.jobTitleId !== null && !validId(assignment.jobTitleId)) return false;
    if (assignment.jobTitle !== null && (!validId(assignment.jobTitle.jobTitleId)
      || !validId(assignment.jobTitle.primaryRoleId))) return false;
  }
  const decisionKeys = new Set<string>();
  for (const decision of input.roleDecisions) {
    const key = `${decision.roleId}:${decision.resourceId}:${decision.actionId}`;
    if (!validId(decision.roleId) || !validId(decision.resourceId) || !validId(decision.actionId) || decisionKeys.has(key)) return false;
    decisionKeys.add(key);
  }
  const exceptionIds = new Set<string>();
  for (const exception of input.principalExceptions) {
    if (!validId(exception.exceptionId) || !validId(exception.principalId) || !validId(exception.resourceActionId)
      || !validTime(exception.validFromEpochMs) || !validTime(exception.expiresAtEpochMs)
      || !validTime(exception.revokedAtEpochMs) || exception.scopeValues.length > MAX_INPUT_ROWS
      || exceptionIds.has(exception.exceptionId)) return false;
    exceptionIds.add(exception.exceptionId);
  }
  return true;
}

function assignmentIsActive(input: AuthorizationResolverInput, assignment: AuthorizationAssignmentSnapshot): boolean {
  const { principal } = input;
  if (assignment.principalType !== principal.principalType || assignment.principalId !== principal.principalId
    || assignment.role.principalType !== principal.principalType || assignment.role.status !== 'active'
    || !activeWindow(input.nowEpochMs, assignment.validFromEpochMs, assignment.expiresAtEpochMs, assignment.revokedAtEpochMs)
    || !activeWindow(input.nowEpochMs, assignment.role.validFromEpochMs, assignment.role.expiresAtEpochMs, null)) return false;

  if (assignment.assignmentKind === 'additional') {
    return assignment.jobTitleId === null && assignment.jobTitle === null && assignment.role.roleKind === 'additional';
  }
  return assignment.role.roleKind === 'job_title_primary'
    && assignment.jobTitleId !== null
    && principal.primaryJobTitleId === assignment.jobTitleId
    && assignment.jobTitle !== null
    && assignment.jobTitle.jobTitleId === assignment.jobTitleId
    && assignment.jobTitle.principalType === principal.principalType
    && assignment.jobTitle.primaryRoleId === assignment.roleId
    && assignment.jobTitle.status === 'active';
}

function exceptionIsActive(input: AuthorizationResolverInput, exception: PrincipalExceptionSnapshot): boolean {
  return exception.principalType === input.principal.principalType
    && exception.principalId === input.principal.principalId
    && exception.resourceActionId === input.target.resourceActionId
    && activeWindow(input.nowEpochMs, exception.validFromEpochMs, exception.expiresAtEpochMs, exception.revokedAtEpochMs);
}

function contributionFor(
  requiredScopes: readonly ScopeDefinitionSnapshot[],
  values: readonly ScopeValueSnapshot[],
): ScopeContributionPlan | null {
  if (requiredScopes.length === 0) return { dimensions: [] };
  const dimensions = requiredScopes.map((definition) => {
    const matches = [...new Set(values
      .filter((candidate) => candidate.scopeDefinitionId === definition.scopeDefinitionId
        && candidate.scopeKey === definition.scopeKey && candidate.providerKey === definition.providerKey)
      .map((candidate) => candidate.value))]
      .sort();
    if (matches.length === 0 || matches.length > MAX_VALUES_PER_DIMENSION
      || matches.some((value) => !validScopeValue(definition.valueKind, value))) return null;
    return { scopeKey: definition.scopeKey, providerKey: definition.providerKey, values: matches };
  });
  if (dimensions.some((dimension) => dimension === null)) return null;
  return {
    dimensions: (dimensions as { scopeKey: string; providerKey: string; values: string[] }[])
      .sort((left, right) => left.scopeKey.localeCompare(right.scopeKey) || left.providerKey.localeCompare(right.providerKey)),
  };
}

function canonicalContributions(contributions: readonly ScopeContributionPlan[]): readonly ScopeContributionPlan[] | null {
  const keyed = new Map<string, ScopeContributionPlan>();
  for (const contribution of contributions) keyed.set(JSON.stringify(contribution), contribution);
  if (keyed.size > MAX_CONTRIBUTIONS) return null;
  return [...keyed.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([, contribution]) => contribution);
}

/**
 * Resolves one authorization cell from an immutable, fully-loaded snapshot.
 * It performs no I/O and never reads wall-clock time, configuration, caches, or ORM state.
 */
export function resolveAuthorization(input: AuthorizationResolverInput): AuthorizationResolution {
  if (!inputIsStructurallyValid(input)) return deny('invalid_input');
  if (input.principal.authorizationStatus !== 'active') return deny('principal_suspended');
  if (input.target.resourceStatus !== 'active' || input.target.actionStatus !== 'active'
    || input.target.resourceActionStatus !== 'active' || input.target.requiredScopes.some((scope) => scope.status !== 'active')) return deny('target_inactive');
  if (!input.target.applicable) return deny('action_not_applicable');

  const activeExceptions = input.principalExceptions.filter((exception) => exceptionIsActive(input, exception));
  if (activeExceptions.some((exception) => exception.effect === 'deny')) return deny('principal_exception_deny');

  const pathRank = new Map(input.resourcePath.map((resourceId, index) => [resourceId, index]));
  const roleContributions: ScopeContributionPlan[] = [];
  let hadApplicableAllow = false;
  for (const assignment of input.assignments.filter((candidate) => assignmentIsActive(input, candidate))) {
    const nearestDecision = input.roleDecisions
      .filter((decision) => decision.roleId === assignment.roleId && decision.actionId === input.target.actionId
        && pathRank.has(decision.resourceId))
      .sort((left, right) => (pathRank.get(left.resourceId) as number) - (pathRank.get(right.resourceId) as number))[0];
    if (nearestDecision?.effect !== 'allow') continue;
    hadApplicableAllow = true;
    const contribution = contributionFor(input.target.requiredScopes, assignment.scopeValues);
    if (contribution !== null) roleContributions.push(contribution);
  }

  const exceptionContributions = activeExceptions
    .filter((exception) => exception.effect === 'allow')
    .map((exception) => contributionFor(input.target.requiredScopes, exception.scopeValues))
    .filter((contribution): contribution is ScopeContributionPlan => contribution !== null);
  const allContributions = canonicalContributions([...roleContributions, ...exceptionContributions]);
  if (allContributions === null) return deny('invalid_input');

  if (exceptionContributions.length > 0) {
    return { allowed: true, reason: 'allowed_by_principal_exception', scopePlan: { contributions: allContributions } };
  }
  if (roleContributions.length > 0) {
    return { allowed: true, reason: 'allowed_by_role', scopePlan: { contributions: allContributions } };
  }
  const hadAllow = activeExceptions.some((exception) => exception.effect === 'allow') || hadApplicableAllow;
  return deny(hadAllow && input.target.requiredScopes.length > 0 ? 'scope_requirements_unsatisfied' : 'no_applicable_allow');
}
