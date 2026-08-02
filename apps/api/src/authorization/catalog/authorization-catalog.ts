import { AUTHORIZATION_RESOLVER_LIMITS } from '../domain/authorization-resolver';
import type { AuthorizationEffect, PrincipalType, ScopeValueKind } from '../domain/authorization.types';

export interface AuthorizationCatalogManifest {
  readonly version: string;
  readonly resources: readonly { key: string; parentKey: string | null; displayName: string }[];
  readonly actions: readonly { key: string; displayName: string }[];
  readonly scopes: readonly { key: string; providerKey: string; valueKind: ScopeValueKind }[];
  readonly cells: readonly { resourceKey: string; actionKey: string; permissionKey: string; requiredScopeKeys: readonly string[] }[];
  readonly roles: readonly {
    key: string;
    displayName: string;
    principalType: PrincipalType;
    kind: 'job_title_primary' | 'additional';
    protected: boolean;
    superAdministrator: boolean;
    decisions: readonly { resourceKey: string; actionKey: string; effect: AuthorizationEffect }[];
  }[];
  readonly jobTitles: readonly { key: string; displayName: string; principalType: PrincipalType; primaryRoleKey: string; protected: boolean }[];
  readonly legacyGuardPrincipalTypes: readonly { guardName: string; principalType: PrincipalType }[];
  readonly legacyRoleMappings: readonly { guardName: string; legacyRoleId: string; legacyRoleName: string; roleKey: string }[];
  readonly legacyPermissionMappings: readonly { guardName: string; legacyPermissionId: string; legacyPermissionName: string; permissionKey: string }[];
  readonly explicitSuperLegacyRoles: readonly { guardName: string; legacyRoleId: string }[];
  readonly bootstrapSuperAdministrator: null | { principalType: 'admin'; principalId: string; jobTitleKey: string };
}

const canonicalId = /^[1-9][0-9]*$/;
const keyPattern = (maximum: number) => new RegExp(`^[a-z][a-z0-9_.-]{0,${maximum - 1}}$`);
const resourceKey = keyPattern(128);
const actionKey = keyPattern(96);
const scopeKey = keyPattern(96);
const stable128 = keyPattern(128);
const stable64 = keyPattern(64);
const identity = (guardName: string, id: string): string => `${guardName}:${id}`;

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const value of values) (seen.has(value) ? duplicate : seen).add(value);
  return [...duplicate].sort();
}

