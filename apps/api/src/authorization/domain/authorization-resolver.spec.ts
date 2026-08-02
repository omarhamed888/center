import { resolveAuthorization } from './authorization-resolver';
import type {
  AuthorizationAssignmentSnapshot,
  AuthorizationResolverInput,
  PrincipalExceptionSnapshot,
  RoleDecisionSnapshot,
} from './authorization.types';

const now = 2_000;

function assignment(overrides: Partial<AuthorizationAssignmentSnapshot> = {}): AuthorizationAssignmentSnapshot {
  return {
    assignmentId: '1', principalType: 'admin', principalId: '7', roleId: '10', assignmentKind: 'additional',
    jobTitleId: null, validFromEpochMs: 1_000, expiresAtEpochMs: null, revokedAtEpochMs: null,
    role: { roleId: '10', principalType: 'admin', roleKind: 'additional', status: 'active', validFromEpochMs: 1_000, expiresAtEpochMs: null, isSuperAdministrator: false },
    jobTitle: null, scopeValues: [], ...overrides,
  };
}

function exception(overrides: Partial<PrincipalExceptionSnapshot> = {}): PrincipalExceptionSnapshot {
  return {
    exceptionId: '20', principalType: 'admin', principalId: '7', resourceActionId: '500', effect: 'allow',
    validFromEpochMs: 1_000, expiresAtEpochMs: null, revokedAtEpochMs: null, scopeValues: [], ...overrides,
  };
}

function decision(overrides: Partial<RoleDecisionSnapshot> = {}): RoleDecisionSnapshot {
  return { roleId: '10', resourceId: '100', actionId: '200', effect: 'allow', ...overrides };
}

function input(overrides: Partial<AuthorizationResolverInput> = {}): AuthorizationResolverInput {
  return {
    nowEpochMs: now,
    principal: { principalType: 'admin', principalId: '7', authorizationStatus: 'active', primaryJobTitleId: null },
    target: {
      resourceId: '100', actionId: '200', resourceActionId: '500', resourceStatus: 'active', actionStatus: 'active',
      resourceActionStatus: 'active', applicable: true, requiredScopes: [],
    },
    resourcePath: ['100', '90', '1'], assignments: [], roleDecisions: [], principalExceptions: [], ...overrides,
  };
}

