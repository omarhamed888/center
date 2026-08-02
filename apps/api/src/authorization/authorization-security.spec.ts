import { assertValidAuditIdentifiers, sanitizeAuditPayload } from './audit/authorization-audit.writer';
import { authorizationCacheKey } from './cache/authorization-version-cache.port';
import { ScopeContributionPlan } from './domain/authorization.types';
import { scopePlanIsSubset } from './mutation/authorization-mutation-authority.port';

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
});