export function validateAuthorizationCatalog(manifest: AuthorizationCatalogManifest): readonly string[] {
  const errors: string[] = [];
  const checkKeys = (kind: string, values: readonly string[], pattern: RegExp) => {
    for (const key of values) if (!pattern.test(key)) errors.push(`${kind}.invalid_key:${key}`);
    for (const key of duplicates(values)) errors.push(`${kind}.duplicate_key:${key}`);
  };
  checkKeys('resource', manifest.resources.map((item) => item.key), resourceKey);
  checkKeys('action', manifest.actions.map((item) => item.key), actionKey);
  checkKeys('scope', manifest.scopes.map((item) => item.key), scopeKey);
  checkKeys('scope_provider', manifest.scopes.map((item) => item.providerKey), stable128);
  checkKeys('role', manifest.roles.map((item) => item.key), stable128);
  checkKeys('job_title', manifest.jobTitles.map((item) => item.key), stable128);
  if (!stable64.test(manifest.version)) errors.push('manifest.invalid_version');
  const guardTypes = new Map<string, PrincipalType>();
  for (const guard of manifest.legacyGuardPrincipalTypes) {
    if (!stable64.test(guard.guardName) || !['admin', 'teacher', 'student'].includes(guard.principalType)) {
      errors.push(`legacy_guard.invalid_mapping:${guard.guardName}`);
    }
    guardTypes.set(guard.guardName, guard.principalType);
  }
  for (const guardName of duplicates(manifest.legacyGuardPrincipalTypes.map((guard) => guard.guardName))) {
    errors.push(`legacy_guard.duplicate:${guardName}`);
  }
  for (const item of [...manifest.resources, ...manifest.actions, ...manifest.roles, ...manifest.jobTitles]) {
    if (item.displayName.length === 0 || item.displayName.length > 255) errors.push(`catalog.invalid_display_name:${item.key}`);
  }

  const resources = new Map(manifest.resources.map((item) => [item.key, item]));
  const actions = new Set(manifest.actions.map((item) => item.key));
  const scopes = new Set(manifest.scopes.map((item) => item.key));
  const roots = manifest.resources.filter((item) => item.parentKey === null);
  if (roots.length !== 1) errors.push('resource.exactly_one_root_required');
  for (const resource of manifest.resources) {
    if (resource.parentKey !== null && !resources.has(resource.parentKey)) errors.push(`resource.missing_parent:${resource.key}`);
    const visited = new Set<string>([resource.key]);
    let parent = resource.parentKey;
    let pathLength = 1;
    while (parent !== null) {
      if (visited.has(parent)) { errors.push(`resource.cycle:${resource.key}`); break; }
      visited.add(parent); pathLength += 1;
      if (pathLength > AUTHORIZATION_RESOLVER_LIMITS.pathLength) {
        errors.push(`resource.path_limit_exceeded:${resource.key}`); break;
      }
      parent = resources.get(parent)?.parentKey ?? null;
    }
  }

  const cellKeys = manifest.cells.map((cell) => `${cell.resourceKey}:${cell.actionKey}`);
  for (const duplicate of duplicates(cellKeys)) errors.push(`cell.duplicate:${duplicate}`);
  for (const cell of manifest.cells) {
    if (!resources.has(cell.resourceKey)) errors.push(`cell.unknown_resource:${cell.permissionKey}`);
    if (!actions.has(cell.actionKey)) errors.push(`cell.unknown_action:${cell.permissionKey}`);
    if (cell.permissionKey !== `${cell.resourceKey}:${cell.actionKey}` || cell.permissionKey.length > 225) errors.push(`cell.noncanonical_permission:${cell.permissionKey}`);
    if (cell.requiredScopeKeys.length > AUTHORIZATION_RESOLVER_LIMITS.pathLength) errors.push(`cell.scope_limit_exceeded:${cell.permissionKey}`);
    for (const required of cell.requiredScopeKeys) if (!scopes.has(required)) errors.push(`cell.unknown_scope:${cell.permissionKey}:${required}`);
    for (const duplicate of duplicates(cell.requiredScopeKeys)) errors.push(`cell.duplicate_scope:${cell.permissionKey}:${duplicate}`);
  }

  const roles = new Map(manifest.roles.map((role) => [role.key, role]));
  for (const role of manifest.roles) {
    const decisionKeys = role.decisions.map((decision) => `${decision.resourceKey}:${decision.actionKey}`);
    for (const duplicate of duplicates(decisionKeys)) {
      errors.push(`role.duplicate_decision:${role.key}:${duplicate}`);
      if (new Set(role.decisions.filter((decision) => `${decision.resourceKey}:${decision.actionKey}` === duplicate).map((decision) => decision.effect)).size > 1) {
        errors.push(`role.conflicting_decision:${role.key}:${duplicate}`);
      }
    }
    for (const decision of role.decisions) if (!cellKeys.includes(`${decision.resourceKey}:${decision.actionKey}`)) {
      errors.push(`role.unknown_cell:${role.key}:${decision.resourceKey}:${decision.actionKey}`);
    }
  }
  const primaryRoles = new Set<string>();
  for (const jobTitle of manifest.jobTitles) {
    const role = roles.get(jobTitle.primaryRoleKey);
    if (!role || role.kind !== 'job_title_primary' || role.principalType !== jobTitle.principalType) errors.push(`job_title.invalid_primary_role:${jobTitle.key}`);
    if (primaryRoles.has(jobTitle.primaryRoleKey)) errors.push(`job_title.role_reused:${jobTitle.primaryRoleKey}`);
    primaryRoles.add(jobTitle.primaryRoleKey);
  }

  const superRoles = manifest.roles.filter((role) => role.superAdministrator);
  if (superRoles.length !== 1) errors.push('role.exactly_one_super_required');
  const root = roots[0];
  if (root) {
    const descendantActions = new Set(manifest.cells.filter((cell) => cell.resourceKey !== root.key).map((cell) => cell.actionKey));
    for (const usedAction of descendantActions) {
      if (!manifest.cells.some((cell) => cell.resourceKey === root.key && cell.actionKey === usedAction)) {
        errors.push(`cell.missing_root_applicability:${usedAction}`);
      }
    }
  }
  if (superRoles.length === 1) {
    const role = superRoles[0];
    if (role.principalType !== 'admin' || role.kind !== 'job_title_primary' || !role.protected) errors.push('role.invalid_super_invariants');
    if (root) {
      for (const rootCell of manifest.cells.filter((cell) => cell.resourceKey === root.key)) {
        if (!role.decisions.some((decision) => decision.resourceKey === rootCell.resourceKey
          && decision.actionKey === rootCell.actionKey && decision.effect === 'allow')) errors.push(`role.super_missing_root_allow:${rootCell.permissionKey}`);
      }
    }
  }

  const explicitSuper = new Set(manifest.explicitSuperLegacyRoles.map((item) => identity(item.guardName, item.legacyRoleId)));
  for (const mapping of manifest.legacyRoleMappings) {
    const sourceIdentity = identity(mapping.guardName, mapping.legacyRoleId);
    const targetRole = roles.get(mapping.roleKey);
    if (!stable64.test(mapping.guardName) || !canonicalId.test(mapping.legacyRoleId)
      || mapping.legacyRoleName.length === 0 || mapping.legacyRoleName.length > 255 || !targetRole) {
      errors.push(`legacy_role.invalid_mapping:${sourceIdentity}`);
    }
    const guardType = guardTypes.get(mapping.guardName);
    if (!guardType) errors.push(`legacy_role.unknown_guard:${sourceIdentity}`);
    else if (targetRole && targetRole.principalType !== guardType) errors.push(`legacy_role.guard_type_mismatch:${sourceIdentity}:${targetRole.principalType}`);
    if (targetRole?.superAdministrator && !explicitSuper.has(sourceIdentity)) errors.push(`legacy_role.implicit_super_forbidden:${sourceIdentity}`);
  }
  for (const sourceIdentity of duplicates(manifest.legacyRoleMappings.map((mapping) => identity(mapping.guardName, mapping.legacyRoleId)))) {
    errors.push(`legacy_role.ambiguous:${sourceIdentity}`);
  }
  const permissions = new Set(manifest.cells.map((cell) => cell.permissionKey));
  for (const mapping of manifest.legacyPermissionMappings) {
    const sourceIdentity = identity(mapping.guardName, mapping.legacyPermissionId);
    if (!stable64.test(mapping.guardName) || !canonicalId.test(mapping.legacyPermissionId)
      || mapping.legacyPermissionName.length === 0 || mapping.legacyPermissionName.length > 255 || !permissions.has(mapping.permissionKey)) {
      errors.push(`legacy_permission.invalid_mapping:${sourceIdentity}`);
    }
    if (!guardTypes.has(mapping.guardName)) errors.push(`legacy_permission.unknown_guard:${sourceIdentity}`);
  }
  for (const sourceIdentity of duplicates(manifest.legacyPermissionMappings.map((mapping) => identity(mapping.guardName, mapping.legacyPermissionId)))) {
    errors.push(`legacy_permission.ambiguous:${sourceIdentity}`);
  }
  for (const item of manifest.explicitSuperLegacyRoles) {
    const sourceIdentity = identity(item.guardName, item.legacyRoleId);
    const mapping = manifest.legacyRoleMappings.find((candidate) => identity(candidate.guardName, candidate.legacyRoleId) === sourceIdentity);
    const targetRole = mapping ? roles.get(mapping.roleKey) : undefined;
    if (!stable64.test(item.guardName) || !canonicalId.test(item.legacyRoleId) || guardTypes.get(item.guardName) !== 'admin'
      || targetRole?.principalType !== 'admin' || targetRole.superAdministrator !== true) {
      errors.push(`legacy_super.invalid_mapping:${sourceIdentity}`);
    }
  }
  if (manifest.bootstrapSuperAdministrator !== null) {
    const jobTitle = manifest.jobTitles.find((item) => item.key === manifest.bootstrapSuperAdministrator?.jobTitleKey);
    if (!canonicalId.test(manifest.bootstrapSuperAdministrator.principalId) || !jobTitle
      || !roles.get(jobTitle.primaryRoleKey)?.superAdministrator) errors.push('bootstrap.invalid_super_administrator');
  }
  return [...new Set(errors)].sort();
}
