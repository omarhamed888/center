import { AuthorizationCatalogManifest } from '../../authorization/catalog/authorization-catalog';
import { LegacyAuthorizationSnapshot } from '../../authorization/catalog/legacy-mapping-dry-run';
import { AUTHORIZATION_MIGRATION_DATABASE } from '../../authorization/migration/authorization-migration.data-source';
import { assertAuthorizationBackfillExecuteGates } from './assert-authz-backfill-execute-gates';
import {
  buildLegacyPermissionMappingsFromSpatieNames,
  planAuthorizationBackfillDryRun,
} from './spatie-authz-backfill-planner';
import { resolveSpatiePermissionCell } from './spatie-permission-name-catalog';

function manifest(overrides: Partial<AuthorizationCatalogManifest> = {}): AuthorizationCatalogManifest {
  const base: AuthorizationCatalogManifest = {
    version: 'phase9.dryrun.v1',
    resources: [
      { key: 'root', parentKey: null, displayName: 'Root' },
      { key: 'settings.departments', parentKey: 'root', displayName: 'Departments' },
      { key: 'reports.track-financials', parentKey: 'root', displayName: 'Track financials' },
      { key: 'courses', parentKey: 'root', displayName: 'Courses' },
    ],
    actions: [
      { key: 'view', displayName: 'View' },
      { key: 'create', displayName: 'Create' },
      { key: 'update', displayName: 'Update' },
      { key: 'delete', displayName: 'Delete' },
    ],
    scopes: [{ key: 'campus', providerKey: 'campus.ids', valueKind: 'uint64' }],
    cells: [
      { resourceKey: 'root', actionKey: 'view', permissionKey: 'root:view', requiredScopeKeys: [] },
      { resourceKey: 'root', actionKey: 'create', permissionKey: 'root:create', requiredScopeKeys: [] },
      { resourceKey: 'root', actionKey: 'update', permissionKey: 'root:update', requiredScopeKeys: [] },
      { resourceKey: 'root', actionKey: 'delete', permissionKey: 'root:delete', requiredScopeKeys: [] },
      { resourceKey: 'settings.departments', actionKey: 'view', permissionKey: 'settings.departments:view', requiredScopeKeys: [] },
      { resourceKey: 'settings.departments', actionKey: 'create', permissionKey: 'settings.departments:create', requiredScopeKeys: [] },
      { resourceKey: 'reports.track-financials', actionKey: 'view', permissionKey: 'reports.track-financials:view', requiredScopeKeys: [] },
      { resourceKey: 'courses', actionKey: 'update', permissionKey: 'courses:update', requiredScopeKeys: ['campus'] },
    ],
    roles: [
      {
        key: 'admin.super', displayName: 'Super Administrator', principalType: 'admin', kind: 'job_title_primary',
        protected: true, superAdministrator: true,
        decisions: [
          { resourceKey: 'root', actionKey: 'view', effect: 'allow' },
          { resourceKey: 'root', actionKey: 'create', effect: 'allow' },
          { resourceKey: 'root', actionKey: 'update', effect: 'allow' },
          { resourceKey: 'root', actionKey: 'delete', effect: 'allow' },
        ],
      },
      {
        key: 'admin.employee', displayName: 'Employee', principalType: 'admin', kind: 'job_title_primary',
        protected: false, superAdministrator: false, decisions: [],
      },
    ],
    jobTitles: [
      { key: 'admin.super', displayName: 'Super Administrator', principalType: 'admin', primaryRoleKey: 'admin.super', protected: true },
      { key: 'admin.employee', displayName: 'Employee', principalType: 'admin', primaryRoleKey: 'admin.employee', protected: false },
    ],
    legacyGuardPrincipalTypes: [
      { guardName: 'admin', principalType: 'admin' },
    ],
    legacyRoleMappings: [
      { guardName: 'admin', legacyRoleId: '1', legacyRoleName: 'Super Admin', roleKey: 'admin.super' },
      { guardName: 'admin', legacyRoleId: '2', legacyRoleName: 'Employee', roleKey: 'admin.employee' },
    ],
    legacyPermissionMappings: [
      { guardName: 'admin', legacyPermissionId: '10', legacyPermissionName: 'View Departments', permissionKey: 'settings.departments:view' },
      { guardName: 'admin', legacyPermissionId: '11', legacyPermissionName: 'Create Departments', permissionKey: 'settings.departments:create' },
      { guardName: 'admin', legacyPermissionId: '20', legacyPermissionName: 'View Track Financials Report', permissionKey: 'reports.track-financials:view' },
    ],
    explicitSuperLegacyRoles: [{ guardName: 'admin', legacyRoleId: '1' }],
    bootstrapSuperAdministrator: { principalType: 'admin', principalId: '1', jobTitleKey: 'admin.super' },
  };
  return { ...base, ...overrides };
}

