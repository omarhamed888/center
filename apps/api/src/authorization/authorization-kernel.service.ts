import { Injectable } from '@nestjs/common';
import type { PrincipalType } from './domain/authorization.types';
import { resolveAuthorization } from './domain/authorization-resolver';
import { AuthorizationSnapshotRepository } from './persistence/authorization-snapshot.repository';

@Injectable()
export class AuthorizationKernelService {
  constructor(private readonly snapshots: AuthorizationSnapshotRepository) {}

  async resolve(principalType: PrincipalType, principalId: string, resourceKey: string, actionKey: string, nowEpochMs: number) {
    const snapshot = await this.snapshots.load(principalType, principalId, resourceKey, actionKey, nowEpochMs);
    return snapshot === null
      ? { allowed: false as const, reason: 'invalid_input' as const, scopePlan: { contributions: [] as const } }
      : resolveAuthorization(snapshot);
  }
}
