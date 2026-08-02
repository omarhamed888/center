import { createHash } from 'node:crypto';
import type { PrincipalType } from '../domain/authorization.types';
import { AuthorizationCatalogManifest, validateAuthorizationCatalog } from './authorization-catalog';

export interface LegacyAuthorizationSnapshot {
  readonly roles: readonly { id: string; name: string; guardName: string }[];
  readonly permissions: readonly { id: string; name: string; guardName: string }[];
  readonly rolePermissions: readonly { guardName: string; roleId: string; permissionId: string }[];
  readonly principals: readonly { guardName: string; principalType: string; principalId: string; active: boolean }[];
  readonly principalRoles: readonly { guardName: string; principalType: string; principalId: string; roleId: string }[];
  readonly directPermissions: readonly { guardName: string; principalType: string; principalId: string; permissionId: string }[];
}

export interface LegacyMappingDryRunReport {
  readonly mode: 'dry_run';
  readonly sourceFingerprint: string;
  readonly manifestVersion: string;
  readonly blocked: boolean;
  readonly counts: Readonly<Record<string, number>>;
  readonly problems: {
    readonly manifest: readonly string[];
    readonly unmappedRoles: readonly string[];
    readonly unmappedPermissions: readonly string[];
    readonly ambiguousMappings: readonly string[];
    readonly staleMappings: readonly string[];
    readonly crossGuardReferences: readonly string[];
    readonly guardTypeMismatches: readonly string[];
    readonly orphanReferences: readonly string[];
    readonly unsupportedPrincipals: readonly string[];
    readonly scopeRequiredConversions: readonly string[];
    readonly missingJobTitles: readonly string[];
  };
  readonly proposed: {
    readonly roleProvenance: readonly { guardName: string; legacyRoleId: string; legacyRoleName: string; roleKey: string }[];
    readonly permissionProvenance: readonly { guardName: string; legacyPermissionId: string; legacyPermissionName: string; permissionKey: string }[];
    readonly roleDecisions: readonly { roleKey: string; permissionKey: string; effect: 'allow' }[];
    readonly assignments: readonly { principalType: PrincipalType; principalId: string; roleKey: string; assignmentKind: 'primary' | 'additional'; jobTitleKey: string | null }[];
    readonly principalExceptions: readonly { principalType: PrincipalType; principalId: string; permissionKey: string; effect: 'allow' }[];
    readonly bootstrap: AuthorizationCatalogManifest['bootstrapSuperAdministrator'];
  };
}

const canonical = (value: unknown): unknown => Array.isArray(value)
  ? [...value].map(canonical).sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)))
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([left], [right]) => left.localeCompare(right)).map(([key, item]) => [key, canonical(item)]))
    : value;
const uniqueSorted = (values: readonly string[]): string[] => [...new Set(values)].sort();
const principalTypes = new Set(['admin', 'teacher', 'student']);
const sourceIdentity = (guardName: string, id: string): string => `${guardName}:${id}`;
const principalIdentity = (guardName: string, type: string, id: string): string => `${guardName}:${type}:${id}`;

