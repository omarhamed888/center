import type { AuthorizationCatalogManifest } from '../../authorization/catalog/authorization-catalog';
import type { LegacyAuthorizationSnapshot } from '../../authorization/catalog/legacy-mapping-dry-run';
import type { PrincipalType } from '../../authorization/domain/authorization.types';
import { resolveSpatieMorphPrincipal } from './spatie-morph-principal-catalog';

/** Soft-deletable principal row from admins / teachers / students. */
export interface SpatiePrincipalTableRow {
  readonly id: string;
  readonly active: boolean;
  readonly deletedAt: string | null;
  readonly principalType: PrincipalType;
}

/** Raw `model_has_roles` pivot row. */
export interface SpatieModelHasRoleRow {
  readonly roleId: string;
  readonly modelId: string;
  readonly modelType: string;
}

/** Raw `model_has_permissions` pivot row (direct grants → Nest exceptions). */
export interface SpatieModelHasPermissionRow {
  readonly permissionId: string;
  readonly modelId: string;
  readonly modelType: string;
}

export interface SpatiePrincipalSourceBundle {
  readonly admins: readonly Omit<SpatiePrincipalTableRow, 'principalType'>[];
  readonly teachers: readonly Omit<SpatiePrincipalTableRow, 'principalType'>[];
  readonly students: readonly Omit<SpatiePrincipalTableRow, 'principalType'>[];
  readonly modelHasRoles: readonly SpatieModelHasRoleRow[];
  readonly modelHasPermissions?: readonly SpatieModelHasPermissionRow[];
  readonly roles: readonly { id: string; name: string; guardName: string }[];
}

export interface PrincipalAssignmentDryRunPlan {
  readonly mode: 'dry_run';
  readonly catalogMutated: false;
  readonly principals: LegacyAuthorizationSnapshot['principals'];
  readonly principalRoles: LegacyAuthorizationSnapshot['principalRoles'];
  readonly directPermissions: LegacyAuthorizationSnapshot['directPermissions'];
  readonly proposedAssignments: readonly {
    readonly principalType: PrincipalType;
    readonly principalId: string;
    readonly roleKey: string;
    readonly assignmentKind: 'primary' | 'additional';
    readonly jobTitleKey: string | null;
    readonly legacyRoleId: string;
    readonly legacyGuardName: string;
  }[];
  readonly problems: {
    readonly unknownMorphTypes: readonly string[];
    readonly orphanModelHasRoles: readonly string[];
    readonly orphanModelHasPermissions: readonly string[];
    readonly softDeletedPrincipalsWithRoles: readonly string[];
    readonly guardRoleMismatches: readonly string[];
    readonly unmappedRoles: readonly string[];
    readonly missingJobTitles: readonly string[];
    readonly multiplePrimaries: readonly string[];
  };
  readonly blocked: boolean;
  readonly blockingReasons: readonly string[];
  readonly counts: {
    readonly sourceAdmins: number;
    readonly sourceTeachers: number;
    readonly sourceStudents: number;
    readonly sourceModelHasRoles: number;
    readonly sourceModelHasPermissions: number;
    readonly activePrincipals: number;
    readonly proposedAssignments: number;
  };
}

function uniqueSorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort();
}

function byJson<T>(values: readonly T[]): T[] {
  return [...new Map(values.map((value) => [JSON.stringify(value), value])).entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([, value]) => value);
}

/**
 * Dry-run planner: maps Spatie `model_has_roles` (+ admins/teachers/students)
 * into Nest principal / job-title / assignment proposals.
 * Pure function — never opens a database and never writes.
 */
