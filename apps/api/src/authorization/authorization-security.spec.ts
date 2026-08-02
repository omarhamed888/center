import { sanitizeAuditMetadata } from './audit/authorization-audit.writer';
import { authorizationCacheKey } from './cache/authorization-version-cache.port';
import { ScopeContributionPlan } from './domain/authorization.types';
import { scopePlanIsSubset } from './mutation/authorization-mutation-authority.port';

describe('authorization security helpers', () => {
  it('uses all correctness versions in the advisory cache key', () => {
    expect(authorizationCacheKey('9', 'teacher', '42', '7')).toBe('authz:9:teacher:42:7');
  });

  it('allowlists metadata and removes token, cookie, network, and PII-shaped fields recursively', () => {
    expect(sanitizeAuditMetadata({
      operation: 'set_role', changedFields: ['effect'], count: 1,
      accessToken: 'never', email: 'never', arbitrary: 'never',
      scopeKeys: [{ key: 'campus', cookie: 'never', ip_address: 'never' }],
    })).toEqual({ operation: 'set_role', changedFields: ['effect'], count: 1, scopeKeys: [{ key: 'campus' }] });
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
