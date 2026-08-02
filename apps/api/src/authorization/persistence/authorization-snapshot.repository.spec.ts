import { DataSource } from 'typeorm';
import { AUTHORIZATION_RESOLVER_LIMITS } from '../domain/authorization-resolver';
import { AuthorizationSnapshotRepository } from './authorization-snapshot.repository';

const cutoff = new Date('2026-08-02T12:00:00.123Z');
const target = [{ resource_id: '1', resource_status: 'active', action_id: '2', action_status: 'active', resource_action_id: '3', resource_action_status: 'active' }];
const principal = [{ principal_type: 'teacher', principal_id: '8', authorization_status: 'active', primary_job_title_id: null }];
const path = [{ ancestor_resource_id: '1', depth: 0, status: 'active' }];
const assignment = [{
  id: '4', principal_type: 'teacher', principal_id: '8', role_id: '5', assignment_kind: 'additional', job_title_id: null,
  valid_from: new Date('2026-01-01Z'), expires_at: null, revoked_at: null,
  role_principal_type: 'teacher', role_kind: 'additional', role_status: 'active', role_valid_from: new Date('2026-01-01Z'),
  role_expires_at: null, is_super_administrator: 0, loaded_job_title_id: null,
}];

function sourceWith(...results: unknown[][]): { source: DataSource; query: jest.Mock } {
  const query = jest.fn();
  for (const result of results) query.mockResolvedValueOnce(result);
  return { source: { query } as unknown as DataSource, query };
}

describe('AuthorizationSnapshotRepository cardinality and cutoff safety', () => {
  it('uses one DB cutoff, filters active rows before LIMIT, ranks nearest decisions before status evaluation, and carries statuses', async () => {
    const decision = [{ role_id: '5', resource_id: '1', action_id: '2', effect: 'allow', resource_status: 'inactive', action_status: 'active', resource_action_status: 'active' }];
    const { source, query } = sourceWith([{ cutoff }], target, principal, path, [], assignment, [], decision, [], []);
    const snapshot = await new AuthorizationSnapshotRepository(source).load('teacher', '8', 'root', 'read');
    expect(snapshot?.nowEpochMs).toBe(cutoff.getTime());
    expect(snapshot?.resourcePath).toEqual([{ resourceId: '1', status: 'active' }]);
    expect(snapshot?.roleDecisions[0]).toMatchObject({ resourceStatus: 'inactive', actionStatus: 'active', resourceActionStatus: 'active' });

    const calls = query.mock.calls.map(([sql, params]) => ({ sql: String(sql), params }));
    const assignmentsSql = calls.find((call) => call.sql.includes('FROM authz_principal_role_assignments pra'))!;
    expect(assignmentsSql.sql).toContain('pra.revoked_at IS NULL');
    expect(assignmentsSql.sql).toContain(`LIMIT ${AUTHORIZATION_RESOLVER_LIMITS.inputRows + 1}`);
    expect(assignmentsSql.params.slice(-4)).toEqual([cutoff, cutoff, cutoff, cutoff]);
    const decisionsSql = calls.find((call) => call.sql.includes('ROW_NUMBER()'))!;
    expect(decisionsSql.sql.indexOf('ROW_NUMBER()')).toBeLessThan(decisionsSql.sql.indexOf('WHERE ranked.nearest_rank = 1'));
    expect(decisionsSql.sql).toContain('resource_action_status');
    const exceptionsSql = calls.find((call) => call.sql.includes('FROM authz_principal_exceptions'))!;
    expect(exceptionsSql.sql).toContain('revoked_at IS NULL AND valid_from <= ?');
    expect(exceptionsSql.params.slice(-2)).toEqual([cutoff, cutoff]);
  });

  it.each([
    ['resource path', Array.from({ length: AUTHORIZATION_RESOLVER_LIMITS.pathLength + 1 }, (_, depth) => ({ ancestor_resource_id: String(depth + 1), depth, status: 'active' })),
      [[{ cutoff }], target, principal]],
    ['required scopes', Array.from({ length: AUTHORIZATION_RESOLVER_LIMITS.pathLength + 1 }, (_, index) => ({ scope_definition_id: String(index + 1) })),
      [[{ cutoff }], target, principal, path]],
    ['active assignments', Array.from({ length: AUTHORIZATION_RESOLVER_LIMITS.inputRows + 1 }, (_, index) => ({ ...assignment[0], id: String(index + 1) })),
      [[{ cutoff }], target, principal, path, []]],
    ['nearest role decisions', Array.from({ length: AUTHORIZATION_RESOLVER_LIMITS.inputRows + 1 }, (_, index) => ({ role_id: String(index + 1) })),
      [[{ cutoff }], target, principal, path, [], assignment, []]],
    ['active exact exceptions', Array.from({ length: AUTHORIZATION_RESOLVER_LIMITS.inputRows + 1 }, (_, index) => ({ id: String(index + 1) })),
      [[{ cutoff }], target, principal, path, [], assignment, [], []]],
  ])('fails closed when the %s sentinel row exists', async (_name, overflow, prefix) => {
    const { source } = sourceWith(...prefix as unknown[][], overflow as unknown[]);
    await expect(new AuthorizationSnapshotRepository(source).load('teacher', '8', 'root', 'read')).resolves.toBeNull();
  });

  it('uses an explicit transaction cutoff without consulting another clock domain', async () => {
    const { source, query } = sourceWith(target, principal, path, [], [], [], []);
    const snapshot = await new AuthorizationSnapshotRepository(source).load('teacher', '8', 'root', 'read', source, cutoff);
    expect(snapshot?.nowEpochMs).toBe(cutoff.getTime());
    expect(String(query.mock.calls[0][0])).not.toContain('UTC_TIMESTAMP');
  });
});
