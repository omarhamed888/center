import { AuthorizationCatalogManifest, validateAuthorizationCatalog } from './authorization-catalog';
import { dryRunLegacyAuthorizationMapping, LegacyAuthorizationSnapshot } from './legacy-mapping-dry-run';

function manifest(): AuthorizationCatalogManifest {
  return {
    version: 'test.v1', legacyGuardName: 'web',
    resources: [{ key: 'root', parentKey: null, displayName: 'Root' }, { key: 'courses', parentKey: 'root', displayName: 'Courses' }],
    actions: [{ key: 'read', displayName: 'Read' }, { key: 'update', displayName: 'Update' }],
    scopes: [{ key: 'campus', providerKey: 'campus.ids', valueKind: 'uint64' }],
    cells: [
      { resourceKey: 'root', actionKey: 'read', permissionKey: 'root:read', requiredScopeKeys: [] },
      { resourceKey: 'courses', actionKey: 'read', permissionKey: 'courses:read', requiredScopeKeys: [] },
      { resourceKey: 'courses', actionKey: 'update', permissionKey: 'courses:update', requiredScopeKeys: ['campus'] },
    ],
    roles: [
      { key: 'admin.super', principalType: 'admin', kind: 'job_title_primary', protected: true, superAdministrator: true,
        decisions: [{ resourceKey: 'root', actionKey: 'read', effect: 'allow' }] },
      { key: 'teacher.reader', principalType: 'teacher', kind: 'additional', protected: false, superAdministrator: false,
        decisions: [{ resourceKey: 'courses', actionKey: 'read', effect: 'allow' }] },
    ],
    jobTitles: [{ key: 'admin.super', principalType: 'admin', primaryRoleKey: 'admin.super', protected: true }],
    legacyRoleMappings: [{ legacyRoleId: '1', roleKey: 'admin.super' }, { legacyRoleId: '2', roleKey: 'teacher.reader' }],
    legacyPermissionMappings: [{ legacyPermissionId: '11', permissionKey: 'courses:read' }, { legacyPermissionId: '12', permissionKey: 'courses:update' }],
    explicitSuperLegacyRoleIds: ['1'], bootstrapSuperAdministrator: { principalType: 'admin', principalId: '7', jobTitleKey: 'admin.super' },
  };
}

function source(): LegacyAuthorizationSnapshot {
  return {
    roles: [{ id: '1', name: 'Super', guardName: 'web' }, { id: '2', name: 'Reader', guardName: 'web' }],
    permissions: [{ id: '11', name: 'read', guardName: 'web' }, { id: '12', name: 'update', guardName: 'web' }],
    rolePermissions: [{ roleId: '2', permissionId: '11' }],
    principalRoles: [{ principalType: 'teacher', principalId: '8', roleId: '2' }],
    directPermissions: [{ principalType: 'teacher', principalId: '8', permissionId: '11' }],
  };
}

describe('authorization catalog and legacy dry run', () => {
  it('validates a complete explicit synthetic manifest', () => expect(validateAuthorizationCatalog(manifest())).toEqual([]));

  it('rejects noncanonical permissions, cycles, and implicit super mappings', () => {
    const candidate = manifest();
    const invalid: AuthorizationCatalogManifest = {
      ...candidate,
      resources: [{ key: 'root', parentKey: 'courses', displayName: 'Root' }, { key: 'courses', parentKey: 'root', displayName: 'Courses' }],
      cells: [{ ...candidate.cells[0], permissionKey: 'wrong:key' }],
      explicitSuperLegacyRoleIds: [],
    };
    expect(validateAuthorizationCatalog(invalid)).toEqual(expect.arrayContaining([
      'resource.exactly_one_root_required', 'resource.cycle:root', 'cell.noncanonical_permission:wrong:key', 'legacy_role.implicit_super_forbidden:1',
    ]));
  });

  it('proposes only explicit unscoped mappings and converts direct permissions to exact user allows', () => {
    const report = dryRunLegacyAuthorizationMapping(manifest(), source());
    expect(report.blocked).toBe(false);
    expect(report.proposed.roleDecisions).toEqual([{ roleKey: 'teacher.reader', permissionKey: 'courses:read', effect: 'allow' }]);
    expect(report.proposed.assignments).toEqual([{ principalType: 'teacher', principalId: '8', roleKey: 'teacher.reader', assignmentKind: 'additional', jobTitleKey: null }]);
    expect(report.proposed.principalExceptions).toEqual([{ principalType: 'teacher', principalId: '8', permissionKey: 'courses:read', effect: 'allow' }]);
    expect(report.sourceFingerprint).toMatch(/^[0-9a-f]{64}$/);
  });

  it('blocks scope-required conversion, orphans, unsupported principals, and unmapped source rows', () => {
    const candidateSource: LegacyAuthorizationSnapshot = {
      ...source(),
      roles: [...source().roles, { id: '9', name: 'Unmapped', guardName: 'web' }],
      permissions: [...source().permissions, { id: '19', name: 'Unmapped', guardName: 'web' }],
      rolePermissions: [...source().rolePermissions, { roleId: '2', permissionId: '12' }, { roleId: '404', permissionId: '11' }],
      directPermissions: [...source().directPermissions, { principalType: 'teacher', principalId: '8', permissionId: '12' },
        { principalType: 'vendor', principalId: '4', permissionId: '11' }],
    };
    const report = dryRunLegacyAuthorizationMapping(manifest(), candidateSource);
    expect(report.blocked).toBe(true);
    expect(report.problems.unmappedRoles).toEqual(['9']);
    expect(report.problems.unmappedPermissions).toEqual(['19']);
    expect(report.problems.scopeRequiredConversions).toHaveLength(2);
    expect(report.problems.orphanReferences).toContain('role_permission:404:11');
    expect(report.problems.unsupportedPrincipals).toContain('direct_permission:vendor:4');
  });

  it('is deterministic across source row permutations', () => {
    const first = dryRunLegacyAuthorizationMapping(manifest(), source());
    const reversed = source();
    const second = dryRunLegacyAuthorizationMapping(manifest(), {
      roles: [...reversed.roles].reverse(), permissions: [...reversed.permissions].reverse(),
      rolePermissions: [...reversed.rolePermissions].reverse(), principalRoles: [...reversed.principalRoles].reverse(),
      directPermissions: [...reversed.directPermissions].reverse(),
    });
    expect(second).toEqual(first);
  });
});
