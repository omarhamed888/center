import { AuthorizationCatalogManifest, validateAuthorizationCatalog } from './authorization-catalog';
import { dryRunLegacyAuthorizationMapping, LegacyAuthorizationSnapshot } from './legacy-mapping-dry-run';

function manifest(): AuthorizationCatalogManifest {
  return {
    version: 'test.v1',
    resources: [{ key: 'root', parentKey: null, displayName: 'Root' }, { key: 'courses', parentKey: 'root', displayName: 'Courses' }],
    actions: [{ key: 'read', displayName: 'Read' }, { key: 'update', displayName: 'Update' }],
    scopes: [{ key: 'campus', providerKey: 'campus.ids', valueKind: 'uint64' }],
    cells: [
      { resourceKey: 'root', actionKey: 'read', permissionKey: 'root:read', requiredScopeKeys: [] },
      { resourceKey: 'root', actionKey: 'update', permissionKey: 'root:update', requiredScopeKeys: [] },
      { resourceKey: 'courses', actionKey: 'read', permissionKey: 'courses:read', requiredScopeKeys: [] },
      { resourceKey: 'courses', actionKey: 'update', permissionKey: 'courses:update', requiredScopeKeys: ['campus'] },
    ],
    roles: [
      { key: 'admin.super', displayName: 'Super Administrator', principalType: 'admin', kind: 'job_title_primary', protected: true, superAdministrator: true,
        decisions: [{ resourceKey: 'root', actionKey: 'read', effect: 'allow' }, { resourceKey: 'root', actionKey: 'update', effect: 'allow' }] },
      { key: 'teacher.base', displayName: 'Teacher', principalType: 'teacher', kind: 'job_title_primary', protected: false, superAdministrator: false, decisions: [] },
      { key: 'teacher.reader', displayName: 'Teacher Reader', principalType: 'teacher', kind: 'additional', protected: false, superAdministrator: false,
        decisions: [{ resourceKey: 'courses', actionKey: 'read', effect: 'allow' }] },
    ],
    jobTitles: [
      { key: 'admin.super', displayName: 'Super Administrator', principalType: 'admin', primaryRoleKey: 'admin.super', protected: true },
      { key: 'teacher.base', displayName: 'Teacher', principalType: 'teacher', primaryRoleKey: 'teacher.base', protected: false },
    ],
    legacyRoleMappings: [
      { guardName: 'admin', legacyRoleId: '1', legacyRoleName: 'Super', roleKey: 'admin.super' },
      { guardName: 'teacher', legacyRoleId: '1', legacyRoleName: 'Teacher', roleKey: 'teacher.base' },
      { guardName: 'teacher', legacyRoleId: '2', legacyRoleName: 'Reader', roleKey: 'teacher.reader' },
      { guardName: 'web', legacyRoleId: '9', legacyRoleName: 'Reader Web', roleKey: 'teacher.reader' },
    ],
    legacyPermissionMappings: [
      { guardName: 'teacher', legacyPermissionId: '11', legacyPermissionName: 'read', permissionKey: 'courses:read' },
      { guardName: 'teacher', legacyPermissionId: '12', legacyPermissionName: 'update', permissionKey: 'courses:update' },
      { guardName: 'web', legacyPermissionId: '11', legacyPermissionName: 'read web', permissionKey: 'courses:read' },
    ],
    explicitSuperLegacyRoles: [{ guardName: 'admin', legacyRoleId: '1' }],
    bootstrapSuperAdministrator: { principalType: 'admin', principalId: '7', jobTitleKey: 'admin.super' },
  };
}

function source(): LegacyAuthorizationSnapshot {
  return {
    roles: [
      { id: '1', name: 'Super', guardName: 'admin' }, { id: '1', name: 'Teacher', guardName: 'teacher' },
      { id: '2', name: 'Reader', guardName: 'teacher' }, { id: '9', name: 'Reader Web', guardName: 'web' },
    ],
    permissions: [
      { id: '11', name: 'read', guardName: 'teacher' }, { id: '12', name: 'update', guardName: 'teacher' },
      { id: '11', name: 'read web', guardName: 'web' },
    ],
    rolePermissions: [{ guardName: 'teacher', roleId: '2', permissionId: '11' }],
    principals: [
      { guardName: 'admin', principalType: 'admin', principalId: '7', active: true },
      { guardName: 'teacher', principalType: 'teacher', principalId: '8', active: true },
    ],
    principalRoles: [
      { guardName: 'teacher', principalType: 'teacher', principalId: '8', roleId: '1' },
      { guardName: 'teacher', principalType: 'teacher', principalId: '8', roleId: '2' },
    ],
    directPermissions: [{ guardName: 'teacher', principalType: 'teacher', principalId: '8', permissionId: '11' }],
  };
}

