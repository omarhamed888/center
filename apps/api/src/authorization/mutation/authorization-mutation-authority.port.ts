import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import { resolveAuthorization } from '../domain/authorization-resolver';
import type { PrincipalType, ScopeContributionPlan } from '../domain/authorization.types';
import { AuthorizationSnapshotRepository } from '../persistence/authorization-snapshot.repository';

export type AuthorizationMutationOperation = 'change_primary_job_title' | 'set_role_decision' | 'suspend_principal' | 'revoke_assignment';

export interface MutationAuthorityRequest {
  readonly operation: AuthorizationMutationOperation;
  readonly actor: { principalType: PrincipalType; principalId: string };
  readonly subject?: { principalType: PrincipalType; principalId: string };
  readonly targetKey: string;
  readonly coherentCutoff: Date;
}

export interface MutationAuthorityDecision {
  readonly allowed: boolean;
  readonly actorScopePlan: readonly ScopeContributionPlan[];
}

export interface AuthorizationMutationAuthorityPort {
  /** Must recompute authority through the supplied transaction after all ordered locks are held. */
  recompute(queryRunner: QueryRunner, request: MutationAuthorityRequest): Promise<MutationAuthorityDecision>;
}

export const AUTHORIZATION_MUTATION_AUTHORITY = Symbol('AUTHORIZATION_MUTATION_AUTHORITY');

const operationCells: Record<AuthorizationMutationOperation, { resourceKey: string; actionKey: string }> = {
  change_primary_job_title: { resourceKey: 'authorization.job_titles', actionKey: 'assign' },
  set_role_decision: { resourceKey: 'authorization.roles', actionKey: 'update' },
  suspend_principal: { resourceKey: 'authorization.principals', actionKey: 'suspend' },
  revoke_assignment: { resourceKey: 'authorization.assignments', actionKey: 'revoke' },
};

/** Transaction-local authority implementation; any storage/snapshot fault becomes a deny. */
@Injectable()
export class DatabaseAuthorizationMutationAuthority implements AuthorizationMutationAuthorityPort {
  constructor(private readonly snapshots: AuthorizationSnapshotRepository) {}

  async recompute(queryRunner: QueryRunner, request: MutationAuthorityRequest): Promise<MutationAuthorityDecision> {
    try {
      const cell = operationCells[request.operation];
      const snapshot = await this.snapshots.load(request.actor.principalType, request.actor.principalId,
        cell.resourceKey, cell.actionKey, queryRunner.manager, request.coherentCutoff);
      if (snapshot === null) return { allowed: false, actorScopePlan: [] };
      const resolution = resolveAuthorization(snapshot);
      return { allowed: resolution.allowed, actorScopePlan: resolution.allowed ? resolution.scopePlan.contributions : [] };
    } catch {
      return { allowed: false, actorScopePlan: [] };
    }
  }
}

@Injectable()
export class DenyAllAuthorizationMutationAuthority implements AuthorizationMutationAuthorityPort {
  async recompute(_queryRunner: QueryRunner, _request: MutationAuthorityRequest): Promise<MutationAuthorityDecision> {
    return { allowed: false, actorScopePlan: [] };
  }
}

/** Every impacted conjunction must be contained by at least one actor-authority conjunction. */
export function scopePlanIsSubset(
  impacted: readonly ScopeContributionPlan[],
  actor: readonly ScopeContributionPlan[],
): boolean {
  return impacted.every((impactContribution) => actor.some((actorContribution) =>
    actorContribution.dimensions.every((actorDimension) => {
      const impactDimension = impactContribution.dimensions.find((candidate) =>
        candidate.scopeKey === actorDimension.scopeKey && candidate.providerKey === actorDimension.providerKey);
      return impactDimension !== undefined
        && impactDimension.values.every((value) => actorDimension.values.includes(value));
    })));
}