function source(overrides: Partial<LegacyAuthorizationSnapshot> = {}): LegacyAuthorizationSnapshot {
  const base: LegacyAuthorizationSnapshot = {
    roles: [
      { id: '1', name: 'Super Admin', guardName: 'admin' },
      { id: '2', name: 'Employee', guardName: 'admin' },
    ],
    permissions: [
      { id: '10', name: 'View Departments', guardName: 'admin' },
      { id: '11', name: 'Create Departments', guardName: 'admin' },
      { id: '20', name: 'View Track Financials Report', guardName: 'admin' },
    ],
    rolePermissions: [
      { guardName: 'admin', roleId: '2', permissionId: '10' },
      { guardName: 'admin', roleId: '2', permissionId: '20' },
    ],
    principals: [
      { guardName: 'admin', principalType: 'admin', principalId: '1', active: true },
      { guardName: 'admin', principalType: 'admin', principalId: '2', active: true },
    ],
    principalRoles: [
      { guardName: 'admin', principalType: 'admin', principalId: '1', roleId: '1' },
      { guardName: 'admin', principalType: 'admin', principalId: '2', roleId: '2' },
    ],
    directPermissions: [],
  };
  return { ...base, ...overrides };
}

const validExecuteEnv = (): NodeJS.ProcessEnv => ({
  AUTHZ_MIGRATIONS_ALLOWED: 'true',
  AUTHZ_MIGRATIONS_TARGET_ACK: AUTHORIZATION_MIGRATION_DATABASE,
  AUTHZ_MIGRATIONS_RUN_ACK: `run-${AUTHORIZATION_MIGRATION_DATABASE}`,
  AUTHZ_DB_HOST: '127.0.0.1',
  AUTHZ_DB_PORT: '33307',
  AUTHZ_DB_DATABASE: AUTHORIZATION_MIGRATION_DATABASE,
  AUTHZ_DB_USERNAME: 'root',
  AUTHZ_DB_PASSWORD: 'local-only',
  AUTHZ_DB_SSL: 'false',
});

