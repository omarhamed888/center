import type { AuthorizationEffect, PrincipalType, ScopeValueKind } from '../domain/authorization.types';

export interface AuthorizationCatalogManifest {
  readonly version: string;
  readonly legacyGuardName: string;
  readonly resources: readonly { key: string; parentKey: string | null; displayName: string }[];
  readonly actions: readonly { key: string; displayName: string }[];
  readonly scopes: readonly { key: string; providerKey: string; valueKind: ScopeValueKind }[];
  readonly cells: readonly { resourceKey: string; actionKey: string; permissionKey: string; requiredScopeKeys: readonly string[] }[];
  readonly roles: readonly {
    key: string;
    principalType: PrincipalType;
    kind: 'job_title_primary' | 'additional';
    protected: boolean;
    superAdministrator: boolean;
    decisions: readonly { resourceKey: string; actionKey: string; effect: AuthorizationEffect }[];
  }[];
  readonly jobTitles: readonly { key: string; principalType: PrincipalType; primaryRoleKey: string; protected: boolean }[];
  readonly legacyRoleMappings: readonly { legacyRoleId: string; roleKey: string }[];
  readonly legacyPermissionMappings: readonly { legacyPermissionId: string; permissionKey: string }[];
  readonly explicitSuperLegacyRoleIds: readonly string[];
  readonly bootstrapSuperAdministrator: null | { principalType: 'admin'; principalId: string; jobTitleKey: string };
}

const stableKey = /^[a-z][a-z0-9_.-]{0,127}$/;
const canonicalId = /^[1-9][0-9]*$/;

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const value of values) (seen.has(value) ? duplicate : seen).add(value);
  return [...duplicate].sort();
}

export function validateAuthorizationCatalog(manifest: AuthorizationCatalogManifest): readonly string[] {
  const errors: string[] = [];
  const checkKeys = (kind: string, values: readonly string[]) => {
    for (const key of values) if (!stableKey.test(key)) errors.push(`${kind}.invalid_key:${key}`);
    for (const key of duplicates(values)) errors.push(`${kind}.duplicate_key:${key}`);
  };
  checkKeys('resource', manifest.resources.map((item) => item.key));
  checkKeys('action', manifest.actions.map((item) => item.key));
  checkKeys('scope', manifest.scopes.map((item) => item.key));
  checkKeys('scope_provider', manifest.scopes.map((item) => item.providerKey));
  checkKeys('role', manifest.roles.map((item) => item.key));
  checkKeys('job_title', manifest.jobTitles.map((item) => item.key));
  if (!stableKey.test(manifest.version) || !stableKey.test(manifest.legacyGuardName)) errors.push('manifest.invalid_identity');

  const resources = new Map(manifest.resources.map((item) => [item.key, item]));
  const actions = new Set(manifest.actions.map((item) => item.key));
  const scopes = new Set(manifest.scopes.map((item) => item.key));
  const roots = manifest.resources.filter((item) => item.parentKey === null);
  if (roots.length !== 1) errors.push('resource.exactly_one_root_required');
  for (const resource of manifest.resources) {
    if (resource.parentKey !== null && !resources.has(resource.parentKey)) errors.push(`resource.missing_parent:${resource.key}`);
    const visited = new Set<string>([resource.key]);
    let parent = resource.parentKey;
    while (parent !== null) {
      if (visited.has(parent)) { errors.push(`resource.cycle:${resource.key}`); break; }
      visited.add(parent);
      parent = resources.get(parent)?.parentKey ?? null;
    }
  }

  const cellKeys = manifest.cells.map((cell) => `${cell.resourceKey}:${cell.actionKey}`);
  for (const duplicate of duplicates(cellKeys)) errors.push(`cell.duplicate:${duplicate}`);
  for (const cell of manifest.cells) {
    if (!resources.has(cell.resourceKey)) errors.push(`cell.unknown_resource:${cell.permissionKey}`);
    if (!actions.has(cell.actionKey)) errors.push(`cell.unknown_action:${cell.permissionKey}`);
    if (cell.permissionKey !== `${cell.resourceKey}:${cell.actionKey}`) errors.push(`cell.noncanonical_permission:${cell.permissionKey}`);
    for (const scope of cell.requiredScopeKeys) if (!scopes.has(scope)) errors.push(`cell.unknown_scope:${cell.permissionKey}:${scope}`);
    for (const scope of duplicates(cell.requiredScopeKeys)) errors.push(`cell.duplicate_scope:${cell.permissionKey}:${scope}`);
  }

  const roles = new Map(manifest.roles.map((role) => [role.key, role]));
  for (const role of manifest.roles) for (const decision of role.decisions) {
    if (!cellKeys.includes(`${decision.resourceKey}:${decision.actionKey}`)) errors.push(`role.unknown_cell:${role.key}:${decision.resourceKey}:${decision.actionKey}`);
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
  if (superRoles.length === 1) {
    const role = superRoles[0];
    if (role.principalType !== 'admin' || role.kind !== 'job_title_primary' || !role.protected) errors.push('role.invalid_super_invariants');
    if (root) for (const rootCell of manifest.cells.filter((cell) => cell.resourceKey === root.key)) {
      if (!role.decisions.some((decision) => decision.resourceKey === rootCell.resourceKey
        && decision.actionKey === rootCell.actionKey && decision.effect === 'allow')) errors.push(`role.super_missing_root_allow:${rootCell.permissionKey}`);
    }
  }

  for (const mapping of manifest.legacyRoleMappings) {
    if (!canonicalId.test(mapping.legacyRoleId) || !roles.has(mapping.roleKey)) errors.push(`legacy_role.invalid_mapping:${mapping.legacyRoleId}`);
    if (roles.get(mapping.roleKey)?.superAdministrator && !manifest.explicitSuperLegacyRoleIds.includes(mapping.legacyRoleId)) {
      errors.push(`legacy_role.implicit_super_forbidden:${mapping.legacyRoleId}`);
    }
  }
  for (const id of duplicates(manifest.legacyRoleMappings.map((mapping) => mapping.legacyRoleId))) errors.push(`legacy_role.ambiguous:${id}`);
  const permissions = new Set(manifest.cells.map((cell) => cell.permissionKey));
  for (const mapping of manifest.legacyPermissionMappings) {
    if (!canonicalId.test(mapping.legacyPermissionId) || !permissions.has(mapping.permissionKey)) errors.push(`legacy_permission.invalid_mapping:${mapping.legacyPermissionId}`);
  }
  for (const id of duplicates(manifest.legacyPermissionMappings.map((mapping) => mapping.legacyPermissionId))) errors.push(`legacy_permission.ambiguous:${id}`);
  if (manifest.bootstrapSuperAdministrator !== null) {
    const jobTitle = manifest.jobTitles.find((item) => item.key === manifest.bootstrapSuperAdministrator?.jobTitleKey);
    if (!canonicalId.test(manifest.bootstrapSuperAdministrator.principalId) || !jobTitle
      || !roles.get(jobTitle.primaryRoleKey)?.superAdministrator) errors.push('bootstrap.invalid_super_administrator');
  }
  return [...new Set(errors)].sort();
}
