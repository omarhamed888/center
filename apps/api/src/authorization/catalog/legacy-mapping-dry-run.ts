import { createHash } from 'node:crypto';
import type { PrincipalType } from '../domain/authorization.types';
import { AuthorizationCatalogManifest, validateAuthorizationCatalog } from './authorization-catalog';

export interface LegacyAuthorizationSnapshot {
  readonly roles: readonly { id: string; name: string; guardName: string }[];
  readonly permissions: readonly { id: string; name: string; guardName: string }[];
  readonly rolePermissions: readonly { roleId: string; permissionId: string }[];
  readonly principalRoles: readonly { principalType: string; principalId: string; roleId: string }[];
  readonly directPermissions: readonly { principalType: string; principalId: string; permissionId: string }[];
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
    readonly orphanReferences: readonly string[];
    readonly unsupportedPrincipals: readonly string[];
    readonly scopeRequiredConversions: readonly string[];
    readonly missingJobTitles: readonly string[];
  };
  readonly proposed: {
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

/** Produces proposals and diagnostics only. It has no database or filesystem write path. */
export function dryRunLegacyAuthorizationMapping(
  manifest: AuthorizationCatalogManifest,
  source: LegacyAuthorizationSnapshot,
): LegacyMappingDryRunReport {
  const fingerprint = createHash('sha256').update(JSON.stringify(canonical(source))).digest('hex');
  const manifestErrors = validateAuthorizationCatalog(manifest);
  const roles = new Map(source.roles.map((role) => [role.id, role]));
  const permissions = new Map(source.permissions.map((permission) => [permission.id, permission]));
  const roleMappingGroups = new Map<string, string[]>();
  for (const mapping of manifest.legacyRoleMappings) roleMappingGroups.set(mapping.legacyRoleId, [...(roleMappingGroups.get(mapping.legacyRoleId) ?? []), mapping.roleKey]);
  const permissionMappingGroups = new Map<string, string[]>();
  for (const mapping of manifest.legacyPermissionMappings) permissionMappingGroups.set(mapping.legacyPermissionId,
    [...(permissionMappingGroups.get(mapping.legacyPermissionId) ?? []), mapping.permissionKey]);
  const targetRoles = new Map(manifest.roles.map((role) => [role.key, role]));
  const cells = new Map(manifest.cells.map((cell) => [cell.permissionKey, cell]));

  const ambiguousMappings = [
    ...[...roleMappingGroups].filter(([, targets]) => new Set(targets).size !== 1).map(([id]) => `role:${id}`),
    ...[...permissionMappingGroups].filter(([, targets]) => new Set(targets).size !== 1).map(([id]) => `permission:${id}`),
  ];
  const unmappedRoles = source.roles.filter((role) => role.guardName === manifest.legacyGuardName && !roleMappingGroups.has(role.id)).map((role) => role.id);
  const unmappedPermissions = source.permissions.filter((permission) => permission.guardName === manifest.legacyGuardName
    && !permissionMappingGroups.has(permission.id)).map((permission) => permission.id);
  const orphanReferences: string[] = [];
  const unsupportedPrincipals: string[] = [];
  const scopeRequiredConversions: string[] = [];
  const missingJobTitles: string[] = [];
  const roleDecisions: { roleKey: string; permissionKey: string; effect: 'allow' }[] = [];
  const assignments: { principalType: PrincipalType; principalId: string; roleKey: string; assignmentKind: 'primary' | 'additional'; jobTitleKey: string | null }[] = [];
  const principalExceptions: { principalType: PrincipalType; principalId: string; permissionKey: string; effect: 'allow' }[] = [];

  for (const link of source.rolePermissions) {
    if (!roles.has(link.roleId) || !permissions.has(link.permissionId)) { orphanReferences.push(`role_permission:${link.roleId}:${link.permissionId}`); continue; }
    const roleKey = roleMappingGroups.get(link.roleId)?.[0];
    const permissionKey = permissionMappingGroups.get(link.permissionId)?.[0];
    if (!roleKey || !permissionKey || !targetRoles.has(roleKey) || !cells.has(permissionKey)) continue;
    if (cells.get(permissionKey)!.requiredScopeKeys.length > 0) { scopeRequiredConversions.push(`role_permission:${link.roleId}:${link.permissionId}`); continue; }
    roleDecisions.push({ roleKey, permissionKey, effect: 'allow' });
  }

  for (const link of source.principalRoles) {
    if (!roles.has(link.roleId)) { orphanReferences.push(`principal_role:${link.principalType}:${link.principalId}:${link.roleId}`); continue; }
    if (!principalTypes.has(link.principalType)) { unsupportedPrincipals.push(`principal_role:${link.principalType}:${link.principalId}`); continue; }
    const roleKey = roleMappingGroups.get(link.roleId)?.[0];
    const role = roleKey ? targetRoles.get(roleKey) : undefined;
    if (!role || role.principalType !== link.principalType) { if (role) unsupportedPrincipals.push(`principal_role:${link.principalType}:${link.principalId}`); continue; }
    const jobTitle = role.kind === 'job_title_primary' ? manifest.jobTitles.find((item) => item.primaryRoleKey === role.key) : undefined;
    if (role.kind === 'job_title_primary' && !jobTitle) { missingJobTitles.push(`role:${role.key}`); continue; }
    assignments.push({ principalType: link.principalType as PrincipalType, principalId: link.principalId, roleKey: role.key,
      assignmentKind: role.kind === 'job_title_primary' ? 'primary' : 'additional', jobTitleKey: jobTitle?.key ?? null });
  }

  for (const link of source.directPermissions) {
    if (!permissions.has(link.permissionId)) { orphanReferences.push(`direct_permission:${link.principalType}:${link.principalId}:${link.permissionId}`); continue; }
    if (!principalTypes.has(link.principalType)) { unsupportedPrincipals.push(`direct_permission:${link.principalType}:${link.principalId}`); continue; }
    const permissionKey = permissionMappingGroups.get(link.permissionId)?.[0];
    if (!permissionKey || !cells.has(permissionKey)) continue;
    if (cells.get(permissionKey)!.requiredScopeKeys.length > 0) { scopeRequiredConversions.push(`direct_permission:${link.principalType}:${link.principalId}:${link.permissionId}`); continue; }
    principalExceptions.push({ principalType: link.principalType as PrincipalType, principalId: link.principalId, permissionKey, effect: 'allow' });
  }

  const byJson = <T>(values: readonly T[]): T[] => [...new Map(values.map((value) => [JSON.stringify(value), value])).entries()]
    .sort(([left], [right]) => left.localeCompare(right)).map(([, value]) => value);
  const problems = {
    manifest: manifestErrors, unmappedRoles: uniqueSorted(unmappedRoles), unmappedPermissions: uniqueSorted(unmappedPermissions),
    ambiguousMappings: uniqueSorted(ambiguousMappings), orphanReferences: uniqueSorted(orphanReferences),
    unsupportedPrincipals: uniqueSorted(unsupportedPrincipals), scopeRequiredConversions: uniqueSorted(scopeRequiredConversions),
    missingJobTitles: uniqueSorted(missingJobTitles),
  };
  return {
    mode: 'dry_run', sourceFingerprint: fingerprint, manifestVersion: manifest.version,
    blocked: Object.values(problems).some((problem) => problem.length > 0),
    counts: { sourceRoles: source.roles.length, sourcePermissions: source.permissions.length, sourceRolePermissions: source.rolePermissions.length,
      sourcePrincipalRoles: source.principalRoles.length, sourceDirectPermissions: source.directPermissions.length,
      proposedRoleDecisions: byJson(roleDecisions).length, proposedAssignments: byJson(assignments).length,
      proposedPrincipalExceptions: byJson(principalExceptions).length },
    problems,
    proposed: { roleDecisions: byJson(roleDecisions), assignments: byJson(assignments), principalExceptions: byJson(principalExceptions),
      bootstrap: manifest.bootstrapSuperAdministrator },
  };
}
