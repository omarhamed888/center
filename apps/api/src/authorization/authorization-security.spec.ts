import { assertValidAuditIdentifiers, sanitizeAuditPayload } from './audit/authorization-audit.writer';
import { authorizationCacheKey } from './cache/authorization-version-cache.port';
import { ScopeContributionPlan } from './domain/authorization.types';
import {
  DenyAllAuthorizationMutationAuthority,
  scopePlanIsSubset,
} from './mutation/authorization-mutation-authority.port';
import { AuthorizationMutationError } from './mutation/authorization-transaction.service';

describe('authorization security helpers', () => {
  it('uses all correctness versions in the advisory cache key', () => {
    expect(authorizationCacheKey('9', 'teacher', '42', '7')).toBe('authz:9:teacher:42:7');
  });

  it('uses per-event allowlists and rejects every non-allowlisted before/after/metadata field', () => {
    expect(sanitizeAuditPayload('role_decision.set', 'metadata', { operation: 'set_role_decision', count: 1 }))
      .toEqual({ operation: 'set_role_decision', count: 1 });
    expect(() => sanitizeAuditPayload('role_decision.set', 'metadata', { operation: 'set_role', accessToken: 'never' })).toThrow('non-allowlisted');
    expect(() => sanitizeAuditPayload('primary_job_title.changed', 'before', { email: 'never' })).toThrow('non-allowlisted');
    expect(() => sanitizeAuditPayload('unknown.event', 'metadata', {})).toThrow('Unsupported');
  });

  it('strictly validates bounded reason and request identifiers', () => {
    expect(() => assertValidAuditIdentifiers('approved_change.v1', 'req-123:abc')).not.toThrow();
    expect(() => assertValidAuditIdentifiers('contains space')).toThrow('reasonCode');
    expect(() => assertValidAuditIdentifiers('ok', `r${'x'.repeat(128)}`)).toThrow('requestId');
    for (const invalid of [undefined, null, 1, true, {}, []]) expect(() => assertValidAuditIdentifiers(invalid)).toThrow('reasonCode');
    for (const invalid of [null, 1, true, {}, []]) expect(() => assertValidAuditIdentifiers('approved', invalid)).toThrow('requestId');
  });

  it('accepts only requested DNF contributions covered by an actor contribution', () => {
    const actor: ScopeContributionPlan[] = [{ dimensions: [
      { scopeKey: 'campus', providerKey: 'campus.ids', values: ['1', '2'] },
      { scopeKey: 'course', providerKey: 'course.keys', values: ['math'] },
    ] }];
    expect(scopePlanIsSubset([{ dimensions: [
      { scopeKey: 'campus', providerKey: 'campus.ids', values: ['2'] },
      { scopeKey: 'course', providerKey: 'course.keys', values: ['math'] },
      { scopeKey: 'section', providerKey: 'section.ids', values: ['8'] },
    ] }], actor)).toBe(true);
    expect(scopePlanIsSubset([{ dimensions: [
      { scopeKey: 'campus', providerKey: 'campus.ids', values: ['3'] },
      { scopeKey: 'course', providerKey: 'course.keys', values: ['math'] },
    ] }], actor)).toBe(false);
    expect(scopePlanIsSubset([{ dimensions: [{ scopeKey: 'campus', providerKey: 'campus.ids', values: ['1'] }] }], actor)).toBe(false);
  });

  it('rejects grant/assign/override impact beyond effective actor authority (anti-escalation)', () => {
    const actor: ScopeContributionPlan[] = [{ dimensions: [
      { scopeKey: 'campus', providerKey: 'campus.ids', values: ['1'] },
    ] }];
    // Empty impact never escalates; empty actor cannot cover any non-empty impact.
    expect(scopePlanIsSubset([], actor)).toBe(true);
    expect(scopePlanIsSubset([], [])).toBe(true);
    expect(scopePlanIsSubset([{ dimensions: [{ scopeKey: 'campus', providerKey: 'campus.ids', values: ['1'] }] }], [])).toBe(false);
    // Broadening to a campus the actor does not hold is rejected.
    expect(scopePlanIsSubset([{ dimensions: [
      { scopeKey: 'campus', providerKey: 'campus.ids', values: ['1', '2'] },
    ] }], actor)).toBe(false);
    // Exact match remains allowed.
    expect(scopePlanIsSubset([{ dimensions: [
      { scopeKey: 'campus', providerKey: 'campus.ids', values: ['1'] },
    ] }], actor)).toBe(true);
  });

  it('fail-closed deny-all authority never authorizes mutations', async () => {
    const denyAll = new DenyAllAuthorizationMutationAuthority();
    await expect(denyAll.recompute({} as never, {
      operation: 'set_role_decision',
      actor: { principalType: 'admin', principalId: '1' },
      targetKey: 'role:1:cell:1',
      coherentCutoff: new Date('2026-08-03T00:00:00.000Z'),
    })).resolves.toEqual({ allowed: false, actorScopePlan: [] });
  });

  it('exposes fail-closed mutation codes for self-lockout, last-super, protected, fanout, and escalation', () => {
    for (const code of [
      'self_lockout',
      'last_super_administrator',
      'protected_target',
      'fanout_limit',
      'scope_escalation',
      'not_authorized',
    ] as const) {
      const error = new AuthorizationMutationError(code);
      expect(error.code).toBe(code);
      expect(error).toBeInstanceOf(Error);
    }
  });
});
