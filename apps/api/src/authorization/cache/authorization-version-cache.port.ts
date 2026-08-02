import type { PrincipalType } from '../domain/authorization.types';

export interface AuthorizationVersionCachePort {
  evictPrincipal(principalType: PrincipalType, principalId: string): Promise<void>;
}

export const AUTHORIZATION_VERSION_CACHE = Symbol('AUTHORIZATION_VERSION_CACHE');

export function authorizationCacheKey(
  globalVersion: string,
  principalType: PrincipalType,
  principalId: string,
  principalVersion: string,
): string {
  return `authz:${globalVersion}:${principalType}:${principalId}:${principalVersion}`;
}

export class NoopAuthorizationVersionCache implements AuthorizationVersionCachePort {
  async evictPrincipal(_principalType: PrincipalType, _principalId: string): Promise<void> {}
}