describe('resolveAuthorization', () => {
  it('defaults to deny and denies suspended or inactive requests before grants', () => {
    expect(resolveAuthorization(input()).reason).toBe('no_applicable_allow');
    const granted = { assignments: [assignment()], roleDecisions: [decision()] };
    expect(resolveAuthorization(input({ ...granted, principal: { ...input().principal, authorizationStatus: 'suspended' } })).reason).toBe('principal_suspended');
    expect(resolveAuthorization(input({ ...granted, target: { ...input().target, resourceActionStatus: 'inactive' } })).reason).toBe('target_inactive');
    expect(resolveAuthorization(input({ ...granted, target: { ...input().target, applicable: false } })).reason).toBe('action_not_applicable');
  });

  it('uses the nearest explicit decision for each role and lets an allow from another role win', () => {
    const role11 = assignment({ assignmentId: '2', roleId: '11', role: { ...assignment().role, roleId: '11' } });
    const result = resolveAuthorization(input({
      assignments: [assignment(), role11],
      roleDecisions: [
        decision({ resourceId: '1', effect: 'allow' }),
        decision({ resourceId: '90', effect: 'deny' }),
        decision({ roleId: '11', resourceId: '1', effect: 'allow' }),
      ],
    }));
    expect(result).toMatchObject({ allowed: true, reason: 'allowed_by_role' });
  });

  it('applies exact user allow after roles and exact user deny last, without inheritance', () => {
    const roleDeny = decision({ effect: 'deny' });
    expect(resolveAuthorization(input({ roleDecisions: [roleDeny], assignments: [assignment()], principalExceptions: [exception()] })))
      .toMatchObject({ allowed: true, reason: 'allowed_by_principal_exception' });
    expect(resolveAuthorization(input({
      roleDecisions: [decision()], assignments: [assignment()],
      principalExceptions: [exception({ exceptionId: '21', effect: 'deny' })],
    }))).toMatchObject({ allowed: false, reason: 'principal_exception_deny' });
    expect(resolveAuthorization(input({
      principalExceptions: [exception({ resourceActionId: '999' })],
    }))).toMatchObject({ allowed: false, reason: 'no_applicable_allow' });
  });

  it('enforces half-open validity intervals for assignments, roles, and exceptions', () => {
    expect(resolveAuthorization(input({ assignments: [assignment({ validFromEpochMs: now })], roleDecisions: [decision()] })).allowed).toBe(true);
    expect(resolveAuthorization(input({ assignments: [assignment({ expiresAtEpochMs: now })], roleDecisions: [decision()] })).allowed).toBe(false);
    expect(resolveAuthorization(input({ assignments: [assignment({ revokedAtEpochMs: now })], roleDecisions: [decision()] })).allowed).toBe(false);
    expect(resolveAuthorization(input({ principalExceptions: [exception({ expiresAtEpochMs: now })] })).allowed).toBe(false);
  });

  it('accepts a primary assignment only when the active job-title projection matches exactly', () => {
    const primary = assignment({
      assignmentKind: 'primary', jobTitleId: '30',
      role: { ...assignment().role, roleKind: 'job_title_primary' },
      jobTitle: { jobTitleId: '30', principalType: 'admin', primaryRoleId: '10', status: 'active' },
    });
    const matchingPrincipal = { ...input().principal, primaryJobTitleId: '30' };
    expect(resolveAuthorization(input({ principal: matchingPrincipal, assignments: [primary], roleDecisions: [decision()] })).allowed).toBe(true);
    expect(resolveAuthorization(input({ assignments: [primary], roleDecisions: [decision()] })).allowed).toBe(false);
    expect(resolveAuthorization(input({
      principal: matchingPrincipal, assignments: [{ ...primary, jobTitle: { ...primary.jobTitle!, status: 'inactive' } }], roleDecisions: [decision()],
    })).allowed).toBe(false);
  });

  it('builds bounded DNF scopes: contributions OR, dimensions AND, values IN', () => {
    const requiredScopes = [
      { scopeDefinitionId: '31', scopeKey: 'campus', providerKey: 'campus.ids', valueKind: 'uint64' as const, status: 'active' as const },
      { scopeDefinitionId: '32', scopeKey: 'course', providerKey: 'course.keys', valueKind: 'ascii_key' as const, status: 'active' as const },
    ];
    const scoped = assignment({ scopeValues: [
      { scopeDefinitionId: '32', scopeKey: 'course', providerKey: 'course.keys', value: 'math.1' },
      { scopeDefinitionId: '31', scopeKey: 'campus', providerKey: 'campus.ids', value: '2' },
      { scopeDefinitionId: '31', scopeKey: 'campus', providerKey: 'campus.ids', value: '1' },
    ] });
    const result = resolveAuthorization(input({ target: { ...input().target, requiredScopes }, assignments: [scoped], roleDecisions: [decision()] }));
    expect(result.allowed).toBe(true);
    expect(result.scopePlan.contributions).toEqual([{ dimensions: [
      { scopeKey: 'campus', providerKey: 'campus.ids', values: ['1', '2'] },
      { scopeKey: 'course', providerKey: 'course.keys', values: ['math.1'] },
    ] }]);
    expect(resolveAuthorization(input({
      target: { ...input().target, requiredScopes }, assignments: [{ ...scoped, scopeValues: scoped.scopeValues.slice(0, 1) }], roleDecisions: [decision()],
    })).reason).toBe('scope_requirements_unsatisfied');
  });

  it('is deterministic under input permutations and never mutates its snapshot', () => {
    const assignments = [
      assignment({ assignmentId: '2', scopeValues: [] }),
      assignment({ assignmentId: '1', roleId: '11', role: { ...assignment().role, roleId: '11' }, scopeValues: [] }),
    ];
    const decisions = [decision(), decision({ roleId: '11', resourceId: '90' })];
    const original = input({ assignments, roleDecisions: decisions });
    const before = JSON.stringify(original);
    const expected = resolveAuthorization(original);
    for (const candidateAssignments of [assignments, [...assignments].reverse()]) {
      for (const candidateDecisions of [decisions, [...decisions].reverse()]) {
        expect(resolveAuthorization(input({ assignments: candidateAssignments, roleDecisions: candidateDecisions }))).toEqual(expected);
      }
    }
    expect(JSON.stringify(original)).toBe(before);
  });

  it.each([
    { principal: { ...input().principal, principalId: '01' } },
    { resourcePath: ['100', '90', '100'] },
    { nowEpochMs: Number.NaN },
    { target: { ...input().target, requiredScopes: [{ scopeDefinitionId: '31', scopeKey: 'Campus', providerKey: 'campus.ids', valueKind: 'uint64' as const, status: 'active' as const }] } },
  ])('fails closed for malformed canonical input', (override) => {
    expect(resolveAuthorization(input(override as Partial<AuthorizationResolverInput>))).toMatchObject({ allowed: false, reason: 'invalid_input' });
  });
});