export function planPrincipalAssignmentsDryRun(
  manifest: AuthorizationCatalogManifest,
  source: SpatiePrincipalSourceBundle,
): PrincipalAssignmentDryRunPlan {
  const roleById = new Map(source.roles.map((role) => [`${role.guardName}:${role.id}`, role]));
  const roleByIdAnyGuard = new Map<string, typeof source.roles[number][]>();
  for (const role of source.roles) {
    roleByIdAnyGuard.set(role.id, [...(roleByIdAnyGuard.get(role.id) ?? []), role]);
  }

  const roleMappingByLegacy = new Map(
    manifest.legacyRoleMappings.map((mapping) => [
      `${mapping.guardName}:${mapping.legacyRoleId}`,
      mapping,
    ]),
  );
  const targetRoles = new Map(manifest.roles.map((role) => [role.key, role]));
  const jobTitlesByPrimary = new Map(
    manifest.jobTitles.map((jobTitle) => [jobTitle.primaryRoleKey, jobTitle]),
  );

  const principalIndex = new Map<string, SpatiePrincipalTableRow>();
  const indexRows = (
    rows: readonly Omit<SpatiePrincipalTableRow, 'principalType'>[],
    principalType: PrincipalType,
  ) => {
    for (const row of rows) {
      principalIndex.set(`${principalType}:${row.id}`, {
        ...row,
        principalType,
      });
    }
  };
  indexRows(source.admins, 'admin');
  indexRows(source.teachers, 'teacher');
  indexRows(source.students, 'student');

  const unknownMorphTypes: string[] = [];
  const orphanModelHasRoles: string[] = [];
  const orphanModelHasPermissions: string[] = [];
  const softDeletedPrincipalsWithRoles: string[] = [];
  const guardRoleMismatches: string[] = [];
  const unmappedRoles: string[] = [];
  const missingJobTitles: string[] = [];
  const multiplePrimaries: string[] = [];

  const principals: LegacyAuthorizationSnapshot['principals'][number][] = [];
  const principalRoles: LegacyAuthorizationSnapshot['principalRoles'][number][] = [];
  const directPermissions: LegacyAuthorizationSnapshot['directPermissions'][number][] = [];
  const proposedAssignments: PrincipalAssignmentDryRunPlan['proposedAssignments'][number][] = [];

  for (const row of [...principalIndex.values()].sort((left, right) => {
    const leftKey = `${left.principalType}:${left.id}`;
    const rightKey = `${right.principalType}:${right.id}`;
    return leftKey.localeCompare(rightKey);
  })) {
    principals.push({
      guardName: row.principalType,
      principalType: row.principalType,
      principalId: row.id,
      active: row.active && row.deletedAt === null,
    });
  }

  for (const link of source.modelHasRoles) {
    const morph = resolveSpatieMorphPrincipal(link.modelType);
    if (!morph) {
      unknownMorphTypes.push(`model_has_roles:${link.modelType}:${link.modelId}:${link.roleId}`);
      continue;
    }
    const principalKey = `${morph.principalType}:${link.modelId}`;
    const principal = principalIndex.get(principalKey);
    if (!principal) {
      orphanModelHasRoles.push(`model_has_roles:${morph.principalType}:${link.modelId}:${link.roleId}`);
      continue;
    }
    if (principal.deletedAt !== null) {
      softDeletedPrincipalsWithRoles.push(`model_has_roles:${principalKey}:${link.roleId}`);
      continue;
    }

    const legacyKey = `${morph.guardName}:${link.roleId}`;
    const role = roleById.get(legacyKey);
    if (!role) {
      const otherGuards = roleByIdAnyGuard.get(link.roleId) ?? [];
      if (otherGuards.length > 0) {
        guardRoleMismatches.push(`model_has_roles:${principalKey}:${link.roleId}:expected_guard:${morph.guardName}`);
      } else {
        orphanModelHasRoles.push(`model_has_roles:missing_role:${principalKey}:${link.roleId}`);
      }
      continue;
    }

    principalRoles.push({
      guardName: morph.guardName,
      principalType: morph.principalType,
      principalId: link.modelId,
      roleId: link.roleId,
    });

    const mapping = roleMappingByLegacy.get(legacyKey);
    if (!mapping) {
      unmappedRoles.push(legacyKey);
      continue;
    }
    const targetRole = targetRoles.get(mapping.roleKey);
    if (!targetRole || targetRole.principalType !== morph.principalType) {
      guardRoleMismatches.push(`assignment_target:${principalKey}:${mapping.roleKey}`);
      continue;
    }
    const jobTitle = targetRole.kind === 'job_title_primary'
      ? jobTitlesByPrimary.get(targetRole.key)
      : undefined;
    if (targetRole.kind === 'job_title_primary' && !jobTitle) {
      missingJobTitles.push(`role:${targetRole.key}`);
      continue;
    }
    proposedAssignments.push({
      principalType: morph.principalType,
      principalId: link.modelId,
      roleKey: targetRole.key,
      assignmentKind: targetRole.kind === 'job_title_primary' ? 'primary' : 'additional',
      jobTitleKey: jobTitle?.key ?? null,
      legacyRoleId: link.roleId,
      legacyGuardName: morph.guardName,
    });
  }

  for (const link of source.modelHasPermissions ?? []) {
    const morph = resolveSpatieMorphPrincipal(link.modelType);
    if (!morph) {
      unknownMorphTypes.push(`model_has_permissions:${link.modelType}:${link.modelId}:${link.permissionId}`);
      continue;
    }
    const principalKey = `${morph.principalType}:${link.modelId}`;
    const principal = principalIndex.get(principalKey);
    if (!principal || principal.deletedAt !== null) {
      orphanModelHasPermissions.push(
        `model_has_permissions:${morph.principalType}:${link.modelId}:${link.permissionId}`,
      );
      continue;
    }
    directPermissions.push({
      guardName: morph.guardName,
      principalType: morph.principalType,
      principalId: link.modelId,
      permissionId: link.permissionId,
    });
  }

  const activePrincipals = principals.filter((principal) => principal.active);
  for (const principal of activePrincipals) {
    const primaries = proposedAssignments.filter(
      (assignment) => assignment.principalType === principal.principalType
        && assignment.principalId === principal.principalId
        && assignment.assignmentKind === 'primary',
    );
    const isBootstrap = manifest.bootstrapSuperAdministrator?.principalType === principal.principalType
      && manifest.bootstrapSuperAdministrator.principalId === principal.principalId;
    if (primaries.length > 1) {
      multiplePrimaries.push(`${principal.principalType}:${principal.principalId}`);
    } else if (primaries.length === 0 && !isBootstrap) {
      // Active principal without a primary job-title assignment (may still have additional roles).
      const hasAnyRole = principalRoles.some(
        (link) => link.principalType === principal.principalType && link.principalId === principal.principalId,
      );
      if (hasAnyRole) missingJobTitles.push(`principal:${principal.guardName}:${principal.principalType}:${principal.principalId}`);
    }
  }

  const problems = {
    unknownMorphTypes: uniqueSorted(unknownMorphTypes),
    orphanModelHasRoles: uniqueSorted(orphanModelHasRoles),
    orphanModelHasPermissions: uniqueSorted(orphanModelHasPermissions),
    softDeletedPrincipalsWithRoles: uniqueSorted(softDeletedPrincipalsWithRoles),
    guardRoleMismatches: uniqueSorted(guardRoleMismatches),
    unmappedRoles: uniqueSorted(unmappedRoles),
    missingJobTitles: uniqueSorted(missingJobTitles),
    multiplePrimaries: uniqueSorted(multiplePrimaries),
  };
  const blockingReasons: string[] = [];
  for (const [label, values] of Object.entries(problems)) {
    if (values.length > 0) blockingReasons.push(`${label}:${values.length}`);
  }

  return {
    mode: 'dry_run',
    catalogMutated: false,
    principals: byJson(principals),
    principalRoles: byJson(principalRoles),
    directPermissions: byJson(directPermissions),
    proposedAssignments: byJson(proposedAssignments),
    problems,
    blocked: blockingReasons.length > 0,
    blockingReasons,
    counts: {
      sourceAdmins: source.admins.length,
      sourceTeachers: source.teachers.length,
      sourceStudents: source.students.length,
      sourceModelHasRoles: source.modelHasRoles.length,
      sourceModelHasPermissions: (source.modelHasPermissions ?? []).length,
      activePrincipals: activePrincipals.length,
      proposedAssignments: byJson(proposedAssignments).length,
    },
  };
}

/**
 * Merge principal planner output into a LegacyAuthorizationSnapshot shell
 * (roles/permissions/rolePermissions supplied by the caller).
 */
export function mergePrincipalPlanIntoSnapshot(
  base: Pick<LegacyAuthorizationSnapshot, 'roles' | 'permissions' | 'rolePermissions'>,
  plan: PrincipalAssignmentDryRunPlan,
): LegacyAuthorizationSnapshot {
  return {
    roles: base.roles,
    permissions: base.permissions,
    rolePermissions: base.rolePermissions,
    principals: plan.principals,
    principalRoles: plan.principalRoles,
    directPermissions: plan.directPermissions,
  };
}
