import { QueryRunner } from 'typeorm';
import { AuthorizationResolverInput } from '../domain/authorization.types';
import { AuthorizationSnapshotRepository } from '../persistence/authorization-snapshot.repository';
import { DatabaseAuthorizationMutationAuthority } from './authorization-mutation-authority.port';

const cutoff = new Date('2026-08-02T12:00:00.000Z');
const snapshot: AuthorizationResolverInput = {
  nowEpochMs: cutoff.getTime(),
  principal: { principalType: 'admin', principalId: '2', authorizationStatus: 'active', primaryJobTitleId: null },
  target: { resourceId: '1', actionId: '2', resourceActionId: '3', resourceStatus: 'active', actionStatus: 'active',
    resourceActionStatus: 'active', applicable: true, requiredScopes: [] },
  resourcePath: [{ resourceId: '1', status: 'active' }], assignments: [], roleDecisions: [],
  principalExceptions: [{ exceptionId: '4', principalType: 'admin', principalId: '2', resourceActionId: '3', effect: 'allow',
    validFromEpochMs: cutoff.getTime(), expiresAtEpochMs: null, revokedAtEpochMs: null, scopeValues: [] }],
};

describe('DatabaseAuthorizationMutationAuthority', () => {
  it('recomputes the operation cell through the locked transaction at its coherent DB cutoff', async () => {
    const load = jest.fn().mockResolvedValue(snapshot);
    const authority = new DatabaseAuthorizationMutationAuthority({ load } as unknown as AuthorizationSnapshotRepository);
    const manager = { query: jest.fn() };
    await expect(authority.recompute({ manager } as unknown as QueryRunner, {
      operation: 'set_role_decision', actor: { principalType: 'admin', principalId: '2' }, targetKey: 'role:5:cell:6', coherentCutoff: cutoff,
    })).resolves.toEqual({ allowed: true, actorScopePlan: [{ dimensions: [] }] });
    expect(load).toHaveBeenCalledWith('admin', '2', 'authorization.roles', 'update', manager, cutoff);
  });

  it.each([null, new Error('storage fault')])('fails closed for missing snapshots and faults', async (outcome) => {
    const load = outcome instanceof Error ? jest.fn().mockRejectedValue(outcome) : jest.fn().mockResolvedValue(outcome);
    const authority = new DatabaseAuthorizationMutationAuthority({ load } as unknown as AuthorizationSnapshotRepository);
    await expect(authority.recompute({ manager: {} } as QueryRunner, {
      operation: 'suspend_principal', actor: { principalType: 'admin', principalId: '2' }, targetKey: 'admin:7', coherentCutoff: cutoff,
    })).resolves.toEqual({ allowed: false, actorScopePlan: [] });
  });
});
