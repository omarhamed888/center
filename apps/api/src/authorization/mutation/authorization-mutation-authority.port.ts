import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import type { PrincipalType, ScopeContributionPlan } from '../domain/authorization.types';

export interface MutationAuthorityRequest {
  readonly operation: string;
  readonly actor: { principalType: PrincipalType; principalId: string };
  readonly subject?: { principalType: PrincipalType; principalId: string };
  readonly targetKey: string;
}

export interface MutationAuthorityDecision {
  readonly allowed: boolean;
  readonly actorScopePlan?: readonly ScopeContributionPlan[];
}

export interface AuthorizationMutationAuthorityPort {
  /** Must recompute authority through the supplied transaction after all ordered locks are held. */
  recompute(queryRunner: QueryRunner, request: MutationAuthorityRequest): Promise<MutationAuthorityDecision>;
}

export const AUTHORIZATION_MUTATION_AUTHORITY = Symbol('AUTHORIZATION_MUTATION_AUTHORITY');

@Injectable()
export class DenyAllAuthorizationMutationAuthority implements AuthorizationMutationAuthorityPort {
  async recompute(_queryRunner: QueryRunner, _request: MutationAuthorityRequest): Promise<MutationAuthorityDecision> {
    return { allowed: false };
  }
}

export function scopePlanIsSubset(
  requested: readonly ScopeContributionPlan[],
  actor: readonly ScopeContributionPlan[],
): boolean {
  return requested.every((requestedContribution) => actor.some((actorContribution) =>
    actorContribution.dimensions.every((actorDimension) => {
      const requestedDimension = requestedContribution.dimensions.find((candidate) =>
        candidate.scopeKey === actorDimension.scopeKey && candidate.providerKey === actorDimension.providerKey);
      return requestedDimension !== undefined
        && requestedDimension.values.every((value) => actorDimension.values.includes(value));
    })));
}
