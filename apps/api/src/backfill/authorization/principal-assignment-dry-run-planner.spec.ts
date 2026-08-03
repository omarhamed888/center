import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AuthorizationCatalogManifest } from '../../authorization/catalog/authorization-catalog';
import { evaluateAuthzE2eSpatieDryRunGates } from './assert-authz-e2e-dry-run-gates';
import { planExceptionScopeDryRun, SPATIE_SCOPE_EQUIVALENCE } from './exception-scope-dry-run-stubs';
import {
  mergePrincipalPlanIntoSnapshot,
  planPrincipalAssignmentsDryRun,
} from './principal-assignment-dry-run-planner';
import { planAuthorizationBackfillDryRun } from './spatie-authz-backfill-planner';
import { resolveSpatieMorphPrincipal } from './spatie-morph-principal-catalog';
import {
  defaultValidationReportFileName,
  writeAuthorizationBackfillValidationReport,
} from './validation-report-writer';

function manifest(overrides: Partial<AuthorizationCatalogManifest> = {}): AuthorizationCatalogManifest {
  const base: AuthorizationCatalogManifest = {
    version: 'phase9.principal.v1',
    resources: [
      { key: 'root', parentKey: null, displayName: 'Root' },
      { key: 'settings.departments', parentKey: 'root', displayName: 'Departments' },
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
    ],
    roles: [
      {
        key: 'admin.super', displayName: 'Super', principalType: 'admin', kind: 'job_title_primary',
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
      {
        key: 'teacher.base', displayName: 'Teacher', principalType: 'teacher', kind: 'job_title_primary',
        protected: false, superAdministrator: false, decisions: [],
      },
      {
        key: 'teacher.reader', displayName: 'Reader', principalType: 'teacher', kind: 'additional',
        protected: false, superAdministrator: false, decisions: [],
      },
      {
        key: 'student.base', displayName: 'Student', principalType: 'student', kind: 'job_title_primary',
        protected: false, superAdministrator: false, decisions: [],
      },
    ],
    jobTitles: [
      { key: 'admin.super', displayName: 'Super', principalType: 'admin', primaryRoleKey: 'admin.super', protected: true },
      { key: 'admin.employee', displayName: 'Employee', principalType: 'admin', primaryRoleKey: 'admin.employee', protected: false },
      { key: 'teacher.base', displayName: 'Teacher', principalType: 'teacher', primaryRoleKey: 'teacher.base', protected: false },
      { key: 'student.base', displayName: 'Student', principalType: 'student', primaryRoleKey: 'student.base', protected: false },
    ],
    legacyGuardPrincipalTypes: [
      { guardName: 'admin', principalType: 'admin' },
      { guardName: 'teacher', principalType: 'teacher' },
      { guardName: 'student', principalType: 'student' },
    ],
    legacyRoleMappings: [
      { guardName: 'admin', legacyRoleId: '1', legacyRoleName: 'Super Admin', roleKey: 'admin.super' },
      { guardName: 'admin', legacyRoleId: '2', legacyRoleName: 'Employee', roleKey: 'admin.employee' },
      { guardName: 'teacher', legacyRoleId: '10', legacyRoleName: 'Teacher', roleKey: 'teacher.base' },
      { guardName: 'teacher', legacyRoleId: '11', legacyRoleName: 'Reader', roleKey: 'teacher.reader' },
      { guardName: 'student', legacyRoleId: '20', legacyRoleName: 'Student', roleKey: 'student.base' },
    ],
    legacyPermissionMappings: [
      { guardName: 'admin', legacyPermissionId: '100', legacyPermissionName: 'View Departments', permissionKey: 'settings.departments:view' },
    ],
    explicitSuperLegacyRoles: [{ guardName: 'admin', legacyRoleId: '1' }],
    bootstrapSuperAdministrator: { principalType: 'admin', principalId: '1', jobTitleKey: 'admin.super' },
  };
  return { ...base, ...overrides };
}

describe('Phase 9 principal / exception-scope dry-run planners', () => {
  it('resolves known Spatie morph types and rejects unknowns', () => {
    expect(resolveSpatieMorphPrincipal('Modules\\AdminRoleAuthModule\\Models\\Admin')).toEqual({
      guardName: 'admin', principalType: 'admin', table: 'admins',
    });
    expect(resolveSpatieMorphPrincipal('App\\Models\\Teacher')?.principalType).toBe('teacher');
    expect(resolveSpatieMorphPrincipal('App\\Models\\Student')?.table).toBe('students');
    expect(resolveSpatieMorphPrincipal('App\\Models\\User')).toBeNull();
  });

  it('plans primary/additional assignments from model_has_roles + principal tables', () => {
    const plan = planPrincipalAssignmentsDryRun(manifest(), {
      admins: [
        { id: '1', active: true, deletedAt: null },
        { id: '2', active: true, deletedAt: null },
      ],
      teachers: [{ id: '8', active: true, deletedAt: null }],
      students: [{ id: '9', active: true, deletedAt: null }],
      roles: [
        { id: '1', name: 'Super Admin', guardName: 'admin' },
        { id: '2', name: 'Employee', guardName: 'admin' },
        { id: '10', name: 'Teacher', guardName: 'teacher' },
        { id: '11', name: 'Reader', guardName: 'teacher' },
        { id: '20', name: 'Student', guardName: 'student' },
      ],
      modelHasRoles: [
        { roleId: '1', modelId: '1', modelType: 'Modules\\AdminRoleAuthModule\\Models\\Admin' },
        { roleId: '2', modelId: '2', modelType: 'Modules\\AdminRoleAuthModule\\Models\\Admin' },
        { roleId: '10', modelId: '8', modelType: 'App\\Models\\Teacher' },
        { roleId: '11', modelId: '8', modelType: 'App\\Models\\Teacher' },
        { roleId: '20', modelId: '9', modelType: 'App\\Models\\Student' },
      ],
      modelHasPermissions: [
        { permissionId: '100', modelId: '2', modelType: 'Modules\\AdminRoleAuthModule\\Models\\Admin' },
      ],
    });

    expect(plan.catalogMutated).toBe(false);
    expect(plan.blocked).toBe(false);
    expect(plan.proposedAssignments).toEqual(expect.arrayContaining([
      expect.objectContaining({
        principalType: 'admin', principalId: '1', roleKey: 'admin.super',
        assignmentKind: 'primary', jobTitleKey: 'admin.super',
      }),
      expect.objectContaining({
        principalType: 'teacher', principalId: '8', roleKey: 'teacher.base',
        assignmentKind: 'primary', jobTitleKey: 'teacher.base',
      }),
      expect.objectContaining({
        principalType: 'teacher', principalId: '8', roleKey: 'teacher.reader',
        assignmentKind: 'additional', jobTitleKey: null,
      }),
      expect.objectContaining({
        principalType: 'student', principalId: '9', roleKey: 'student.base',
        assignmentKind: 'primary', jobTitleKey: 'student.base',
      }),
    ]));
    expect(plan.directPermissions).toEqual([
      { guardName: 'admin', principalType: 'admin', principalId: '2', permissionId: '100' },
    ]);
  });

  it('fails closed on unknown morph types and soft-deleted principals with roles', () => {
    const plan = planPrincipalAssignmentsDryRun(manifest(), {
      admins: [{ id: '1', active: true, deletedAt: '2026-01-01T00:00:00.000Z' }],
      teachers: [],
      students: [],
      roles: [{ id: '1', name: 'Super Admin', guardName: 'admin' }],
      modelHasRoles: [
        { roleId: '1', modelId: '1', modelType: 'Modules\\AdminRoleAuthModule\\Models\\Admin' },
        { roleId: '1', modelId: '99', modelType: 'App\\Models\\Ghost' },
      ],
    });
    expect(plan.blocked).toBe(true);
    expect(plan.problems.softDeletedPrincipalsWithRoles).toContain('model_has_roles:admin:1:1');
    expect(plan.problems.unknownMorphTypes).toContain('model_has_roles:App\\Models\\Ghost:99:1');
    expect(plan.proposedAssignments).toEqual([]);
  });

  it('merges principal plan into a legacy snapshot for the Phase 5A mapper', () => {
    const narrow = manifest({
      legacyRoleMappings: [
        { guardName: 'admin', legacyRoleId: '1', legacyRoleName: 'Super Admin', roleKey: 'admin.super' },
      ],
      legacyPermissionMappings: [
        { guardName: 'admin', legacyPermissionId: '100', legacyPermissionName: 'View Departments', permissionKey: 'settings.departments:view' },
      ],
    });
    const plan = planPrincipalAssignmentsDryRun(narrow, {
      admins: [{ id: '1', active: true, deletedAt: null }],
      teachers: [],
      students: [],
      roles: [{ id: '1', name: 'Super Admin', guardName: 'admin' }],
      modelHasRoles: [
        { roleId: '1', modelId: '1', modelType: 'Modules\\AdminRoleAuthModule\\Models\\Admin' },
      ],
    });
    const snapshot = mergePrincipalPlanIntoSnapshot({
      roles: [{ id: '1', name: 'Super Admin', guardName: 'admin' }],
      permissions: [{ id: '100', name: 'View Departments', guardName: 'admin' }],
      rolePermissions: [],
    }, plan);
    const report = planAuthorizationBackfillDryRun(narrow, snapshot, {
      principalAssignments: plan,
      exceptionScopes: planExceptionScopeDryRun(),
    });
    expect(report.blocked).toBe(false);
    expect(report.principalAssignments?.proposedAssignments).toHaveLength(1);
    expect(report.exceptionScopes.spatieHasScopeEquivalent).toBe(false);
    expect(report.safety.catalogMutated).toBe(false);
    expect(report.counts.deltas.proposedAssignments).toBe(0);
  });

  it('documents Spatie has no scope equivalent and blocks invented scope values', () => {
    expect(SPATIE_SCOPE_EQUIVALENCE.teamsEnabledInLaravel).toBe(false);
    expect(SPATIE_SCOPE_EQUIVALENCE.teamForeignKeyPresentOnPivots).toBe(false);

    const clean = planExceptionScopeDryRun();
    expect(clean.blocked).toBe(false);
    expect(clean.proposedAssignmentScopeValues).toEqual([]);
    expect(clean.proposedExceptionScopeValues).toEqual([]);
    expect(clean.catalogMutated).toBe(false);

    const invented = planExceptionScopeDryRun({
      proposedAssignmentScopeValues: [{
        principalType: 'teacher', principalId: '8', roleKey: 'teacher.base',
        scopeKey: 'campus', scopeValue: '1',
      }],
      proposedExceptionScopeValues: [{
        principalType: 'admin', principalId: '2', permissionKey: 'courses:update',
        scopeKey: 'campus', scopeValue: '2',
      }],
      scopeRequiredPermissionKeys: ['role_permission:admin:2:30'],
    });
    expect(invented.blocked).toBe(true);
    expect(invented.spatieHasScopeEquivalent).toBe(false);
    expect(invented.problems.inventedAssignmentScopes).toHaveLength(1);
    expect(invented.problems.inventedExceptionScopes).toHaveLength(1);
    expect(invented.problems.missingSpatieScopeEquivalent).toContain('spatie.teams=false:no_team_or_scope_pivot');
    expect(invented.proposedAssignmentScopeValues).toEqual([]);
  });

  it('writes validation reports only under apps/api storage or tmp', () => {
    const apiRoot = mkdtempSync(join(tmpdir(), 'phase9-api-'));
    try {
      const written = writeAuthorizationBackfillValidationReport({
        apiRoot,
        targetRoot: 'storage',
        relativeDir: 'backfill',
        fileName: defaultValidationReportFileName('abcdef0123456789'),
        report: { ok: true, catalogMutated: false },
      });
      expect(written.authzRowsWritten).toBe(0);
      expect(written.relativeToApiRoot.startsWith('storage/backfill/')).toBe(true);
      const parsed = JSON.parse(readFileSync(written.absolutePath, 'utf8')) as { ok: boolean };
      expect(parsed.ok).toBe(true);

      expect(() => writeAuthorizationBackfillValidationReport({
        apiRoot,
        targetRoot: 'storage',
        relativeDir: '../escape',
        fileName: 'x.json',
        report: {},
      })).toThrow(/traversal|outside/i);

      expect(() => writeAuthorizationBackfillValidationReport({
        apiRoot,
        targetRoot: 'storage',
        fileName: 'nested/path.json',
        report: {},
      })).toThrow(/bare file name/i);
    } finally {
      rmSync(apiRoot, { recursive: true, force: true });
    }
  });

  it('skips optional authz-e2e live dry-run when AUTHZ acks or NEST_DB lock are unset', () => {
    const skipped = evaluateAuthzE2eSpatieDryRunGates({});
    expect(skipped.ok).toBe(false);
    expect(skipped.skipReason).toMatch(/Skipped/i);

    const ready = evaluateAuthzE2eSpatieDryRunGates({
      AUTHZ_MIGRATIONS_ALLOWED: 'true',
      AUTHZ_MIGRATIONS_TARGET_ACK: 'courses_nestjs_authz_e2e',
      AUTHZ_MIGRATIONS_RUN_ACK: 'run-courses_nestjs_authz_e2e',
      AUTHZ_DB_HOST: '127.0.0.1',
      AUTHZ_DB_PORT: '33307',
      AUTHZ_DB_DATABASE: 'courses_nestjs_authz_e2e',
      AUTHZ_DB_USERNAME: 'root',
      AUTHZ_DB_PASSWORD: 'local-only',
      AUTHZ_DB_SSL: 'false',
      NEST_DB_ENABLED: 'true',
      NEST_DB_HOST: '127.0.0.1',
      NEST_DB_PORT: '33307',
      NEST_DB_DATABASE: 'courses_nestjs_authz_e2e',
      NEST_DB_USERNAME: 'root',
      NEST_DB_PASSWORD: 'local-only',
      NEST_DB_SSL: 'false',
    });
    expect(ready.ok).toBe(true);
    expect(ready.skipReason).toBeNull();

    const sharedNestDb = evaluateAuthzE2eSpatieDryRunGates({
      AUTHZ_MIGRATIONS_ALLOWED: 'true',
      AUTHZ_MIGRATIONS_TARGET_ACK: 'courses_nestjs_authz_e2e',
      AUTHZ_MIGRATIONS_RUN_ACK: 'run-courses_nestjs_authz_e2e',
      AUTHZ_DB_HOST: '127.0.0.1',
      AUTHZ_DB_PORT: '33307',
      AUTHZ_DB_DATABASE: 'courses_nestjs_authz_e2e',
      AUTHZ_DB_USERNAME: 'root',
      AUTHZ_DB_PASSWORD: 'local-only',
      AUTHZ_DB_SSL: 'false',
      NEST_DB_ENABLED: 'true',
      NEST_DB_HOST: '127.0.0.1',
      NEST_DB_PORT: '33307',
      NEST_DB_DATABASE: 'courses_nestjs_dev',
      NEST_DB_USERNAME: 'root',
      NEST_DB_PASSWORD: 'local-only',
      NEST_DB_SSL: 'false',
    });
    expect(sharedNestDb.ok).toBe(false);
    expect(sharedNestDb.skipReason).toMatch(/NEST_DB_/);
  });
});