describe('Phase 9 Spatie→authz backfill dry-run planner', () => {
  it('produces an unblocked dry-run report with zero deltas and no catalog mutation', () => {
    const report = planAuthorizationBackfillDryRun(manifest(), source());
    expect(report.mode).toBe('dry_run');
    expect(report.phase).toBe('phase9.backfill_rehearsal');
    expect(report.blocked).toBe(false);
    expect(report.exitCode).toBe(0);
    expect(report.safety.catalogMutated).toBe(false);
    expect(report.safety.mutatedSharedSchema).toBe(false);
    expect(report.safety.allowedDatabase).toBe('courses_nestjs_authz_e2e');
    expect(report.counts.after).toEqual(report.counts.before);
    expect(Object.values(report.counts.deltas).every((delta) => delta === 0)).toBe(true);
    expect(report.checkpoints).toHaveLength(9);
    expect(report.checkpoints.every((checkpoint) => checkpoint.restartable)).toBe(true);
    expect(report.principalAssignments).toBeNull();
    expect(report.exceptionScopes.spatieHasScopeEquivalent).toBe(false);
    expect(report.exceptionScopes.catalogMutated).toBe(false);
    expect(report.reportArtifact).toBeNull();
    expect(report.mapping.proposed.roleDecisions).toEqual(expect.arrayContaining([
      { roleKey: 'admin.employee', permissionKey: 'settings.departments:view', effect: 'allow' },
      { roleKey: 'admin.employee', permissionKey: 'reports.track-financials:view', effect: 'allow' },
    ]));
  });

  it('blocks and exits non-zero on unmapped Spatie permissions', () => {
    const report = planAuthorizationBackfillDryRun(manifest(), source({
      permissions: [
        ...source().permissions,
        { id: '99', name: 'View Unmapped Ghost Report', guardName: 'admin' },
      ],
    }));
    expect(report.blocked).toBe(true);
    expect(report.exitCode).toBe(1);
    expect(report.mapping.problems.unmappedPermissions).toContain('admin:99');
    expect(report.blockingReasons).toEqual(expect.arrayContaining([expect.stringMatching(/^unmappedPermissions:/)]));
    expect(report.safety.catalogMutated).toBe(false);
  });

  it('blocks scope-required conversions without inventing scope values', () => {
    const candidate = manifest({
      legacyPermissionMappings: [
        ...manifest().legacyPermissionMappings,
        { guardName: 'admin', legacyPermissionId: '30', legacyPermissionName: 'Scoped Update', permissionKey: 'courses:update' },
      ],
    });
    const report = planAuthorizationBackfillDryRun(candidate, source({
      permissions: [
        ...source().permissions,
        { id: '30', name: 'Scoped Update', guardName: 'admin' },
      ],
      rolePermissions: [
        ...source().rolePermissions,
        { guardName: 'admin', roleId: '2', permissionId: '30' },
      ],
    }));
    expect(report.blocked).toBe(true);
    expect(report.mapping.problems.scopeRequiredConversions).toContain('role_permission:admin:2:30');
    expect(report.mapping.proposed.roleDecisions).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ permissionKey: 'courses:update' })]),
    );
  });

  it('maps known Spatie permission names to Nest cells and leaves unknowns unresolved', () => {
    expect(resolveSpatiePermissionCell('View Departments')).toBe('settings.departments:view');
    expect(resolveSpatiePermissionCell('View Track Financials Report')).toBe('reports.track-financials:view');
    expect(resolveSpatiePermissionCell('View Unmapped Ghost Report')).toBeNull();

    const mappings = buildLegacyPermissionMappingsFromSpatieNames([
      { id: '10', name: 'View Departments', guardName: 'admin' },
      { id: '99', name: 'View Unmapped Ghost Report', guardName: 'admin' },
      { id: '20', name: 'View Track Financials Report', guardName: 'teacher' },
    ]);
    expect(mappings).toEqual([
      { guardName: 'admin', legacyPermissionId: '10', legacyPermissionName: 'View Departments', permissionKey: 'settings.departments:view' },
      { guardName: 'teacher', legacyPermissionId: '20', legacyPermissionName: 'View Track Financials Report', permissionKey: 'reports.track-financials:view' },
    ]);
  });

  it('is deterministic for the same manifest and Spatie snapshot', () => {
    const first = planAuthorizationBackfillDryRun(manifest(), source());
    const second = planAuthorizationBackfillDryRun(manifest(), source());
    expect(second).toEqual(first);
    expect(first.sourceFingerprint).toMatch(/^[a-f0-9]{64}$/);
  });

  it('reuses existing AUTHZ migration acknowledgements for execute gates (no weaker locks)', () => {
    expect(() => assertAuthorizationBackfillExecuteGates(validExecuteEnv())).not.toThrow();
    expect(() => assertAuthorizationBackfillExecuteGates({
      ...validExecuteEnv(),
      AUTHZ_DB_DATABASE: 'courses_nestjs_dev',
    })).toThrow('restricted');
    expect(() => assertAuthorizationBackfillExecuteGates({
      ...validExecuteEnv(),
      AUTHZ_MIGRATIONS_TARGET_ACK: 'courses_nestjs_dev',
    })).toThrow('TARGET_ACK');
    const missingRun = validExecuteEnv();
    delete missingRun.AUTHZ_MIGRATIONS_RUN_ACK;
    expect(() => assertAuthorizationBackfillExecuteGates(missingRun)).toThrow('RUN_ACK');
  });
});