describe('authorization catalog and legacy dry run', () => {
  it('validates field lengths, root applicability, root super allows, and unique decisions', () => {
    expect(validateAuthorizationCatalog(manifest())).toEqual([]);
    const candidate = manifest();
    const invalid: AuthorizationCatalogManifest = {
      ...candidate,
      cells: candidate.cells.filter((cell) => cell.permissionKey !== 'root:update'),
      roles: candidate.roles.map((role, index) => index === 1 ? { ...role, decisions: [
        { resourceKey: 'courses', actionKey: 'read', effect: 'allow' }, { resourceKey: 'courses', actionKey: 'read', effect: 'deny' },
      ] } : role),
      explicitSuperLegacyRoles: [],
    };
    expect(validateAuthorizationCatalog(invalid)).toEqual(expect.arrayContaining([
      'cell.missing_root_applicability:update',
      'role.duplicate_decision:teacher.base:courses:read', 'role.conflicting_decision:teacher.base:courses:read',
      'legacy_role.implicit_super_forbidden:admin:1',
    ]));
    expect(validateAuthorizationCatalog({ ...candidate,
      resources: [{ key: 'root', parentKey: 'courses', displayName: 'Root' }, { key: 'courses', parentKey: 'root', displayName: 'Courses' }] }))
      .toEqual(expect.arrayContaining(['resource.exactly_one_root_required', 'resource.cycle:root']));
  });

  it('supports guard-qualified identities and many legacy rows converging to one stable target', () => {
    const report = dryRunLegacyAuthorizationMapping(manifest(), source());
    expect(report.blocked).toBe(false);
    expect(report.proposed.roleProvenance).toHaveLength(4);
    expect(report.proposed.roleProvenance.filter((row) => row.roleKey === 'teacher.reader')).toHaveLength(2);
    expect(report.proposed.roleDecisions).toEqual([{ roleKey: 'teacher.reader', permissionKey: 'courses:read', effect: 'allow' }]);
    expect(report.proposed.assignments).toEqual([
      { principalType: 'teacher', principalId: '8', roleKey: 'teacher.base', assignmentKind: 'primary', jobTitleKey: 'teacher.base' },
      { principalType: 'teacher', principalId: '8', roleKey: 'teacher.reader', assignmentKind: 'additional', jobTitleKey: null },
    ]);
    expect(report.proposed.principalExceptions).toEqual([{ principalType: 'teacher', principalId: '8', permissionKey: 'courses:read', effect: 'allow' }]);
  });

  it('blocks stale and cross-guard mappings plus active principals missing a primary job title', () => {
    const candidateManifest = manifest();
    const staleManifest: AuthorizationCatalogManifest = { ...candidateManifest,
      legacyRoleMappings: candidateManifest.legacyRoleMappings.map((mapping) => mapping.guardName === 'teacher' && mapping.legacyRoleId === '2'
        ? { ...mapping, legacyRoleName: 'Renamed stale role' } : mapping) };
    const candidateSource: LegacyAuthorizationSnapshot = {
      ...source(),
      principals: [...source().principals, { guardName: 'teacher', principalType: 'teacher', principalId: '9', active: true }],
      rolePermissions: [...source().rolePermissions, { guardName: 'student', roleId: '2', permissionId: '11' }],
    };
    const report = dryRunLegacyAuthorizationMapping(staleManifest, candidateSource);
    expect(report.blocked).toBe(true);
    expect(report.problems.staleMappings).toContain('role:teacher:2');
    expect(report.problems.crossGuardReferences).toContain('role_permission:student:2:11');
    expect(report.problems.missingJobTitles).toContain('principal:teacher:teacher:9');
  });

  it('blocks scoped conversion, orphans, and unmapped guard-specific rows', () => {
    const candidateSource: LegacyAuthorizationSnapshot = {
      ...source(),
      roles: [...source().roles, { id: '99', name: 'Unmapped', guardName: 'student' }],
      permissions: [...source().permissions, { id: '99', name: 'Unmapped', guardName: 'student' }],
      rolePermissions: [...source().rolePermissions, { guardName: 'teacher', roleId: '2', permissionId: '12' },
        { guardName: 'teacher', roleId: '404', permissionId: '11' }],
      directPermissions: [...source().directPermissions, { guardName: 'teacher', principalType: 'teacher', principalId: '8', permissionId: '12' }],
    };
    const report = dryRunLegacyAuthorizationMapping(manifest(), candidateSource);
    expect(report.problems.unmappedRoles).toEqual(['student:99']);
    expect(report.problems.unmappedPermissions).toEqual(['student:99']);
    expect(report.problems.scopeRequiredConversions).toHaveLength(2);
    expect(report.problems.orphanReferences).toContain('role_permission:teacher:404:11');
  });

  it('is deterministic across every source row permutation', () => {
    const first = dryRunLegacyAuthorizationMapping(manifest(), source());
    const reversed = source();
    const second = dryRunLegacyAuthorizationMapping(manifest(), {
      roles: [...reversed.roles].reverse(), permissions: [...reversed.permissions].reverse(), principals: [...reversed.principals].reverse(),
      rolePermissions: [...reversed.rolePermissions].reverse(), principalRoles: [...reversed.principalRoles].reverse(),
      directPermissions: [...reversed.directPermissions].reverse(),
    });
    expect(second).toEqual(first);
  });
});