/** Produces proposals and diagnostics only. It has no database or filesystem write path. */
export function dryRunLegacyAuthorizationMapping(
  manifest: AuthorizationCatalogManifest,
  source: LegacyAuthorizationSnapshot,
): LegacyMappingDryRunReport {
  const fingerprint = createHash('sha256').update(JSON.stringify(canonical(source))).digest('hex');
  const manifestErrors = validateAuthorizationCatalog(manifest);
  const roles = new Map(source.roles.map((role) => [sourceIdentity(role.guardName, role.id), role]));
  const permissions = new Map(source.permissions.map((permission) => [sourceIdentity(permission.guardName, permission.id), permission]));
  const sourceRoleDuplicates = duplicates(source.roles.map((role) => sourceIdentity(role.guardName, role.id))).map((key) => `source_role:${key}`);
  const sourcePermissionDuplicates = duplicates(source.permissions.map((permission) => sourceIdentity(permission.guardName, permission.id))).map((key) => `source_permission:${key}`);
  const roleMappingGroups = new Map<string, AuthorizationCatalogManifest['legacyRoleMappings'][number][]>();
  for (const mapping of manifest.legacyRoleMappings) {
    const key = sourceIdentity(mapping.guardName, mapping.legacyRoleId);
    roleMappingGroups.set(key, [...(roleMappingGroups.get(key) ?? []), mapping]);
  }
  const permissionMappingGroups = new Map<string, AuthorizationCatalogManifest['legacyPermissionMappings'][number][]>();
  for (const mapping of manifest.legacyPermissionMappings) {
    const key = sourceIdentity(mapping.guardName, mapping.legacyPermissionId);
    permissionMappingGroups.set(key, [...(permissionMappingGroups.get(key) ?? []), mapping]);
  }
  const targetRoles = new Map(manifest.roles.map((role) => [role.key, role]));
  const cells = new Map(manifest.cells.map((cell) => [cell.permissionKey, cell]));
  const guardTypes = new Map(manifest.legacyGuardPrincipalTypes.map((guard) => [guard.guardName, guard.principalType]));
  const activePrincipals = new Map(source.principals.filter((principal) => principal.active)
    .map((principal) => [principalIdentity(principal.guardName, principal.principalType, principal.principalId), principal]));

  const ambiguousMappings = [...sourceRoleDuplicates, ...sourcePermissionDuplicates,
    ...[...roleMappingGroups].filter(([, mappings]) => mappings.length !== 1).map(([key]) => `role:${key}`),
    ...[...permissionMappingGroups].filter(([, mappings]) => mappings.length !== 1).map(([key]) => `permission:${key}`),
    ...duplicates([...activePrincipals.values()].map((principal) => `${principal.principalType}:${principal.principalId}`))
      .map((key) => `principal_target:${key}`)];
  const staleMappings: string[] = [];
  for (const [key, mappings] of roleMappingGroups) {
    const row = roles.get(key);
    if (!row || mappings.some((mapping) => mapping.legacyRoleName !== row.name)) staleMappings.push(`role:${key}`);
  }
  for (const [key, mappings] of permissionMappingGroups) {
    const row = permissions.get(key);
    if (!row || mappings.some((mapping) => mapping.legacyPermissionName !== row.name)) staleMappings.push(`permission:${key}`);
  }
  const unmappedRoles = source.roles.filter((role) => !roleMappingGroups.has(sourceIdentity(role.guardName, role.id)))
    .map((role) => sourceIdentity(role.guardName, role.id));
  const unmappedPermissions = source.permissions.filter((permission) => !permissionMappingGroups.has(sourceIdentity(permission.guardName, permission.id)))
    .map((permission) => sourceIdentity(permission.guardName, permission.id));
  const crossGuardReferences: string[] = [];
  const guardTypeMismatches: string[] = [];
  const orphanReferences: string[] = [];
  const unsupportedPrincipals: string[] = [];
  const scopeRequiredConversions: string[] = [];
  const missingJobTitles: string[] = [];
  const roleDecisions: { roleKey: string; permissionKey: string; effect: 'allow' }[] = [];
  const assignments: { principalType: PrincipalType; principalId: string; roleKey: string; assignmentKind: 'primary' | 'additional'; jobTitleKey: string | null }[] = [];
  const principalExceptions: { principalType: PrincipalType; principalId: string; permissionKey: string; effect: 'allow' }[] = [];

  const existsUnderOtherGuard = <T extends { id: string; guardName: string }>(rows: readonly T[], id: string, guardName: string) =>
    rows.some((row) => row.id === id && row.guardName !== guardName);
  for (const role of source.roles) if (!guardTypes.has(role.guardName)) guardTypeMismatches.push(`source_role:${role.guardName}:${role.id}`);
  for (const permission of source.permissions) if (!guardTypes.has(permission.guardName)) guardTypeMismatches.push(`source_permission:${permission.guardName}:${permission.id}`);
  for (const principal of source.principals) {
    if (guardTypes.get(principal.guardName) !== principal.principalType) {
      guardTypeMismatches.push(`principal:${principalIdentity(principal.guardName, principal.principalType, principal.principalId)}`);
    }
  }
  for (const link of source.rolePermissions) {
    const roleKey = sourceIdentity(link.guardName, link.roleId); const permissionKey = sourceIdentity(link.guardName, link.permissionId);
    if (!guardTypes.has(link.guardName)) {
      guardTypeMismatches.push(`role_permission:${link.guardName}:${link.roleId}:${link.permissionId}`);
    }
    if (!roles.has(roleKey) || !permissions.has(permissionKey)) {
      if ((!roles.has(roleKey) && existsUnderOtherGuard(source.roles, link.roleId, link.guardName))
        || (!permissions.has(permissionKey) && existsUnderOtherGuard(source.permissions, link.permissionId, link.guardName))) {
        crossGuardReferences.push(`role_permission:${link.guardName}:${link.roleId}:${link.permissionId}`);
      } else orphanReferences.push(`role_permission:${link.guardName}:${link.roleId}:${link.permissionId}`);
      continue;
    }
    const mappedRole = roleMappingGroups.get(roleKey)?.[0]?.roleKey;
    const mappedPermission = permissionMappingGroups.get(permissionKey)?.[0]?.permissionKey;
    if (!mappedRole || !mappedPermission || targetRoles.get(mappedRole)?.principalType !== guardTypes.get(link.guardName) || !cells.has(mappedPermission)) {
      if (mappedRole && targetRoles.has(mappedRole)) guardTypeMismatches.push(`role_permission_target:${link.guardName}:${link.roleId}:${mappedRole}`);
      continue;
    }
    if (cells.get(mappedPermission)!.requiredScopeKeys.length > 0) { scopeRequiredConversions.push(`role_permission:${link.guardName}:${link.roleId}:${link.permissionId}`); continue; }
    roleDecisions.push({ roleKey: mappedRole, permissionKey: mappedPermission, effect: 'allow' });
  }

  for (const link of source.principalRoles) {
    const legacyRoleKey = sourceIdentity(link.guardName, link.roleId);
    const principalKey = principalIdentity(link.guardName, link.principalType, link.principalId);
    if (guardTypes.get(link.guardName) !== link.principalType) {
      guardTypeMismatches.push(`principal_role:${principalKey}:${link.roleId}`); continue;
    }
    if (!roles.has(legacyRoleKey)) {
      if (existsUnderOtherGuard(source.roles, link.roleId, link.guardName)) crossGuardReferences.push(`principal_role:${principalKey}:${link.roleId}`);
      else orphanReferences.push(`principal_role:${principalKey}:${link.roleId}`);
      continue;
    }
    if (!activePrincipals.has(principalKey)) { orphanReferences.push(`principal_role:${principalKey}:${link.roleId}`); continue; }
    if (!principalTypes.has(link.principalType)) { unsupportedPrincipals.push(`principal_role:${principalKey}`); continue; }
    const mappedRoleKey = roleMappingGroups.get(legacyRoleKey)?.[0]?.roleKey;
    const role = mappedRoleKey ? targetRoles.get(mappedRoleKey) : undefined;
    if (!role || role.principalType !== link.principalType) { if (role) unsupportedPrincipals.push(`principal_role:${principalKey}`); continue; }
    const jobTitle = role.kind === 'job_title_primary' ? manifest.jobTitles.find((item) => item.primaryRoleKey === role.key) : undefined;
    if (role.kind === 'job_title_primary' && !jobTitle) { missingJobTitles.push(`role:${role.key}`); continue; }
    assignments.push({ principalType: link.principalType as PrincipalType, principalId: link.principalId, roleKey: role.key,
      assignmentKind: role.kind === 'job_title_primary' ? 'primary' : 'additional', jobTitleKey: jobTitle?.key ?? null });
  }

  for (const link of source.directPermissions) {
    const legacyPermissionKey = sourceIdentity(link.guardName, link.permissionId);
    const principalKey = principalIdentity(link.guardName, link.principalType, link.principalId);
    if (guardTypes.get(link.guardName) !== link.principalType) {
      guardTypeMismatches.push(`direct_permission:${principalKey}:${link.permissionId}`); continue;
    }
    if (!permissions.has(legacyPermissionKey)) {
      if (existsUnderOtherGuard(source.permissions, link.permissionId, link.guardName)) crossGuardReferences.push(`direct_permission:${principalKey}:${link.permissionId}`);
      else orphanReferences.push(`direct_permission:${principalKey}:${link.permissionId}`);
      continue;
    }
    if (!activePrincipals.has(principalKey)) { orphanReferences.push(`direct_permission:${principalKey}:${link.permissionId}`); continue; }
    if (!principalTypes.has(link.principalType)) { unsupportedPrincipals.push(`direct_permission:${principalKey}`); continue; }
    const mappedPermission = permissionMappingGroups.get(legacyPermissionKey)?.[0]?.permissionKey;
    if (!mappedPermission || !cells.has(mappedPermission)) continue;
    if (cells.get(mappedPermission)!.requiredScopeKeys.length > 0) { scopeRequiredConversions.push(`direct_permission:${principalKey}:${link.permissionId}`); continue; }
    principalExceptions.push({ principalType: link.principalType as PrincipalType, principalId: link.principalId, permissionKey: mappedPermission, effect: 'allow' });
  }

  for (const [key, principal] of activePrincipals) {
    if (!principalTypes.has(principal.principalType)) { unsupportedPrincipals.push(`principal:${key}`); continue; }
    if (guardTypes.get(principal.guardName) !== principal.principalType) continue;
    const primary = assignments.filter((assignment) => assignment.principalType === principal.principalType
      && assignment.principalId === principal.principalId && assignment.assignmentKind === 'primary');
    const isBootstrap = manifest.bootstrapSuperAdministrator?.principalType === principal.principalType
      && manifest.bootstrapSuperAdministrator.principalId === principal.principalId;
    if (primary.length !== 1 && !isBootstrap) missingJobTitles.push(`principal:${key}`);
  }

  const byJson = <T>(values: readonly T[]): T[] => [...new Map(values.map((value) => [JSON.stringify(value), value])).entries()]
    .sort(([left], [right]) => left.localeCompare(right)).map(([, value]) => value);
  const problems = {
    manifest: manifestErrors, unmappedRoles: uniqueSorted(unmappedRoles), unmappedPermissions: uniqueSorted(unmappedPermissions),
    ambiguousMappings: uniqueSorted(ambiguousMappings), staleMappings: uniqueSorted(staleMappings),
    crossGuardReferences: uniqueSorted(crossGuardReferences), guardTypeMismatches: uniqueSorted(guardTypeMismatches),
    orphanReferences: uniqueSorted(orphanReferences),
    unsupportedPrincipals: uniqueSorted(unsupportedPrincipals), scopeRequiredConversions: uniqueSorted(scopeRequiredConversions),
    missingJobTitles: uniqueSorted(missingJobTitles),
  };
  const roleProvenance = manifest.legacyRoleMappings.filter((mapping) =>
    roles.get(sourceIdentity(mapping.guardName, mapping.legacyRoleId))?.name === mapping.legacyRoleName
    && targetRoles.get(mapping.roleKey)?.principalType === guardTypes.get(mapping.guardName));
  const permissionProvenance = manifest.legacyPermissionMappings.filter((mapping) =>
    permissions.get(sourceIdentity(mapping.guardName, mapping.legacyPermissionId))?.name === mapping.legacyPermissionName
    && guardTypes.has(mapping.guardName));
  return {
    mode: 'dry_run', sourceFingerprint: fingerprint, manifestVersion: manifest.version,
    blocked: Object.values(problems).some((problem) => problem.length > 0),
    counts: { sourceRoles: source.roles.length, sourcePermissions: source.permissions.length, sourcePrincipals: source.principals.length,
      sourceRolePermissions: source.rolePermissions.length, sourcePrincipalRoles: source.principalRoles.length,
      sourceDirectPermissions: source.directPermissions.length, proposedRoleDecisions: byJson(roleDecisions).length,
      proposedAssignments: byJson(assignments).length, proposedPrincipalExceptions: byJson(principalExceptions).length },
    problems,
    proposed: { roleProvenance: byJson(roleProvenance), permissionProvenance: byJson(permissionProvenance),
      roleDecisions: byJson(roleDecisions), assignments: byJson(assignments), principalExceptions: byJson(principalExceptions),
      bootstrap: manifest.bootstrapSuperAdministrator },
  };
}

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>(); const duplicate = new Set<string>();
  for (const value of values) (seen.has(value) ? duplicate : seen).add(value);
  return [...duplicate].sort();
}
