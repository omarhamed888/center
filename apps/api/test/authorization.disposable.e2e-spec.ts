import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createConnection, type Connection } from 'mysql2/promise';
import { DataSource } from 'typeorm';
import * as request from 'supertest';
import { AuthorizationCatalogManifest, validateAuthorizationCatalog } from '../src/authorization/catalog/authorization-catalog';
import { AuthorizationAuditWriter } from '../src/authorization/audit/authorization-audit.writer';
import { resolveAuthorization } from '../src/authorization/domain/authorization-resolver';
import {
  AUTHORIZATION_MIGRATION_DATABASE,
  createAuthorizationMigrationDataSource,
  dropAuthorizationDisposableSchema,
} from '../src/authorization/migration/authorization-migration.data-source';
import {
  AuthorizationMutationAuthorityPort,
  DatabaseAuthorizationMutationAuthority,
} from '../src/authorization/mutation/authorization-mutation-authority.port';
import { AuthorizationMutationError, AuthorizationTransactionService } from '../src/authorization/mutation/authorization-transaction.service';
import { authorizationTableNames } from '../src/authorization/migration/1720000000000-create-authorization-kernel';
import { AuthorizationSnapshotRepository } from '../src/authorization/persistence/authorization-snapshot.repository';
import { CreateAuthSessions1710000000000 } from '../src/database/migrations/1710000000000-create-auth-sessions';

/**
 * Phase 10 domain disposable E2E coverage note:
 * This suite (when AUTHZ_E2E_DB_ENABLED + migration acks) already exercises Nest domain
 * CRUD HTTP under the authz seed for settings, people, groups, exams, financials, and
 * reports (happy-path create/list/show/update/delete + teacher deny / 401 where applicable).
 * That satisfies Phase 10 “domain disposable E2E” without a separate domain.disposable suite.
 * CRUD list pagination bounds are asserted on settings/departments (?limit=1 / ?limit=201).
 */
const schema = AUTHORIZATION_MIGRATION_DATABASE;
const sharedSchema = 'courses_nestjs_dev';
const enabled = process.env.AUTHZ_E2E_DB_ENABLED === 'true';
const describeDisposable = enabled ? describe : describe.skip;

type Raw = Record<string, unknown>;

describeDisposable('authorization kernel disposable-schema E2E', () => {
  let root: Connection;
  let source: DataSource;
  let app: INestApplication | undefined;
  let sharedFingerprintBefore: string;
  let sharedTablesBefore: string[];
  let dropped = false;
  let publicStorageRoot: string | undefined;
  const host = process.env.AUTHZ_E2E_DB_HOST;
  const port = Number(process.env.AUTHZ_E2E_DB_PORT);
  const password = process.env.AUTHZ_E2E_ROOT_PASSWORD;

  beforeAll(async () => {
    assertSafetyEnvironment(host, port, password);
    assertExactDockerTarget();
    root = await createConnection({ host, port, user: 'root', password, timezone: 'Z', multipleStatements: false });
    sharedTablesBefore = await baseTables(root, sharedSchema);
    expect(sharedTablesBefore).toHaveLength(73);
    sharedFingerprintBefore = await schemaFingerprint(root, sharedSchema);
    // Phase 10 evidence: print shared fingerprint so disposable runs can record unchanged proof.
    // eslint-disable-next-line no-console
    console.log(`shared_schema_fingerprint_before=${sharedFingerprintBefore}`);

    await root.query(`DROP DATABASE IF EXISTS \`${schema}\``);
    await root.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await root.query(`USE \`${schema}\``);
    for (const table of sharedTablesBefore) await root.query(`CREATE TABLE \`${schema}\`.\`${table}\` LIKE \`${sharedSchema}\`.\`${table}\``);

    const phaseFour = new DataSource({
      type: 'mysql', host, port, username: 'root', password, database: schema, timezone: 'Z', synchronize: false, migrationsRun: false,
      migrations: [CreateAuthSessions1710000000000], migrationsTableName: 'nest_migrations',
    });
    await phaseFour.initialize();
    try { await phaseFour.runMigrations({ transaction: 'all' }); } finally { await phaseFour.destroy(); }

    source = createAuthorizationMigrationDataSource('run');
    await source.initialize();
    await source.runMigrations({ transaction: 'all' });
    await seedSyntheticAuthorizationCatalog(source);
    await seedRuntimeAuthorizationFixture(source);
    publicStorageRoot = await mkdtemp(join(tmpdir(), 'courses-authz-e2e-storage-'));
    Object.assign(process.env, {
      NEST_DB_HOST: host, NEST_DB_PORT: String(port), NEST_DB_DATABASE: schema,
      NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: password, NEST_DB_SSL: 'false',
      NEST_DB_ENABLED: 'true', NEST_RUNTIME_AUTHORIZATION_ENABLED: 'true', NEST_RUNTIME_SETTINGS_ENABLED: 'true',
      NEST_RUNTIME_PEOPLE_ENABLED: 'true',
      NEST_RUNTIME_GROUPS_ENABLED: 'true',
      NEST_RUNTIME_EXAMS_ENABLED: 'true',
      NEST_RUNTIME_FINANCIALS_ENABLED: 'true',
      NEST_RUNTIME_REPORTS_ENABLED: 'true',
      NEST_RUNTIME_INTEGRATIONS_ENABLED: 'true',
      NEST_RUNTIME_FILE_MANAGER_ENABLED: 'true',
      NEST_REALTIME_NOTIFICATIONS_ENABLED: 'true',
      NEST_REALTIME_BROADCAST_DRIVER: 'log',
      NEST_PUBLIC_STORAGE_ROOT: publicStorageRoot,
      NEST_CORS_ORIGINS: 'http://localhost:8000',
    });
    const { createApplication } = await import('../src/main');
    app = await createApplication();
    await app.init();
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    if (publicStorageRoot) await rm(publicStorageRoot, { recursive: true, force: true });
    if (source?.isInitialized) await source.destroy();
    if (root) {
      try {
        if (!dropped) await root.query(`DROP DATABASE IF EXISTS \`${schema}\``);
        expect(await baseTables(root, sharedSchema)).toEqual(sharedTablesBefore);
        expect(await schemaFingerprint(root, sharedSchema)).toBe(sharedFingerprintBefore);
      } finally { await root.end(); }
    }
  }, 120_000);

  it('creates the exact 18-table contract, independent ledgers, binary keys, generated slots, FKs, checks, and triggers', async () => {
    const [tables] = await root.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = ? AND table_name LIKE 'authz\\_%' ORDER BY table_name`, [schema]);
    expect(normalize(tables).map((row) => row.table_name)).toEqual([...authorizationTableNames].sort());

    const [ledgers] = await root.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = ?
      AND table_name IN ('migrations','nest_migrations','nest_authz_migrations') ORDER BY table_name`, [schema]);
    expect(normalize(ledgers).map((row) => row.table_name)).toEqual(['migrations', 'nest_authz_migrations', 'nest_migrations']);

    const [columns] = await root.query(`SELECT table_name,column_name,column_type,collation_name,extra,datetime_precision
      FROM information_schema.columns WHERE table_schema = ? AND (
        (table_name = 'authz_resources' AND column_name = 'resource_key') OR
        (table_name = 'authz_resource_actions' AND column_name = 'permission_key') OR
        (table_name = 'authz_assignment_scope_values' AND column_name = 'scope_value') OR
        (table_name = 'authz_roles' AND column_name = 'super_slot') OR
        (table_name = 'authz_principal_role_assignments' AND column_name IN ('open_role_slot','open_primary_slot')) OR
        (table_name IN ('authz_legacy_role_maps','authz_legacy_permission_maps') AND column_name IN ('legacy_guard_name','legacy_role_name','legacy_permission_name')) OR
        (table_name = 'authz_audit_events' AND column_name = 'occurred_at')) ORDER BY table_name,column_name`, [schema]);
    const normalizedColumns = normalize(columns);
    expect(normalizedColumns.find((row) => row.column_name === 'resource_key')?.collation_name).toBe('ascii_bin');
    expect(normalizedColumns.find((row) => row.column_name === 'permission_key')?.collation_name).toBe('ascii_bin');
    expect(normalizedColumns.find((row) => row.column_name === 'scope_value')?.collation_name).toBe('utf8mb4_bin');
    expect(normalizedColumns.filter((row) => ['super_slot', 'open_role_slot', 'open_primary_slot'].includes(String(row.column_name)))
      .every((row) => String(row.extra).includes('STORED GENERATED'))).toBe(true);
    expect(Number(normalizedColumns.find((row) => row.column_name === 'occurred_at')?.datetime_precision)).toBe(3);
    expect(normalizedColumns.filter((row) => row.column_name === 'legacy_guard_name').every((row) => row.collation_name === 'ascii_bin')).toBe(true);
    expect(normalizedColumns.filter((row) => ['legacy_role_name', 'legacy_permission_name'].includes(String(row.column_name)))
      .every((row) => row.collation_name === 'utf8mb4_bin')).toBe(true);

    const [triggers] = await root.query(`SELECT trigger_name FROM information_schema.triggers WHERE trigger_schema = ? ORDER BY trigger_name`, [schema]);
    expect(normalize(triggers).map((row) => String(row.trigger_name)).sort()).toEqual([
      'authz_actions_key_immutable', 'authz_audit_events_no_delete', 'authz_audit_events_no_update',
      'authz_job_titles_key_immutable', 'authz_resource_actions_immutable', 'authz_resource_actions_validate_insert',
      'authz_resources_key_immutable', 'authz_resources_validate_insert', 'authz_roles_key_immutable', 'authz_scope_keys_immutable',
    ].sort());
    const [checks] = await root.query(`SELECT constraint_name FROM information_schema.table_constraints WHERE table_schema = ? AND constraint_type = 'CHECK' AND table_name LIKE 'authz\\_%'`, [schema]);
    expect((checks as Raw[]).length).toBeGreaterThanOrEqual(16);
    const [foreignKeys] = await root.query(`SELECT constraint_name,delete_rule,update_rule FROM information_schema.referential_constraints
      WHERE constraint_schema = ? AND table_name LIKE 'authz\\_%'`, [schema]);
    expect((foreignKeys as Raw[]).length).toBeGreaterThanOrEqual(20);
    expect(normalize(foreignKeys).every((row) => row.update_rule === 'RESTRICT')).toBe(true);

    await expect(source.query(`UPDATE authz_resources SET resource_key = 'renamed' WHERE id = 1`)).rejects.toThrow('immutable');
    await expect(source.query(`INSERT INTO authz_resource_actions (resource_id,action_id,permission_key,status,row_version,created_at,updated_at)
      VALUES (2,1,'wrong:key','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`)).rejects.toThrow('permission_key');
    await source.query(`INSERT INTO authz_audit_events
      (transaction_id,occurred_at,category,event_type,outcome,target_type,target_key,schema_version)
      VALUES (UNHEX(REPEAT('00',16)),UTC_TIMESTAMP(3),'authorization.test','append_only.created','succeeded','test','fixture',1)`);
    const auditId = await scalar(source, `SELECT id value FROM authz_audit_events WHERE event_type = 'append_only.created'`);
    await expect(source.query(`UPDATE authz_audit_events SET event_type = 'changed' WHERE id = ?`, [auditId])).rejects.toThrow('append-only');
    await expect(source.query(`DELETE FROM authz_audit_events WHERE id = ?`, [auditId])).rejects.toThrow('append-only');

    await source.query(`INSERT INTO authz_legacy_role_maps
      (legacy_guard_name,legacy_role_id,legacy_role_name,new_role_id,source_fingerprint,manifest_version,mapped_at) VALUES
      ('teacher',2,'Reader',3,UNHEX(SHA2('synthetic',256)),'test.v1',UTC_TIMESTAMP(3)),
      ('web',9,'Reader Web',3,UNHEX(SHA2('synthetic',256)),'test.v1',UTC_TIMESTAMP(3))`);
    await source.query(`INSERT INTO authz_legacy_permission_maps
      (legacy_guard_name,legacy_permission_id,legacy_permission_name,resource_action_id,source_fingerprint,manifest_version,mapped_at) VALUES
      ('teacher',11,'Read',2,UNHEX(SHA2('synthetic',256)),'test.v1',UTC_TIMESTAMP(3)),
      ('web',11,'Read Web',2,UNHEX(SHA2('synthetic',256)),'test.v1',UTC_TIMESTAMP(3))`);
    expect(Number(await scalar(source, 'SELECT COUNT(*) value FROM authz_legacy_role_maps WHERE new_role_id = 3'))).toBe(2);
    expect(Number(await scalar(source, 'SELECT COUNT(*) value FROM authz_legacy_permission_maps WHERE resource_action_id = 2'))).toBe(2);
    await expect(source.query(`INSERT INTO authz_legacy_role_maps
      (legacy_guard_name,legacy_role_id,legacy_role_name,new_role_id,source_fingerprint,manifest_version,mapped_at)
      VALUES ('teacher',2,'Duplicate',3,UNHEX(SHA2('synthetic',256)),'test.v1',UTC_TIMESTAMP(3))`)).rejects.toThrow();
  });

  it('enforces non-expiring primary assignments while allowing future assignments to be cancelled immediately', async () => {
    await expect(source.query(`INSERT INTO authz_principal_role_assignments
      (principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at)
      VALUES ('admin',2,1,'primary',1,'2026-01-01','2030-01-01',NULL,NULL,1,UTC_TIMESTAMP(3))`))
      .rejects.toThrow('authz_assignments_kind_check');
    await expect(source.query(`INSERT INTO authz_principal_role_assignments
      (principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at)
      VALUES ('teacher',12,5,'additional',NULL,'2031-01-01',NULL,UTC_TIMESTAMP(3),'cancelled_before_activation',1,UTC_TIMESTAMP(3))`))
      .resolves.toBeDefined();
    expect(Number(await scalar(source, `SELECT COUNT(*) value FROM authz_principal_role_assignments
      WHERE principal_type = 'teacher' AND principal_id = 12 AND role_id = 5 AND revoked_at < valid_from`))).toBe(1);
    await expect(source.query(`INSERT INTO authz_principal_role_assignments
      (principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at)
      VALUES ('teacher',12,5,'additional',NULL,'2031-01-01',NULL,'2025-01-01','before_creation',1,'2026-01-01')`))
      .rejects.toThrow('authz_assignments_revoke_time_check');
    await expect(source.query(`INSERT INTO authz_principal_exceptions
      (principal_type,principal_id,resource_action_id,effect,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at,updated_at)
      VALUES ('teacher',12,2,'allow','2030-01-01',NULL,'2029-01-01','invalid_order',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`))
      .rejects.toThrow('authz_exceptions_revoke_time_check');
  });

  it('loads a plain persistence snapshot and resolves inherited, scoped access without legacy provenance', async () => {
    const snapshot = await new AuthorizationSnapshotRepository(source).load('teacher', '11', 'courses', 'update');
    expect(snapshot).not.toBeNull();
    expect(resolveAuthorization(snapshot!)).toEqual({
      allowed: true, reason: 'allowed_by_role',
      scopePlan: { contributions: [{ dimensions: [{ scopeKey: 'campus', providerKey: 'campus.ids', values: ['7'] }] }] },
    });
    await source.query(`INSERT INTO authz_principal_exceptions
      (principal_type,principal_id,resource_action_id,effect,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at,updated_at)
      VALUES ('teacher',11,3,'deny',UTC_TIMESTAMP(3),NULL,NULL,NULL,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
    const denied = await new AuthorizationSnapshotRepository(source).load('teacher', '11', 'courses', 'update');
    expect(resolveAuthorization(denied!)).toMatchObject({ allowed: false, reason: 'principal_exception_deny' });
    await source.query(`UPDATE authz_principal_exceptions SET revoked_at = UTC_TIMESTAMP(3), revoke_reason = 'test_cleanup' WHERE principal_type = 'teacher' AND principal_id = 11`);
  });

  it('blocks inheritance through inactive ancestors and never falls through an inactive nearest decision cell', async () => {
    const snapshots = new AuthorizationSnapshotRepository(source);
    expect(resolveAuthorization((await snapshots.load('teacher', '11', 'course.lessons', 'update'))!)).toMatchObject({ allowed: true });
    try {
      await source.query(`UPDATE authz_resources SET status = 'inactive' WHERE id = 2`);
      expect(resolveAuthorization((await snapshots.load('teacher', '11', 'course.lessons', 'update'))!))
        .toMatchObject({ allowed: false, reason: 'target_inactive' });
    } finally { await source.query(`UPDATE authz_resources SET status = 'active' WHERE id = 2`); }

    try {
      await source.query(`UPDATE authz_resource_actions SET status = 'inactive' WHERE id = 3`);
      expect(resolveAuthorization((await snapshots.load('teacher', '11', 'course.lessons', 'update'))!))
        .toMatchObject({ allowed: false, reason: 'no_applicable_allow' });
    } finally { await source.query(`UPDATE authz_resource_actions SET status = 'active' WHERE id = 3`); }
  });

  it('accepts 64 required scopes and fails closed when the sentinel 65th scope exists', async () => {
    await source.query(`INSERT INTO authz_actions (id,action_key,display_name,status,sort_order,row_version,created_at,updated_at)
      VALUES (3,'boundary','Boundary','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
    await source.query(`INSERT INTO authz_resource_actions (id,resource_id,action_id,permission_key,status,row_version,created_at,updated_at)
      VALUES (6,3,3,'course.lessons:boundary','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
    const definitions = Array.from({ length: 65 }, (_, index) => [String(index + 100), `boundary_${index}`, `boundary.provider_${index}`]);
    await source.query(`INSERT INTO authz_scope_definitions
      (id,scope_key,provider_key,value_kind,status,row_version,created_at,updated_at) VALUES
      ${definitions.map(() => "(?,?,?,'uint64','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))").join(',')}`, definitions.flat());
    await source.query(`INSERT INTO authz_resource_action_scopes (resource_action_id,scope_definition_id) VALUES
      ${definitions.slice(0, 64).map(() => '(6,?)').join(',')}`, definitions.slice(0, 64).map(([id]) => id));
    const snapshots = new AuthorizationSnapshotRepository(source);
    await expect(snapshots.load('teacher', '11', 'course.lessons', 'boundary')).resolves.not.toBeNull();
    await source.query('INSERT INTO authz_resource_action_scopes (resource_action_id,scope_definition_id) VALUES (6,164)');
    await expect(snapshots.load('teacher', '11', 'course.lessons', 'boundary')).resolves.toBeNull();
  });

  it('changes a primary job title atomically, revokes the prior derived assignment, bumps versions, audits, and evicts after commit', async () => {
    const cache = { evictPrincipal: jest.fn().mockResolvedValue(undefined) };
    const service = transactionService(source, cache);
    const globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    const principalVersion = await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'teacher' AND principal_id = 10`);
    await service.changePrimaryJobTitle({ actor: { principalType: 'admin', principalId: '2' }, subject: { principalType: 'teacher', principalId: '10' },
      newJobTitleId: '3', expectedGlobalVersion: globalVersion, expectedPrincipalVersion: principalVersion, reasonCode: 'test_job_change' });
    const assignments = await source.query(`SELECT role_id,job_title_id,revoked_at FROM authz_principal_role_assignments
      WHERE principal_type = 'teacher' AND principal_id = 10 ORDER BY id`) as Raw[];
    expect(assignments).toHaveLength(2);
    expect(assignments[0].revoked_at).not.toBeNull();
    expect(String(assignments[1].job_title_id)).toBe('3');
    expect(await scalar(source, `SELECT primary_job_title_id value FROM authz_principals WHERE principal_type = 'teacher' AND principal_id = 10`)).toBe('3');
    expect(await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'teacher' AND principal_id = 10`)).toBe(String(BigInt(principalVersion) + 1n));
    expect(cache.evictPrincipal).toHaveBeenCalledWith('teacher', '10');
    expect(Number(await scalar(source, `SELECT COUNT(*) value FROM authz_audit_events WHERE event_type = 'primary_job_title.changed'`))).toBe(1);
  });

  it('rolls back mutations and version bumps when the same-transaction audit append fails', async () => {
    await source.query(`CREATE TRIGGER authz_audit_fail_insert BEFORE INSERT ON authz_audit_events FOR EACH ROW
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'forced audit failure'`);
    const globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    const roleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 3');
    const beforeEffect = await scalar(source, 'SELECT effect value FROM authz_role_decisions WHERE role_id = 3 AND resource_action_id = 3');
    try {
      await expect(transactionService(source).setRoleDecision({ actor: { principalType: 'admin', principalId: '2' }, roleId: '3',
        resourceActionId: '3', effect: 'deny', expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion, reasonCode: 'test_rollback' }))
        .rejects.toThrow('forced audit failure');
      expect(await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1')).toBe(globalVersion);
      expect(await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 3')).toBe(roleVersion);
      expect(await scalar(source, 'SELECT effect value FROM authz_role_decisions WHERE role_id = 3 AND resource_action_id = 3')).toBe(beforeEffect);
    } finally { await source.query('DROP TRIGGER authz_audit_fail_insert'); }
  });

  it('enforces protected and last-super invariants', async () => {
    const service = transactionService(source);
    let globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    let principalVersion = await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'admin' AND principal_id = 1`);
    await expect(service.suspendPrincipal({ actor: { principalType: 'admin', principalId: '2' }, subject: { principalType: 'admin', principalId: '1' },
      expectedGlobalVersion: globalVersion, expectedPrincipalVersion: principalVersion, reasonCode: 'test_protected' }))
      .rejects.toMatchObject({ code: 'protected_target' });

    await source.query(`INSERT INTO authz_principals
      (principal_type,principal_id,primary_job_title_id,authorization_status,is_protected,authorization_version,row_version,created_at,updated_at)
      VALUES ('admin',3,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
    await source.query(`INSERT INTO authz_principal_role_assignments
      (principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at)
      VALUES ('admin',3,1,'primary',1,'2020-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3))`);
    try {
      await source.query(`UPDATE authz_principals SET is_protected = 0 WHERE principal_type = 'admin' AND principal_id = 1`);
      globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
      principalVersion = await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'admin' AND principal_id = 1`);
      await expect(service.suspendPrincipal({ actor: { principalType: 'admin', principalId: '2' }, subject: { principalType: 'admin', principalId: '1' },
        expectedGlobalVersion: globalVersion, expectedPrincipalVersion: principalVersion, reasonCode: 'test_last_super' }))
        .rejects.toMatchObject({ code: 'last_super_administrator' } satisfies Partial<AuthorizationMutationError>);
    } finally {
      await source.query(`UPDATE authz_principals SET is_protected = 1 WHERE principal_type = 'admin' AND principal_id = 1`);
      await source.query(`DELETE FROM authz_principal_role_assignments WHERE principal_type = 'admin' AND principal_id = 3`);
      await source.query(`DELETE FROM authz_principals WHERE principal_type = 'admin' AND principal_id = 3`);
    }
  });

  it('allows exactly one winner across two pools using the same optimistic versions', async () => {
    const second = createAuthorizationMigrationDataSource('run');
    await second.initialize();
    try {
      const globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
      const roleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 3');
      const command = { actor: { principalType: 'admin' as const, principalId: '2' }, roleId: '3', resourceActionId: '2', effect: 'allow' as const,
        expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion, reasonCode: 'test_concurrency' };
      const results = await Promise.allSettled([transactionService(source).setRoleDecision(command), transactionService(second).setRoleDecision(command)]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      const rejected = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
      expect(rejected?.reason).toMatchObject({ code: 'version_conflict' });
    } finally { await second.destroy(); }
  });

  it('derives every affected assignee scope under lock and rejects partial or empty broadening impact', async () => {
    const restrictedAuthority: AuthorizationMutationAuthorityPort = {
      recompute: async () => ({
        allowed: true,
        actorScopePlan: [{ dimensions: [
          { scopeKey: 'campus', providerKey: 'campus.ids', values: ['7'] },
          { scopeKey: 'principal_id', providerKey: 'authz.principal.ids', values: ['11'] },
          { scopeKey: 'principal_type', providerKey: 'authz.principal.types', values: ['teacher'] },
        ] }],
      }),
    };
    const service = transactionService(source, undefined, restrictedAuthority);
    let globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    const roleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 3');
    await expect(service.setRoleDecision({ actor: { principalType: 'admin', principalId: '2' }, roleId: '3',
      resourceActionId: '4', effect: 'allow', expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion,
      reasonCode: 'test_multi_assignee_scope' })).rejects.toMatchObject({ code: 'scope_escalation' });
    expect(await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1')).toBe(globalVersion);
    expect(Number(await scalar(source, 'SELECT COUNT(*) value FROM authz_role_decisions WHERE role_id = 3 AND resource_action_id = 4'))).toBe(0);

    globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    const unassignedRoleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 5');
    await expect(service.setRoleDecision({ actor: { principalType: 'admin', principalId: '2' }, roleId: '5',
      resourceActionId: '2', effect: 'allow', expectedGlobalVersion: globalVersion, expectedRoleVersion: unassignedRoleVersion,
      reasonCode: 'test_empty_impact' })).rejects.toMatchObject({ code: 'scope_escalation' });
    expect(await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1')).toBe(globalVersion);
    expect(Number(await scalar(source, 'SELECT COUNT(*) value FROM authz_role_decisions WHERE role_id = 5 AND resource_action_id = 2'))).toBe(0);
  });

  it('blocks the 2026-to-2031 escape, versions scheduled holders, and excludes a safely cancelled future row', async () => {
    await source.query(`INSERT INTO authz_principals
      (principal_type,principal_id,primary_job_title_id,authorization_status,is_protected,authorization_version,row_version,created_at,updated_at) VALUES
      ('teacher',13,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      ('teacher',14,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      ('teacher',15,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      ('teacher',16,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
      ('teacher',17,NULL,'suspended',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
    await source.query(`INSERT INTO authz_principal_role_assignments
      (id,principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at) VALUES
      (20,'teacher',13,6,'additional',NULL,'2020-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3)),
      (21,'teacher',14,6,'additional',NULL,'2031-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3)),
      (22,'teacher',15,6,'additional',NULL,'2020-01-01','2025-12-31',NULL,NULL,1,UTC_TIMESTAMP(3)),
      (23,'teacher',16,6,'additional',NULL,'2020-01-01',NULL,'2025-12-31','historical_revoke',1,'2020-01-01'),
      (24,'teacher',17,6,'additional',NULL,'2031-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3))`);
    await source.query(`INSERT INTO authz_assignment_scope_values VALUES
      (20,1,'7'),(21,1,'9'),(22,1,'10'),(23,1,'11'),(24,1,'12')`);
    const currentOnlyAuthority: AuthorizationMutationAuthorityPort = { recompute: async () => ({ allowed: true, actorScopePlan: [{ dimensions: [
      { scopeKey: 'campus', providerKey: 'campus.ids', values: ['7'] },
      { scopeKey: 'principal_id', providerKey: 'authz.principal.ids', values: ['13'] },
      { scopeKey: 'principal_type', providerKey: 'authz.principal.types', values: ['teacher'] },
    ] }] }) };
    const restricted = transactionService(source, undefined, currentOnlyAuthority);
    let globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    let roleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 6');
    await expect(restricted.setRoleDecision({ actor: { principalType: 'admin', principalId: '2' }, roleId: '6', resourceActionId: '2',
      effect: 'allow', expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion, reasonCode: 'test_scheduled_escape' }))
      .rejects.toMatchObject({ code: 'scope_escalation' });

    const currentInitialVersion = await scalar(source, `SELECT authorization_version value FROM authz_principals
      WHERE principal_type = 'teacher' AND principal_id = 13`);
    const futureInitialVersion = await scalar(source, `SELECT authorization_version value FROM authz_principals
      WHERE principal_type = 'teacher' AND principal_id = 14`);
    const suspendedVersion = await scalar(source, `SELECT authorization_version value FROM authz_principals
      WHERE principal_type = 'teacher' AND principal_id = 17`);
    const completeAuthority: AuthorizationMutationAuthorityPort = { recompute: async () => ({ allowed: true, actorScopePlan: [
      { dimensions: [
        { scopeKey: 'campus', providerKey: 'campus.ids', values: ['7'] },
        { scopeKey: 'principal_id', providerKey: 'authz.principal.ids', values: ['13'] },
        { scopeKey: 'principal_type', providerKey: 'authz.principal.types', values: ['teacher'] },
      ] },
      { dimensions: [
        { scopeKey: 'campus', providerKey: 'campus.ids', values: ['9'] },
        { scopeKey: 'principal_id', providerKey: 'authz.principal.ids', values: ['14'] },
        { scopeKey: 'principal_type', providerKey: 'authz.principal.types', values: ['teacher'] },
      ] },
    ] }) };
    const complete = transactionService(source, undefined, completeAuthority);
    await complete.setRoleDecision({ actor: { principalType: 'admin', principalId: '2' }, roleId: '6', resourceActionId: '2',
      effect: 'allow', expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion, reasonCode: 'test_all_holders_broadening' });
    expect(await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'teacher' AND principal_id = 13`))
      .toBe(String(BigInt(currentInitialVersion) + 1n));
    expect(await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'teacher' AND principal_id = 14`))
      .toBe(String(BigInt(futureInitialVersion) + 1n));
    expect(await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'teacher' AND principal_id = 17`))
      .toBe(suspendedVersion);

    globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    roleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 6');
    await complete.setRoleDecision({ actor: { principalType: 'admin', principalId: '2' }, roleId: '6', resourceActionId: '2',
      effect: 'deny', expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion, reasonCode: 'test_all_holders_narrowing' });
    expect(await scalar(source, 'SELECT effect value FROM authz_role_decisions WHERE role_id = 6 AND resource_action_id = 2')).toBe('deny');

    globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    const futureBeforeCancel = await scalar(source, `SELECT authorization_version value FROM authz_principals
      WHERE principal_type = 'teacher' AND principal_id = 14`);
    await transactionService(source).revokeAssignment({ actor: { principalType: 'admin', principalId: '2' },
      subject: { principalType: 'teacher', principalId: '14' }, assignmentId: '21', expectedGlobalVersion: globalVersion,
      expectedPrincipalVersion: futureBeforeCancel, reasonCode: 'cancel_before_activation' });
    expect(new Date(await scalar(source, 'SELECT revoked_at value FROM authz_principal_role_assignments WHERE id = 21'))
      .getTime()).toBeLessThan(new Date('2031-01-01T00:00:00.000Z').getTime());

    globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    roleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 6');
    const currentPrincipalVersion = await scalar(source, `SELECT authorization_version value FROM authz_principals
      WHERE principal_type = 'teacher' AND principal_id = 13`);
    const futureAfterCancel = await scalar(source, `SELECT authorization_version value FROM authz_principals
      WHERE principal_type = 'teacher' AND principal_id = 14`);
    await restricted.setRoleDecision({ actor: { principalType: 'admin', principalId: '2' }, roleId: '6', resourceActionId: '2',
      effect: 'allow', expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion, reasonCode: 'test_cancelled_row_excluded' });
    expect(await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'teacher' AND principal_id = 13`))
      .toBe(String(BigInt(currentPrincipalVersion) + 1n));
    expect(await scalar(source, `SELECT authorization_version value FROM authz_principals WHERE principal_type = 'teacher' AND principal_id = 14`))
      .toBe(futureAfterCancel);
  });

  it('fails closed when more than 64 scheduled assignments would inherit a role decision', async () => {
    const holders = Array.from({ length: 65 }, (_, index) => String(1_000 + index));
    await source.query(`INSERT INTO authz_principals
      (principal_type,principal_id,primary_job_title_id,authorization_status,is_protected,authorization_version,row_version,created_at,updated_at) VALUES
      ${holders.map(() => "('teacher',?,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))").join(',')}`, holders);
    await source.query(`INSERT INTO authz_principal_role_assignments
      (id,principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at) VALUES
      ${holders.map(() => "(?,'teacher',?,7,'additional',NULL,'2031-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3))").join(',')}`,
    holders.flatMap((id) => [id, id]));
    const globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    const roleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 7');
    await expect(transactionService(source).setRoleDecision({ actor: { principalType: 'admin', principalId: '2' }, roleId: '7',
      resourceActionId: '2', effect: 'allow', expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion,
      reasonCode: 'test_scheduled_fanout' })).rejects.toMatchObject({ code: 'fanout_limit' });
  });

  it('authorizes an actual transaction through the database-backed authority snapshot', async () => {
    const authority = new DatabaseAuthorizationMutationAuthority(new AuthorizationSnapshotRepository(source));
    const service = new AuthorizationTransactionService(source, new AuthorizationAuditWriter(), authority, { evictPrincipal: async () => undefined });
    const globalVersion = await scalar(source, 'SELECT global_version value FROM authz_system_state WHERE singleton_id = 1');
    const roleVersion = await scalar(source, 'SELECT row_version value FROM authz_roles WHERE id = 3');
    await service.setRoleDecision({ actor: { principalType: 'admin', principalId: '1' }, roleId: '3', resourceActionId: '4',
      effect: 'allow', expectedGlobalVersion: globalVersion, expectedRoleVersion: roleVersion, reasonCode: 'test_real_db_authority' });
    expect(await scalar(source, 'SELECT effect value FROM authz_role_decisions WHERE role_id = 3 AND resource_action_id = 4')).toBe('allow');
  });

  it('runs the fixed runtime check through real bearer sessions for all principal types and ignores poison provenance', async () => {
    if (!app) throw new Error('Runtime authorization application was not initialized.');
    const server = app.getHttpServer();
    const principals = [
      { type: 'admin', id: '1', identifier: 'runtime-admin' },
      { type: 'teacher', id: '11', identifier: 'runtime-teacher' },
      { type: 'student', id: '1', identifier: 'runtime-student' },
    ] as const;
    const tokens = new Map<string, string>();

    for (const principal of principals) {
      const fixtureSnapshot = await new AuthorizationSnapshotRepository(source)
        .load(principal.type, principal.id, 'reports.track-financials', 'view');
      const fixtureDecision = fixtureSnapshot === null ? null : resolveAuthorization(fixtureSnapshot);
      if (fixtureDecision?.allowed !== true) {
        throw new Error(`Runtime ${principal.type} fixture denied: ${fixtureDecision?.reason ?? 'invalid_snapshot'}`);
      }
      const login = await request(server).post('/api/v1/auth/login')
        .send({ identifier: principal.identifier, password: 'nest-php-laravel-fixture', remember: false })
        .expect(201);
      expect(login.body.principal).toEqual({ type: principal.type, id: principal.id });
      tokens.set(principal.type, String(login.body.token));
      await request(server).post('/api/v1/authorization/check')
        .set({ Authorization: `Bearer ${login.body.token}` })
        .send({ resourceKey: 'reports.track-financials', actionKey: 'view' })
        .expect(200)
        .expect({ allowed: true });
    }

    expect(Number(await scalar(source, `SELECT COUNT(*) value FROM authz_legacy_permission_maps
      WHERE manifest_version = 'runtime.test.v1' AND resource_action_id <> 11`))).toBe(3);
    for (const principal of principals) {
      await source.query(`INSERT INTO authz_principal_exceptions
        (principal_type,principal_id,resource_action_id,effect,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at,updated_at)
        VALUES (?,?,11,'deny','2020-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`, [principal.type, principal.id]);
      await request(server).post('/api/v1/authorization/check')
        .set({ Authorization: `Bearer ${tokens.get(principal.type)}` })
        .send({ resourceKey: 'reports.track-financials', actionKey: 'view' })
        .expect(403)
        .expect({ allowed: false });
      await source.query(`UPDATE authz_principal_exceptions SET revoked_at = UTC_TIMESTAMP(3), revoke_reason = 'runtime_test_cleanup'
        WHERE principal_type = ? AND principal_id = ? AND resource_action_id = 11 AND revoked_at IS NULL`, [principal.type, principal.id]);
    }

    await request(server).post('/api/v1/authorization/check')
      .set({ Authorization: `Bearer ${tokens.get('admin')}` })
      .send({ resourceKey: 'reports.track-financials', actionKey: 'view', principalId: '999' })
      .expect(400);
    await request(server).post('/api/v1/authorization/check')
      .send({ resourceKey: 'reports.track-financials', actionKey: 'view' })
      .expect(401);

    await source.query('RENAME TABLE authz_resources TO authz_resources_runtime_unavailable');
    try {
      await request(server).post('/api/v1/authorization/check')
        .set({ Authorization: `Bearer ${tokens.get('admin')}` })
        .send({ resourceKey: 'reports.track-financials', actionKey: 'view' })
        .expect(503);
    } finally {
      await source.query('RENAME TABLE authz_resources_runtime_unavailable TO authz_resources');
    }
  }, 120_000);

  it('serves Phase 6 admin read APIs to authorized admins and denies other principals', async () => {
    if (!app) throw new Error('Runtime authorization application was not initialized.');
    const server = app.getHttpServer();
    const adminLogin = await request(server).post('/api/v1/auth/login')
      .send({ identifier: 'runtime-admin', password: 'nest-php-laravel-fixture', remember: false })
      .expect(201);
    const teacherLogin = await request(server).post('/api/v1/auth/login')
      .send({ identifier: 'runtime-teacher', password: 'nest-php-laravel-fixture', remember: false })
      .expect(201);
    const admin = { Authorization: `Bearer ${adminLogin.body.token}` };
    const teacher = { Authorization: `Bearer ${teacherLogin.body.token}` };

    await request(server).get('/api/v1/authorization/system-state').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.enforcementMode).toBeDefined();
        expect(body.globalVersion).toMatch(/^[1-9][0-9]*$/);
        expect(body.catalogVersion).toMatch(/^[1-9][0-9]*$/);
      });
    await request(server).get('/api/v1/authorization/catalog/resources').set(admin).expect(200)
      .expect(({ body }) => {
        expect(Array.isArray(body.items)).toBe(true);
        expect(body.items.some((item: { resourceKey: string }) => item.resourceKey === 'authorization.catalog')).toBe(true);
      });
    await request(server).get('/api/v1/authorization/job-titles').set(admin).expect(200);
    await request(server).get('/api/v1/authorization/roles/1').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.roleKey).toBe('admin.super');
        expect(Array.isArray(body.decisions)).toBe(true);
      });
    await request(server).get('/api/v1/authorization/principals/admin/1').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.principalType).toBe('admin');
        expect(body.principalId).toBe('1');
        expect(Array.isArray(body.assignments)).toBe(true);
      });
    await request(server).get('/api/v1/authorization/audit-events').set(admin).expect(200);

    await request(server).get('/api/v1/authorization/catalog/resources').set(teacher).expect(403);
    await request(server).get('/api/v1/authorization/system-state').expect(401);
    await request(server).get('/api/v1/authorization/roles/0').set(admin).expect(400);

    const globalVersion = String((await request(server).get('/api/v1/authorization/system-state').set(admin).expect(200)).body.globalVersion);
    const role = (await request(server).get('/api/v1/authorization/roles/2').set(admin).expect(200)).body;
    await request(server).post('/api/v1/authorization/commands/set-role-decision').set(teacher).send({
      roleId: '2',
      resourceActionId: '1',
      effect: 'deny',
      expectedGlobalVersion: globalVersion,
      expectedRoleVersion: role.rowVersion,
      reasonCode: 'phase6_denied_mutation',
    }).expect(403);
    const principal = (await request(server).get('/api/v1/authorization/principals/admin/1').set(admin).expect(200)).body;
    await request(server).post('/api/v1/authorization/commands/change-primary-job-title').set(admin).send({
      subjectPrincipalType: 'admin',
      subjectPrincipalId: '1',
      newJobTitleId: '1',
      expectedGlobalVersion: globalVersion,
      expectedPrincipalVersion: principal.authorizationVersion,
      reasonCode: 'phase6_self_lockout',
    }).expect(403);
    await request(server).post('/api/v1/authorization/commands/set-role-decision').set(admin).send({
      roleId: '2',
      resourceActionId: '1',
      effect: 'allow',
      expectedGlobalVersion: '999999',
      expectedRoleVersion: role.rowVersion,
      reasonCode: 'phase6_version_conflict',
    }).expect(409);

    const created = await request(server).post('/api/v1/settings/departments').set(admin)
      .send({ name: `Nest Dept ${Date.now()}` })
      .expect(201);
    expect(created.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(created.body.active).toBe(true);
    await request(server).get('/api/v1/settings/departments').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === created.body.id)).toBe(true));
    // Phase 10 CRUD list pagination: array responses stay lists; limit/page are bounded (MAX=200).
    await request(server).get('/api/v1/settings/departments?limit=1').set(admin).expect(200)
      .expect(({ body }) => {
        expect(Array.isArray(body)).toBe(true);
        expect(body.length).toBeLessThanOrEqual(1);
      });
    await request(server).get('/api/v1/settings/departments?limit=201').set(admin).expect(400);
    await request(server).post('/api/v1/settings/departments/change-active').set(admin)
      .send({ id: created.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/departments/${created.body.id}`).set(admin)
      .send({ locale: 'ar', name: `Nest Dept Updated ${Date.now()}` })
      .expect(200);
    await request(server).delete(`/api/v1/settings/departments/${created.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/departments').set(teacher).expect(403);

    const createdType = await request(server).post('/api/v1/settings/types').set(admin)
      .send({ name: `Nest Type ${Date.now()}` })
      .expect(201);
    expect(createdType.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdType.body.active).toBe(true);
    await request(server).get('/api/v1/settings/types').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdType.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/types/change-active').set(admin)
      .send({ id: createdType.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/types/${createdType.body.id}`).set(admin)
      .send({ locale: 'ar', name: `Nest Type Updated ${Date.now()}` })
      .expect(200);
    await request(server).delete(`/api/v1/settings/types/${createdType.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/types').set(teacher).expect(403);

    const stamp = Date.now();
    const createdYear = await request(server).post('/api/v1/settings/academic-years').set(admin)
      .send({ name: `Nest Year ${stamp}`, start_date: '2090-01-01', end_date: '2090-06-30' })
      .expect(201);
    expect(createdYear.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdYear.body.active).toBe(true);
    expect(createdYear.body.start_date).toBe('2090-01-01');
    expect(createdYear.body.end_date).toBe('2090-06-30');
    await request(server).get('/api/v1/settings/academic-years').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdYear.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/academic-years/change-active').set(admin)
      .send({ id: createdYear.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/academic-years/${createdYear.body.id}`).set(admin)
      .send({ locale: 'ar', name: `Nest Year Updated ${stamp}`, start_date: '2090-01-01', end_date: '2090-12-31' })
      .expect(200);
    await request(server).delete(`/api/v1/settings/academic-years/${createdYear.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/academic-years').set(teacher).expect(403);

    const createdStudyClass = await request(server).post('/api/v1/settings/study-classes').set(admin)
      .send({ name: `Nest Study Class ${Date.now()}` })
      .expect(201);
    expect(createdStudyClass.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdStudyClass.body.active).toBe(true);
    await request(server).get('/api/v1/settings/study-classes').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdStudyClass.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/study-classes/change-active').set(admin)
      .send({ id: createdStudyClass.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/study-classes/${createdStudyClass.body.id}`).set(admin)
      .send({ locale: 'ar', name: `Nest Study Class Updated ${Date.now()}` })
      .expect(200);
    await request(server).delete(`/api/v1/settings/study-classes/${createdStudyClass.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/study-classes').set(teacher).expect(403);

    const createdSubject = await request(server).post('/api/v1/settings/subjects').set(admin)
      .send({ name: `Nest Subject ${Date.now()}` })
      .expect(201);
    expect(createdSubject.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdSubject.body.active).toBe(true);
    expect(createdSubject.body.department_id).toBeNull();
    await request(server).get('/api/v1/settings/subjects').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdSubject.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/subjects/change-active').set(admin)
      .send({ id: createdSubject.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/subjects/${createdSubject.body.id}`).set(admin)
      .send({ locale: 'ar', name: `Nest Subject Updated ${Date.now()}` })
      .expect(200);
    await request(server).delete(`/api/v1/settings/subjects/${createdSubject.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/subjects').set(teacher).expect(403);

    const createdClassroom = await request(server).post('/api/v1/settings/classrooms').set(admin)
      .send({ name: `Nest Classroom ${Date.now()}` })
      .expect(201);
    expect(createdClassroom.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdClassroom.body.active).toBe(true);
    await request(server).get('/api/v1/settings/classrooms').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdClassroom.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/classrooms/change-active').set(admin)
      .send({ id: createdClassroom.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/classrooms/${createdClassroom.body.id}`).set(admin)
      .send({ locale: 'ar', name: `Nest Classroom Updated ${Date.now()}` })
      .expect(200);
    await request(server).delete(`/api/v1/settings/classrooms/${createdClassroom.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/classrooms').set(teacher).expect(403);

    const behaviorStamp = Date.now();
    const createdBehavior = await request(server).post('/api/v1/settings/behaviors').set(admin)
      .send({ name: `Nest Behavior ${behaviorStamp}`, color: `#${behaviorStamp.toString(16).slice(-6).padStart(6, '0')}` })
      .expect(201);
    expect(createdBehavior.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdBehavior.body.active).toBe(true);
    expect(createdBehavior.body.color).toMatch(/^#[0-9a-f]{6}$/);
    await request(server).get('/api/v1/settings/behaviors').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdBehavior.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/behaviors/change-active').set(admin)
      .send({ id: createdBehavior.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/behaviors/${createdBehavior.body.id}`).set(admin)
      .send({
        locale: 'ar',
        name: `Nest Behavior Updated ${behaviorStamp}`,
        color: `#${(behaviorStamp + 1).toString(16).slice(-6).padStart(6, '0')}`,
      })
      .expect(200);
    await request(server).delete(`/api/v1/settings/behaviors/${createdBehavior.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/behaviors').set(teacher).expect(403);

    const homeworkStatusStamp = Date.now();
    const createdHomeworkStatus = await request(server).post('/api/v1/settings/homework-statuses').set(admin)
      .send({ name: `Nest Homework Status ${homeworkStatusStamp}`, color: `#${homeworkStatusStamp.toString(16).slice(-6).padStart(6, '0')}` })
      .expect(201);
    expect(createdHomeworkStatus.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdHomeworkStatus.body.active).toBe(true);
    expect(createdHomeworkStatus.body.color).toMatch(/^#[0-9a-f]{6}$/);
    await request(server).get('/api/v1/settings/homework-statuses').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdHomeworkStatus.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/homework-statuses/change-active').set(admin)
      .send({ id: createdHomeworkStatus.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/homework-statuses/${createdHomeworkStatus.body.id}`).set(admin)
      .send({
        locale: 'ar',
        name: `Nest Homework Status Updated ${homeworkStatusStamp}`,
        color: `#${(homeworkStatusStamp + 1).toString(16).slice(-6).padStart(6, '0')}`,
      })
      .expect(200);
    await request(server).delete(`/api/v1/settings/homework-statuses/${createdHomeworkStatus.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/homework-statuses').set(teacher).expect(403);

    const paymentStatusStamp = Date.now();
    const createdPaymentStatus = await request(server).post('/api/v1/settings/payment-statuses').set(admin)
      .send({ name: `Nest Payment Status ${paymentStatusStamp}`, color: `#${paymentStatusStamp.toString(16).slice(-6).padStart(6, '0')}` })
      .expect(201);
    expect(createdPaymentStatus.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdPaymentStatus.body.active).toBe(true);
    expect(createdPaymentStatus.body.color).toMatch(/^#[0-9a-f]{6}$/);
    await request(server).get('/api/v1/settings/payment-statuses').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdPaymentStatus.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/payment-statuses/change-active').set(admin)
      .send({ id: createdPaymentStatus.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/payment-statuses/${createdPaymentStatus.body.id}`).set(admin)
      .send({
        locale: 'ar',
        name: `Nest Payment Status Updated ${paymentStatusStamp}`,
        color: `#${(paymentStatusStamp + 1).toString(16).slice(-6).padStart(6, '0')}`,
      })
      .expect(200);
    await request(server).delete(`/api/v1/settings/payment-statuses/${createdPaymentStatus.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/payment-statuses').set(teacher).expect(403);

    const expenseTypeStamp = Date.now();
    const createdExpenseType = await request(server).post('/api/v1/settings/expense-types').set(admin)
      .send({ name: `Nest Expense Type ${expenseTypeStamp}` })
      .expect(201);
    expect(createdExpenseType.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdExpenseType.body.active).toBe(true);
    expect(createdExpenseType.body.locale).toBe('ar');
    await request(server).get('/api/v1/settings/expense-types').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdExpenseType.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/expense-types/change-active').set(admin)
      .send({ id: createdExpenseType.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/expense-types/${createdExpenseType.body.id}`).set(admin)
      .send({ locale: 'ar', name: `Nest Expense Type Updated ${expenseTypeStamp}` })
      .expect(200);
    await request(server).delete(`/api/v1/settings/expense-types/${createdExpenseType.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/expense-types').set(teacher).expect(403);

    const gradeStamp = Date.now();
    const createdGrade = await request(server).post('/api/v1/settings/grades').set(admin)
      .send({ name: `Nest Grade ${gradeStamp}`, color: `#${gradeStamp.toString(16).slice(-6).padStart(6, '0')}` })
      .expect(201);
    expect(createdGrade.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdGrade.body.active).toBe(true);
    expect(createdGrade.body.color).toMatch(/^#[0-9a-f]{6}$/);
    expect(createdGrade.body.locale).toBe('ar');
    await request(server).get('/api/v1/settings/grades').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdGrade.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/grades/change-active').set(admin)
      .send({ id: createdGrade.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/grades/${createdGrade.body.id}`).set(admin)
      .send({
        locale: 'ar',
        name: `Nest Grade Updated ${gradeStamp}`,
        color: `#${(gradeStamp + 1).toString(16).slice(-6).padStart(6, '0')}`,
      })
      .expect(200);
    await request(server).delete(`/api/v1/settings/grades/${createdGrade.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/grades').set(teacher).expect(403);

    const dailyStudyStamp = Date.now();
    const createdDailyStudy = await request(server).post('/api/v1/settings/daily-studies').set(admin)
      .send({ name: `Nest Daily Study ${dailyStudyStamp}`, color: `#${dailyStudyStamp.toString(16).slice(-6).padStart(6, '0')}` })
      .expect(201);
    expect(createdDailyStudy.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdDailyStudy.body.active).toBe(true);
    expect(createdDailyStudy.body.color).toMatch(/^#[0-9a-f]{6}$/);
    expect(createdDailyStudy.body.locale).toBe('ar');
    await request(server).get('/api/v1/settings/daily-studies').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdDailyStudy.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/daily-studies/change-active').set(admin)
      .send({ id: createdDailyStudy.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/settings/daily-studies/${createdDailyStudy.body.id}`).set(admin)
      .send({
        locale: 'ar',
        name: `Nest Daily Study Updated ${dailyStudyStamp}`,
        color: `#${(dailyStudyStamp + 1).toString(16).slice(-6).padStart(6, '0')}`,
      })
      .expect(200);
    await request(server).delete(`/api/v1/settings/daily-studies/${createdDailyStudy.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/daily-studies').set(teacher).expect(403);

    const subjectForGradesStamp = Date.now();
    const subjectForGrades = await request(server).post('/api/v1/settings/subjects').set(admin)
      .send({ name: `Nest Subject For Grades ${subjectForGradesStamp}` })
      .expect(201);
    const subjectGradeStamp = Date.now();
    const createdSubjectGrade = await request(server).post('/api/v1/settings/subject-grades').set(admin)
      .send({
        subject_id: subjectForGrades.body.id,
        final_grade: 100,
        grading_type: 'percentage',
        bands: [
          { name: `Nest Band A ${subjectGradeStamp}`, color: '#00aa00', min_value: 0, max_value: 49 },
          { name: `Nest Band B ${subjectGradeStamp}`, color: '#0000aa', min_value: 50, max_value: 100 },
        ],
      })
      .expect(201);
    expect(createdSubjectGrade.body.id).toBe(subjectForGrades.body.id);
    expect(createdSubjectGrade.body.subject_id).toBe(subjectForGrades.body.id);
    expect(createdSubjectGrade.body.final_grade).toBe(100);
    expect(createdSubjectGrade.body.grading_type).toBe('percentage');
    expect(createdSubjectGrade.body.locale).toBe('ar');
    expect(createdSubjectGrade.body.bands).toHaveLength(2);
    expect(createdSubjectGrade.body.bands[0].locale).toBe('ar');
    await request(server).get('/api/v1/settings/subject-grades').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdSubjectGrade.body.id)).toBe(true));
    await request(server).put(`/api/v1/settings/subject-grades/${createdSubjectGrade.body.id}`).set(admin)
      .send({
        subject_id: subjectForGrades.body.id,
        final_grade: 50,
        grading_type: 'absolute',
        bands: [
          { name: `Nest Band Updated ${subjectGradeStamp}`, color: '#aa0000', min_value: 0, max_value: 50 },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.final_grade).toBe(50);
        expect(body.grading_type).toBe('absolute');
        expect(body.bands).toHaveLength(1);
      });
    await request(server).delete(`/api/v1/settings/subject-grades/${createdSubjectGrade.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/subject-grades').set(teacher).expect(403);
    await request(server).delete(`/api/v1/settings/subjects/${subjectForGrades.body.id}`).set(admin).expect(204);

    const totalGradeSettingStamp = Date.now();
    const gradeForTotalA = await request(server).post('/api/v1/settings/grades').set(admin)
      .send({
        name: `Nest Total Grade Setting A ${totalGradeSettingStamp}`,
        color: `#${totalGradeSettingStamp.toString(16).slice(-6).padStart(6, '0')}`,
      })
      .expect(201);
    const gradeForTotalB = await request(server).post('/api/v1/settings/grades').set(admin)
      .send({
        name: `Nest Total Grade Setting B ${totalGradeSettingStamp}`,
        color: `#${(totalGradeSettingStamp + 1).toString(16).slice(-6).padStart(6, '0')}`,
      })
      .expect(201);
    const createdTotalGrade = await request(server).post('/api/v1/settings/total-grades').set(admin)
      .send({
        final_grade: 100,
        grading_type: 'percentage',
        ratings: [
          { grade_settings_id: gradeForTotalA.body.id, min_value: 0, max_value: 49.5 },
          { grade_settings_id: gradeForTotalB.body.id, min_value: 50, max_value: 100 },
        ],
      })
      .expect(201);
    expect(createdTotalGrade.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdTotalGrade.body.final_grade).toBe(100);
    expect(createdTotalGrade.body.grading_type).toBe('percentage');
    expect(createdTotalGrade.body.locale).toBe('ar');
    expect(createdTotalGrade.body.ratings).toHaveLength(2);
    expect(createdTotalGrade.body.ratings[0].grade_settings_id).toMatch(/^[1-9][0-9]*$/);
    expect(createdTotalGrade.body.ratings[0].locale).toBe('ar');
    await request(server).get('/api/v1/settings/total-grades').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdTotalGrade.body.id)).toBe(true));
    await request(server).put(`/api/v1/settings/total-grades/${createdTotalGrade.body.id}`).set(admin)
      .send({
        final_grade: 50,
        grading_type: 'absolute',
        ratings: [
          { grade_settings_id: gradeForTotalA.body.id, min_value: 0, max_value: 50 },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.final_grade).toBe(50);
        expect(body.grading_type).toBe('absolute');
        expect(body.ratings).toHaveLength(1);
        expect(body.ratings[0].grade_settings_id).toBe(gradeForTotalA.body.id);
      });
    await request(server).delete(`/api/v1/settings/total-grades/${createdTotalGrade.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/total-grades').set(teacher).expect(403);
    await request(server).delete(`/api/v1/settings/grades/${gradeForTotalA.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/grades/${gradeForTotalB.body.id}`).set(admin).expect(204);

    // Phase 7.1 languages: CRUD + change-active/rtl + default guards (binary image deferred)
    const languageStamp = Date.now();
    await source.query(
      `INSERT INTO languages (code, image, rtl, active, \`default\`, created_at, updated_at)
       VALUES ('ar', 'languages/lang-ar.png', 1, 1, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE active = 1, deleted_at = NULL, \`default\` = 1, rtl = 1`,
    );
    const arLanguageRows = await source.query(
      `SELECT id FROM languages WHERE code = 'ar' AND deleted_at IS NULL LIMIT 1`,
    ) as Array<{ id: string }>;
    const arLanguageId = String(arLanguageRows[0].id);
    const arTranslation = await source.query(
      `SELECT id FROM language_translations WHERE language_id = ? AND locale = 'ar' LIMIT 1`,
      [arLanguageId],
    ) as Array<{ id: string }>;
    if (arTranslation.length === 0) {
      await source.query(
        `INSERT INTO language_translations (language_id, locale, name, created_at, updated_at)
         VALUES (?, 'ar', 'العربية', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [arLanguageId],
      );
    }
    const createdLanguage = await request(server).post('/api/v1/settings/languages').set(admin)
      .send({
        code: 'de',
        name: `Nest Language ${languageStamp}`,
        default: false,
        rtl: false,
        image: 'languages/nest-e2e-de.png',
      })
      .expect(201);
    expect(createdLanguage.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdLanguage.body.code).toBe('de');
    expect(createdLanguage.body.active).toBe(true);
    expect(createdLanguage.body.default).toBe(false);
    expect(createdLanguage.body.rtl).toBe(false);
    expect(createdLanguage.body.image).toBe('languages/nest-e2e-de.png');
    await request(server).get('/api/v1/settings/languages').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdLanguage.body.id)).toBe(true));
    await request(server).post('/api/v1/settings/languages/change-rtl').set(admin)
      .send({ id: createdLanguage.body.id, value: 'true' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).post('/api/v1/settings/languages/change-active').set(admin)
      .send({ id: createdLanguage.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).post('/api/v1/settings/languages/change-active').set(admin)
      .send({ id: arLanguageId, value: 'false' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.type).toBe('error');
        expect(String(body.text)).toMatch(/default|current/i);
      });
    await request(server).put(`/api/v1/settings/languages/${createdLanguage.body.id}`).set(admin)
      .send({
        locale: 'ar',
        name: `Nest Language Updated ${languageStamp}`,
        default: false,
        rtl: true,
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.name).toBe(`Nest Language Updated ${languageStamp}`);
        expect(body.rtl).toBe(true);
      });
    await request(server).delete(`/api/v1/settings/languages/${arLanguageId}`).set(admin).expect(409);
    await request(server).delete(`/api/v1/settings/languages/${createdLanguage.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/settings/languages').set(teacher).expect(403);

    // Phase 7.1 general settings: GET + PATCH/PUT (secrets write-only / never returned)
    await source.query(
      `INSERT INTO settings (\`key\`, type, created_at, updated_at)
       VALUES ('site_name', 'text', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE type = 'text'`,
    );
    const siteNameRows = await source.query(
      `SELECT id FROM settings WHERE \`key\` = 'site_name' LIMIT 1`,
    ) as Array<{ id: string }>;
    const siteNameId = String(siteNameRows[0].id);
    await source.query(
      `DELETE FROM setting_translations WHERE setting_id = ?`,
      [siteNameId],
    );
    await source.query(
      `INSERT INTO setting_translations (setting_id, locale, value, created_at, updated_at)
       VALUES (?, 'ar', 'Nest Site AR', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [siteNameId],
    );
    await source.query(
      `INSERT INTO settings (\`key\`, type, created_at, updated_at)
       VALUES ('smtp_settings', 'json', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE type = 'json'`,
    );
    const smtpRows = await source.query(
      `SELECT id FROM settings WHERE \`key\` = 'smtp_settings' LIMIT 1`,
    ) as Array<{ id: string }>;
    const smtpId = String(smtpRows[0].id);
    await source.query(`DELETE FROM setting_translations WHERE setting_id = ?`, [smtpId]);
    await source.query(
      `INSERT INTO setting_translations (setting_id, locale, value, created_at, updated_at)
       VALUES (?, 'ar', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [smtpId, JSON.stringify({
        mail_host: 'smtp.example.test',
        mail_port: '587',
        mail_useremail: 'noreply@example.test',
        mail_encryption: 'tls',
        mail_password: 'do-not-leak-this-password',
      })],
    );
    await source.query(
      `INSERT INTO settings (\`key\`, type, created_at, updated_at)
       VALUES ('firebase_settings', 'json', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE type = 'json'`,
    );
    const firebaseRows = await source.query(
      `SELECT id FROM settings WHERE \`key\` = 'firebase_settings' LIMIT 1`,
    ) as Array<{ id: string }>;
    const firebaseId = String(firebaseRows[0].id);
    await source.query(`DELETE FROM setting_translations WHERE setting_id = ?`, [firebaseId]);
    await source.query(
      `INSERT INTO setting_translations (setting_id, locale, value, created_at, updated_at)
       VALUES (?, 'ar', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [firebaseId, JSON.stringify({
        api_key: 'AIza-do-not-leak',
        project_id: 'nest-e2e',
        sender_id: '999',
        app_id: '1:999:web:abc',
      })],
    );
    const generalSettings = await request(server).get('/api/v1/settings/general').set(admin).expect(200);
    expect(generalSettings.body.site.site_name).toBe('Nest Site AR');
    expect(generalSettings.body.smtp.mail_host).toBe('smtp.example.test');
    expect(generalSettings.body.smtp.mail_password_configured).toBe(true);
    expect(generalSettings.body.firebase.project_id).toBe('nest-e2e');
    expect(generalSettings.body.firebase.api_key_configured).toBe(true);
    expect(JSON.stringify(generalSettings.body)).not.toContain('do-not-leak-this-password');
    expect(JSON.stringify(generalSettings.body)).not.toContain('AIza-do-not-leak');
    expect(generalSettings.body.smtp).not.toHaveProperty('mail_password');
    expect(generalSettings.body.firebase).not.toHaveProperty('api_key');
    await request(server).get('/api/v1/settings/general').set(teacher).expect(403);

    await request(server).put('/api/v1/settings/general').set(admin)
      .send({
        locale: 'ar',
        smtp: {
          mail_host: 'smtp.updated.test',
          mail_port: '465',
          mail_useremail: 'ops@example.test',
          mail_encryption: 'ssl',
          mail_password: 'plaintext-must-not-persist',
        },
      })
      .expect(400);

    const updatedGeneral = await request(server).put('/api/v1/settings/general').set(admin)
      .send({
        locale: 'ar',
        site_name: 'Nest Site Updated',
        site_description: 'Updated description',
        site_keywords: 'nest, e2e',
        site_logo: 'logo/nest-e2e.png',
        smtp: {
          mail_host: 'smtp.updated.test',
          mail_port: '465',
          mail_useremail: 'ops@example.test',
          mail_encryption: 'ssl',
        },
        firebase: {
          project_id: 'nest-e2e-updated',
          sender_id: '1001',
          app_id: '1:1001:web:xyz',
          api_key: 'AIza-write-only-firebase',
        },
      })
      .expect(200);
    expect(updatedGeneral.body.site.site_name).toBe('Nest Site Updated');
    expect(updatedGeneral.body.site.site_logo).toBe('logo/nest-e2e.png');
    expect(updatedGeneral.body.smtp.mail_host).toBe('smtp.updated.test');
    expect(updatedGeneral.body.smtp.mail_encryption).toBe('ssl');
    expect(updatedGeneral.body.smtp.mail_password_configured).toBe(true);
    expect(updatedGeneral.body.firebase.project_id).toBe('nest-e2e-updated');
    expect(updatedGeneral.body.firebase.api_key_configured).toBe(true);
    expect(JSON.stringify(updatedGeneral.body)).not.toContain('do-not-leak-this-password');
    expect(JSON.stringify(updatedGeneral.body)).not.toContain('plaintext-must-not-persist');
    expect(JSON.stringify(updatedGeneral.body)).not.toContain('AIza-write-only-firebase');
    expect(updatedGeneral.body.smtp).not.toHaveProperty('mail_password');
    expect(updatedGeneral.body.firebase).not.toHaveProperty('api_key');

    const patchedSmtpKeepSecret = await request(server).patch('/api/v1/settings/general').set(admin)
      .send({
        locale: 'ar',
        smtp: {
          mail_host: 'smtp.kept-secret.test',
          mail_port: '587',
          mail_useremail: 'ops@example.test',
          mail_encryption: 'tls',
        },
      })
      .expect(200);
    expect(patchedSmtpKeepSecret.body.smtp.mail_host).toBe('smtp.kept-secret.test');
    expect(patchedSmtpKeepSecret.body.smtp.mail_password_configured).toBe(true);
    expect(JSON.stringify(patchedSmtpKeepSecret.body)).not.toContain('do-not-leak-this-password');
    await request(server).put('/api/v1/settings/general').set(teacher)
      .send({
        locale: 'ar',
        site_name: 'Denied',
        site_description: 'Denied',
        site_keywords: 'denied',
      })
      .expect(403);

    const teacherStamp = Date.now();
    await source.query(
      `INSERT INTO roles (id,name,guard_name,created_at,updated_at) VALUES (900,'Teacher','teacher',UTC_TIMESTAMP(),UTC_TIMESTAMP())`,
    );
    const createdTeacher = await request(server).post('/api/v1/people/teachers').set(admin)
      .send({
        name: `Nest Teacher ${teacherStamp}`,
        user_name: `nest_teacher_${teacherStamp}`,
        phone: '01099887766',
        whatsapp: '01099887767',
        employment_type: 'full_time',
        role: 'Teacher',
        salary: 1500,
        image: 'teachers/nest-e2e.png',
      })
      .expect(201);
    expect(createdTeacher.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdTeacher.body.active).toBe(true);
    expect(createdTeacher.body.role).toBe('Teacher');
    expect(createdTeacher.body.image).toBe('teachers/nest-e2e.png');
    expect(createdTeacher.body.code).toMatch(/^TCH/);
    await request(server).get('/api/v1/people/teachers').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdTeacher.body.id)).toBe(true));
    await request(server).get(`/api/v1/people/teachers/${createdTeacher.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.user_name).toBe(`nest_teacher_${teacherStamp}`);
        expect(body.employment_type).toBe('full_time');
      });
    await request(server).post('/api/v1/people/teachers/change-active').set(admin)
      .send({ id: createdTeacher.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/people/teachers/${createdTeacher.body.id}`).set(admin)
      .send({
        name: `Nest Teacher Updated ${teacherStamp}`,
        user_name: `nest_teacher_${teacherStamp}`,
        phone: '01099887766',
        whatsapp: '01099887767',
        employment_type: 'part_time',
        role: 'Teacher',
        salary: 2000,
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.name).toBe(`Nest Teacher Updated ${teacherStamp}`);
        expect(body.employment_type).toBe('part_time');
      });
    await request(server).delete(`/api/v1/people/teachers/${createdTeacher.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/people/teachers').set(teacher).expect(403);

    const studentStamp = Date.now();
    const studentType = await request(server).post('/api/v1/settings/types').set(admin)
      .send({ name: `Student Type ${studentStamp}` })
      .expect(201);
    await source.query(
      `INSERT INTO payment_statuses (id, active, color, created_at, updated_at)
       VALUES (1, 1, '#e2estu1', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE active = 1, deleted_at = NULL, color = VALUES(color)`,
    );
    const existingPaymentTranslation = await source.query(
      `SELECT id FROM payment_status_translations WHERE payment_status_id = 1 AND locale = 'ar' LIMIT 1`,
    ) as Array<{ id: string }>;
    if (existingPaymentTranslation.length === 0) {
      await source.query(
        `INSERT INTO payment_status_translations (payment_status_id, locale, name, created_at, updated_at)
         VALUES (1, 'ar', 'E2E Paid', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      );
    }
    const studentYear = await request(server).post('/api/v1/settings/academic-years').set(admin)
      .send({
        name: `Student Year ${studentStamp}`,
        start_date: '2091-01-01',
        end_date: '2091-12-31',
      })
      .expect(201);
    const groupInsert = await source.query(
      `INSERT INTO \`groups\` (study_class_id, classroom_id, academic_year_id, active, payment_student, student_number, session_number, created_at, updated_at)
       VALUES (NULL, NULL, ?, 1, 0.00, 30, 10, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [studentYear.body.id],
    ) as { insertId: number };
    const groupId = String(groupInsert.insertId);
    await source.query(
      `INSERT INTO roles (id,name,guard_name,created_at,updated_at) VALUES (901,'Student','student',UTC_TIMESTAMP(),UTC_TIMESTAMP())`,
    );
    const createdStudent = await request(server).post('/api/v1/people/students').set(admin)
      .send({
        name: `Nest Student ${studentStamp}`,
        phone: '01011223344',
        whatsapp: '01011223345',
        type_id: studentType.body.id,
        role: 'Student',
        group_ids: [groupId],
        payment_status_id: '1',
        image: 'students/nest-e2e.png',
      })
      .expect(201);
    expect(createdStudent.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdStudent.body.active).toBe(true);
    expect(createdStudent.body.role).toBe('Student');
    expect(createdStudent.body.image).toBe('students/nest-e2e.png');
    expect(createdStudent.body.code).toMatch(/^STU/);
    expect(createdStudent.body.type_id).toBe(studentType.body.id);
    expect(createdStudent.body.payment_status_id).toBe('1');
    expect(createdStudent.body.group_ids).toEqual([groupId]);
    await request(server).get('/api/v1/people/students').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdStudent.body.id)).toBe(true));
    await request(server).get(`/api/v1/people/students/${createdStudent.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.user_name).toMatch(/^nest_student_/);
        expect(body.type_id).toBe(studentType.body.id);
      });
    await request(server).post('/api/v1/people/students/change-active').set(admin)
      .send({ id: createdStudent.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/people/students/${createdStudent.body.id}`).set(admin)
      .send({
        name: `Nest Student Updated ${studentStamp}`,
        phone: '01011223344',
        whatsapp: '01011223345',
        type_id: studentType.body.id,
        role: 'Student',
        group_ids: [groupId],
        payment_status_id: '1',
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.name).toBe(`Nest Student Updated ${studentStamp}`);
        expect(body.group_ids).toEqual([groupId]);
      });
    await request(server).delete(`/api/v1/people/students/${createdStudent.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/people/students').set(teacher).expect(403);
    await request(server).delete(`/api/v1/settings/types/${studentType.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/academic-years/${studentYear.body.id}`).set(admin).expect(204);

    const adminStamp = Date.now();
    await source.query(
      `INSERT INTO roles (id,name,guard_name,created_at,updated_at) VALUES (902,'Employee','admin',UTC_TIMESTAMP(),UTC_TIMESTAMP())`,
    );
    const createdAdmin = await request(server).post('/api/v1/people/admins').set(admin)
      .send({
        name: `Nest Admin ${adminStamp}`,
        user_name: `nest_admin_${adminStamp}`,
        phone: '01055667788',
        role: 'Employee',
        password: '123456789',
        password_confirmation: '123456789',
        image: 'admins/nest-e2e.png',
      })
      .expect(201);
    expect(createdAdmin.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdAdmin.body.active).toBe(true);
    expect(createdAdmin.body.role).toBe('Employee');
    expect(createdAdmin.body.image).toBe('admins/nest-e2e.png');
    expect(createdAdmin.body.code).toMatch(/^ADM/);
    await request(server).get('/api/v1/people/admins').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdAdmin.body.id)).toBe(true));
    await request(server).get(`/api/v1/people/admins/${createdAdmin.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.user_name).toBe(`nest_admin_${adminStamp}`);
        expect(body.phone).toBe('01055667788');
      });
    await request(server).post('/api/v1/people/admins/change-active').set(admin)
      .send({ id: createdAdmin.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).post('/api/v1/people/admins/change-active').set(admin)
      .send({ id: '1', value: 'false' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.type).toBe('error');
        expect(body.text).toBe('You cannot deactivate your own account.');
      });
    await request(server).put(`/api/v1/people/admins/${createdAdmin.body.id}`).set(admin)
      .send({
        name: `Nest Admin Updated ${adminStamp}`,
        user_name: `nest_admin_${adminStamp}`,
        phone: '01055667788',
        role: 'Employee',
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.name).toBe(`Nest Admin Updated ${adminStamp}`);
        expect(body.role).toBe('Employee');
      });
    await request(server).delete('/api/v1/people/admins/1').set(admin).expect(409);
    await request(server).delete(`/api/v1/people/admins/${createdAdmin.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/people/admins').set(teacher).expect(403);

    const groupStamp = Date.now();
    const groupYear = await request(server).post('/api/v1/settings/academic-years').set(admin)
      .send({
        name: `Group Year ${groupStamp}`,
        start_date: '2092-01-01',
        end_date: '2092-12-31',
      })
      .expect(201);
    const groupStudyClass = await request(server).post('/api/v1/settings/study-classes').set(admin)
      .send({ name: `Group Class ${groupStamp}` })
      .expect(201);
    const groupClassroom = await request(server).post('/api/v1/settings/classrooms').set(admin)
      .send({ name: `Group Room ${groupStamp}` })
      .expect(201);
    const groupSubject = await request(server).post('/api/v1/settings/subjects').set(admin)
      .send({ name: `Group Subject ${groupStamp}` })
      .expect(201);
    const groupTeacher = await request(server).post('/api/v1/people/teachers').set(admin)
      .send({
        name: `Group Teacher ${groupStamp}`,
        user_name: `group_teacher_${groupStamp}`,
        phone: '01033445566',
        whatsapp: '01033445567',
        employment_type: 'full_time',
        role: 'Teacher',
        salary: 1200,
      })
      .expect(201);
    const createdGroup = await request(server).post('/api/v1/groups/groups').set(admin)
      .send({
        name: `Nest Group ${groupStamp}`,
        academic_year_id: groupYear.body.id,
        study_class_id: groupStudyClass.body.id,
        classroom_id: groupClassroom.body.id,
        subject_ids: [groupSubject.body.id],
        teacher_ids: [groupTeacher.body.id],
        payment_student: 150.5,
        student_number: 25,
      })
      .expect(201);
    expect(createdGroup.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdGroup.body.active).toBe(true);
    expect(createdGroup.body.name).toBe(`Nest Group ${groupStamp}`);
    expect(createdGroup.body.academic_year_id).toBe(groupYear.body.id);
    expect(createdGroup.body.subject_ids).toEqual([groupSubject.body.id]);
    expect(createdGroup.body.teacher_ids).toEqual([groupTeacher.body.id]);
    expect(createdGroup.body.payment_student).toBe(150.5);
    expect(createdGroup.body.student_number).toBe(25);
    expect(createdGroup.body.remain).toBe(25);
    await request(server).get('/api/v1/groups/groups').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdGroup.body.id)).toBe(true));
    await request(server).get(`/api/v1/groups/groups/${createdGroup.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.study_class_id).toBe(groupStudyClass.body.id);
        expect(body.classroom_id).toBe(groupClassroom.body.id);
      });
    await request(server).post('/api/v1/groups/groups/change-active').set(admin)
      .send({ id: createdGroup.body.id, value: 'false' })
      .expect(200)
      .expect(({ body }) => expect(body.type).toBe('success'));
    await request(server).put(`/api/v1/groups/groups/${createdGroup.body.id}`).set(admin)
      .send({
        locale: 'ar',
        name: `Nest Group Updated ${groupStamp}`,
        academic_year_id: groupYear.body.id,
        study_class_id: groupStudyClass.body.id,
        classroom_id: groupClassroom.body.id,
        subject_ids: [groupSubject.body.id],
        teacher_ids: [groupTeacher.body.id],
        payment_student: 200,
        student_number: 30,
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.name).toBe(`Nest Group Updated ${groupStamp}`);
        expect(body.payment_student).toBe(200);
        expect(body.student_number).toBe(30);
        expect(body.active).toBe(false);
      });
    await request(server).delete(`/api/v1/groups/groups/${createdGroup.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/groups/groups').set(teacher).expect(403);
    await request(server).delete(`/api/v1/people/teachers/${groupTeacher.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/subjects/${groupSubject.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/classrooms/${groupClassroom.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/study-classes/${groupStudyClass.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/academic-years/${groupYear.body.id}`).set(admin).expect(204);

    const enrollmentStamp = Date.now();
    const enrollmentYear = await request(server).post('/api/v1/settings/academic-years').set(admin)
      .send({
        name: `Enrollment Year ${enrollmentStamp}`,
        start_date: '2026-01-01',
        end_date: '2026-12-31',
      })
      .expect(201);
    const enrollmentStudyClass = await request(server).post('/api/v1/settings/study-classes').set(admin)
      .send({ name: `Enrollment Class ${enrollmentStamp}` })
      .expect(201);
    const enrollmentClassroom = await request(server).post('/api/v1/settings/classrooms').set(admin)
      .send({ name: `Enrollment Room ${enrollmentStamp}` })
      .expect(201);
    const enrollmentSubject = await request(server).post('/api/v1/settings/subjects').set(admin)
      .send({ name: `Enrollment Subject ${enrollmentStamp}` })
      .expect(201);
    const enrollmentTeacher = await request(server).post('/api/v1/people/teachers').set(admin)
      .send({
        name: `Enrollment Teacher ${enrollmentStamp}`,
        user_name: `enroll_teacher_${enrollmentStamp}`,
        phone: '01044556677',
        whatsapp: '01044556678',
        employment_type: 'full_time',
        role: 'Teacher',
        salary: 1100,
      })
      .expect(201);
    const enrollmentGroup = await request(server).post('/api/v1/groups/groups').set(admin)
      .send({
        name: `Enrollment Group ${enrollmentStamp}`,
        academic_year_id: enrollmentYear.body.id,
        study_class_id: enrollmentStudyClass.body.id,
        classroom_id: enrollmentClassroom.body.id,
        subject_ids: [enrollmentSubject.body.id],
        teacher_ids: [enrollmentTeacher.body.id],
        payment_student: 100,
        student_number: 10,
      })
      .expect(201);
    const passwordHash = '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi';
    const studentA = await source.query(
      `INSERT INTO students (name, code, user_name, password, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`Enroll Student A ${enrollmentStamp}`, `ESA${enrollmentStamp}`, `esa_${enrollmentStamp}`, passwordHash],
    ) as { insertId: number };
    const studentB = await source.query(
      `INSERT INTO students (name, code, user_name, password, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`Enroll Student B ${enrollmentStamp}`, `ESB${enrollmentStamp}`, `esb_${enrollmentStamp}`, passwordHash],
    ) as { insertId: number };
    const studentAId = String(studentA.insertId);
    const studentBId = String(studentB.insertId);

    const createdEnrollment = await request(server).post('/api/v1/groups/student-groups').set(admin)
      .send({
        group_id: enrollmentGroup.body.id,
        academic_year_id: enrollmentYear.body.id,
        student_ids: [studentAId],
      })
      .expect(201);
    expect(createdEnrollment.body.id).toBe(enrollmentGroup.body.id);
    expect(createdEnrollment.body.student_ids).toEqual([studentAId]);
    expect(createdEnrollment.body.student_group_count).toBe(1);
    expect(createdEnrollment.body.remain).toBe(9);
    expect(createdEnrollment.body.students).toEqual([
      expect.objectContaining({ id: studentAId, code: `ESA${enrollmentStamp}` }),
    ]);
    await request(server).get('/api/v1/groups/student-groups').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === enrollmentGroup.body.id)).toBe(true));
    await request(server).get(`/api/v1/groups/student-groups/${enrollmentGroup.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.academic_year_id).toBe(enrollmentYear.body.id);
        expect(body.student_ids).toEqual([studentAId]);
      });
    await request(server).put(`/api/v1/groups/student-groups/${enrollmentGroup.body.id}`).set(admin)
      .send({
        academic_year_id: enrollmentYear.body.id,
        student_ids: [studentAId, studentBId],
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.student_group_count).toBe(2);
        expect(body.student_ids.sort()).toEqual([studentAId, studentBId].sort());
        expect(body.remain).toBe(8);
      });
    await request(server).delete(`/api/v1/groups/student-groups/${enrollmentGroup.body.id}`).set(admin).expect(204);
    await request(server).get(`/api/v1/groups/student-groups/${enrollmentGroup.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.student_ids).toEqual([]);
        expect(body.student_group_count).toBe(0);
      });
    await request(server).get('/api/v1/groups/student-groups').set(teacher).expect(403);
    await request(server).delete(`/api/v1/groups/groups/${enrollmentGroup.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/people/teachers/${enrollmentTeacher.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/subjects/${enrollmentSubject.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/classrooms/${enrollmentClassroom.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/study-classes/${enrollmentStudyClass.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/academic-years/${enrollmentYear.body.id}`).set(admin).expect(204);

    const scheduleStamp = Date.now();
    const scheduleYear = await request(server).post('/api/v1/settings/academic-years').set(admin)
      .send({
        name: `Schedule Year ${scheduleStamp}`,
        start_date: '2093-01-01',
        end_date: '2093-12-31',
      })
      .expect(201);
    const scheduleStudyClass = await request(server).post('/api/v1/settings/study-classes').set(admin)
      .send({ name: `Schedule Class ${scheduleStamp}` })
      .expect(201);
    const scheduleClassroom = await request(server).post('/api/v1/settings/classrooms').set(admin)
      .send({ name: `Schedule Room ${scheduleStamp}` })
      .expect(201);
    const scheduleSubject = await request(server).post('/api/v1/settings/subjects').set(admin)
      .send({ name: `Schedule Subject ${scheduleStamp}` })
      .expect(201);
    const scheduleTeacher = await request(server).post('/api/v1/people/teachers').set(admin)
      .send({
        name: `Schedule Teacher ${scheduleStamp}`,
        user_name: `sched_teacher_${scheduleStamp}`,
        phone: `015${String(scheduleStamp).slice(-8)}`,
        whatsapp: `016${String(scheduleStamp).slice(-8)}`,
        employment_type: 'full_time',
        role: 'Teacher',
        salary: 1300,
      })
      .expect(201);
    const scheduleGroup = await request(server).post('/api/v1/groups/groups').set(admin)
      .send({
        name: `Schedule Group ${scheduleStamp}`,
        academic_year_id: scheduleYear.body.id,
        study_class_id: scheduleStudyClass.body.id,
        classroom_id: scheduleClassroom.body.id,
        subject_ids: [scheduleSubject.body.id],
        teacher_ids: [scheduleTeacher.body.id],
        payment_student: 120,
        student_number: 15,
      })
      .expect(201);

    const createdSchedule = await request(server).post('/api/v1/groups/group-schedules').set(admin)
      .send({
        group_id: scheduleGroup.body.id,
        subject_id: scheduleSubject.body.id,
        time_slots: [
          { day_of_week: 1, start_time: '10:00', end_time: '12:00' },
          { day_of_week: 3, start_time: '14:00', end_time: '16:00' },
        ],
      })
      .expect(201);
    expect(createdSchedule.body.group_id).toBe(scheduleGroup.body.id);
    expect(createdSchedule.body.subject_id).toBe(scheduleSubject.body.id);
    expect(createdSchedule.body.time_slots).toHaveLength(2);
    expect(createdSchedule.body.time_slots[0]).toEqual(expect.objectContaining({
      day_of_week: 1,
      start_time: '10:00',
      end_time: '12:00',
    }));
    await request(server).get('/api/v1/groups/group-schedules').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { group_id: string; subject_id: string }) =>
        item.group_id === scheduleGroup.body.id && item.subject_id === scheduleSubject.body.id)).toBe(true));
    await request(server).get(`/api/v1/groups/group-schedules/${scheduleGroup.body.id}/${scheduleSubject.body.id}`)
      .set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.time_slots).toHaveLength(2);
      });
    await request(server).put(`/api/v1/groups/group-schedules/${scheduleGroup.body.id}/${scheduleSubject.body.id}`)
      .set(admin)
      .send({
        group_id: scheduleGroup.body.id,
        subject_id: scheduleSubject.body.id,
        time_slots: [
          { day_of_week: 2, start_time: '09:00', end_time: '11:00' },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.time_slots).toHaveLength(1);
        expect(body.time_slots[0]).toEqual(expect.objectContaining({
          day_of_week: 2,
          start_time: '09:00',
          end_time: '11:00',
        }));
      });
    await request(server).delete(`/api/v1/groups/group-schedules/${scheduleGroup.body.id}/${scheduleSubject.body.id}`)
      .set(admin).expect(204);
    await request(server).get(`/api/v1/groups/group-schedules/${scheduleGroup.body.id}/${scheduleSubject.body.id}`)
      .set(admin).expect(404);
    await request(server).get('/api/v1/groups/group-schedules').set(teacher).expect(403);
    await request(server).delete(`/api/v1/groups/groups/${scheduleGroup.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/people/teachers/${scheduleTeacher.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/subjects/${scheduleSubject.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/classrooms/${scheduleClassroom.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/study-classes/${scheduleStudyClass.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/academic-years/${scheduleYear.body.id}`).set(admin).expect(204);

    const sessionStamp = Date.now();
    // Session create looks up group_teacher_subjects via getCurrentAcademicYear() (CURDATE()).
    const sessionYear = await request(server).post('/api/v1/settings/academic-years').set(admin)
      .send({
        name: `Session Year ${sessionStamp}`,
        start_date: '2026-01-01',
        end_date: '2026-12-31',
      })
      .expect(201);
    const sessionStudyClass = await request(server).post('/api/v1/settings/study-classes').set(admin)
      .send({ name: `Session Class ${sessionStamp}` })
      .expect(201);
    const sessionClassroom = await request(server).post('/api/v1/settings/classrooms').set(admin)
      .send({ name: `Session Room ${sessionStamp}` })
      .expect(201);
    const sessionSubject = await request(server).post('/api/v1/settings/subjects').set(admin)
      .send({ name: `Session Subject ${sessionStamp}` })
      .expect(201);
    const sessionTeacher = await request(server).post('/api/v1/people/teachers').set(admin)
      .send({
        name: `Session Teacher ${sessionStamp}`,
        user_name: `sess_teacher_${sessionStamp}`,
        phone: `017${String(sessionStamp).slice(-8)}`,
        whatsapp: `018${String(sessionStamp).slice(-8)}`,
        employment_type: 'full_time',
        role: 'Teacher',
        salary: 1400,
      })
      .expect(201);
    // Laravel create hardcodes daily_follow_up FK defaults to id=1 — ensure present after soft-deletes.
    await source.query(
      `INSERT INTO homework_statuses (id, active, color, created_at, updated_at)
       VALUES (1, 1, '#sesshw01', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE deleted_at = NULL, active = 1, color = VALUES(color)`,
    );
    await source.query(
      `INSERT INTO homework_status_translations (homework_status_id, locale, name, created_at, updated_at)
       VALUES (1, 'ar', 'Session HW Default', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
    );
    await source.query(
      `INSERT INTO student_behaviors (id, active, color, created_at, updated_at)
       VALUES (1, 1, '#sessbh01', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE deleted_at = NULL, active = 1, color = VALUES(color)`,
    );
    await source.query(
      `INSERT INTO student_behavior_translations (student_behavior_id, locale, name, created_at, updated_at)
       VALUES (1, 'ar', 'Session Behavior Default', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
    );
    await source.query(
      `INSERT INTO daily_studys (id, active, color, created_at, updated_at)
       VALUES (1, 1, '#sessds01', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE deleted_at = NULL, active = 1, color = VALUES(color)`,
    );
    await source.query(
      `INSERT INTO daily_study_translations (daily_study_id, locale, name, created_at, updated_at)
       VALUES (1, 'ar', 'Session Study Default', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
    );
    const sessionGroup = await request(server).post('/api/v1/groups/groups').set(admin)
      .send({
        name: `Session Group ${sessionStamp}`,
        academic_year_id: sessionYear.body.id,
        study_class_id: sessionStudyClass.body.id,
        classroom_id: sessionClassroom.body.id,
        subject_ids: [sessionSubject.body.id],
        teacher_ids: [sessionTeacher.body.id],
        payment_student: 150,
        student_number: 12,
      })
      .expect(201);
    const sessionPasswordHash = '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi';
    const sessionStudentA = await source.query(
      `INSERT INTO students (name, code, user_name, password, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`Session Student A ${sessionStamp}`, `SSA${sessionStamp}`, `ssa_${sessionStamp}`, sessionPasswordHash],
    ) as { insertId: number };
    const sessionStudentB = await source.query(
      `INSERT INTO students (name, code, user_name, password, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`Session Student B ${sessionStamp}`, `SSB${sessionStamp}`, `ssb_${sessionStamp}`, sessionPasswordHash],
    ) as { insertId: number };
    const sessionStudentAId = String(sessionStudentA.insertId);
    const sessionStudentBId = String(sessionStudentB.insertId);
    await request(server).post('/api/v1/groups/student-groups').set(admin)
      .send({
        group_id: sessionGroup.body.id,
        academic_year_id: sessionYear.body.id,
        student_ids: [sessionStudentAId, sessionStudentBId],
      })
      .expect(201);

    const createdSession = await request(server).post('/api/v1/groups/group-sessions').set(admin)
      .send({
        group_id: sessionGroup.body.id,
        subject_id: sessionSubject.body.id,
        start_date: '2026-08-03',
        start_time: '10:30',
      })
      .expect(201);
    expect(createdSession.body.group_id).toBe(sessionGroup.body.id);
    expect(createdSession.body.subject_id).toBe(sessionSubject.body.id);
    expect(createdSession.body.teacher_id).toBe(sessionTeacher.body.id);
    expect(createdSession.body.academic_year_id).toBe(sessionYear.body.id);
    expect(createdSession.body.session_date).toBe('2026-08-03 10:30');
    expect(createdSession.body.student_attendance).toHaveLength(2);
    expect(createdSession.body.count_active).toBe(2);
    expect(createdSession.body.student_attendance.every((row: { active: boolean }) => row.active)).toBe(true);

    await request(server).get('/api/v1/groups/group-sessions').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdSession.body.id)).toBe(true));
    await request(server).get(`/api/v1/groups/group-sessions/${createdSession.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.session_date).toBe('2026-08-03 10:30');
        expect(body.student_attendance).toHaveLength(2);
      });
    await request(server).put(`/api/v1/groups/group-sessions/${createdSession.body.id}`).set(admin)
      .send({
        group_id: sessionGroup.body.id,
        start_date: '2026-08-04',
        start_time: '11:00',
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.session_date).toBe('2026-08-04 11:00');
      });
    await request(server).put(`/api/v1/groups/group-sessions/${createdSession.body.id}/attendance`).set(admin)
      .send({ student_id: [sessionStudentAId] })
      .expect(200)
      .expect(({ body }) => {
        expect(body.count_active).toBe(1);
        const byStudent = Object.fromEntries(
          body.student_attendance.map((row: { student_id: string; active: boolean }) => [row.student_id, row.active]),
        );
        expect(byStudent[sessionStudentAId]).toBe(true);
        expect(byStudent[sessionStudentBId]).toBe(false);
      });
    await request(server).get(`/api/v1/groups/group-sessions/${createdSession.body.id}/daily-follow-up`).set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.id).toBe(createdSession.body.id);
        expect(body.students).toHaveLength(2);
        expect(body.homework_statuses.some((row: { id: string }) => row.id === '1')).toBe(true);
        expect(body.student_behaviors.some((row: { id: string }) => row.id === '1')).toBe(true);
        expect(body.daily_studies.some((row: { id: string }) => row.id === '1')).toBe(true);
        for (const student of body.students as Array<{ daily_follow_up: { homework_status_id: string } | null }>) {
          expect(student.daily_follow_up?.homework_status_id).toBe('1');
        }
      });
    await request(server).put(`/api/v1/groups/group-sessions/${createdSession.body.id}/daily-follow-up`).set(admin)
      .send({
        student_ids: [sessionStudentAId, sessionStudentBId],
        homework_status_ids: { [sessionStudentAId]: '1', [sessionStudentBId]: '1' },
        student_behavior_ids: { [sessionStudentAId]: '1', [sessionStudentBId]: '1' },
        daily_study_ids: { [sessionStudentAId]: '1', [sessionStudentBId]: '1' },
        notes: { [sessionStudentAId]: `follow-up note a ${sessionStamp}`, [sessionStudentBId]: null },
      })
      .expect(200)
      .expect(({ body }) => {
        const byId = Object.fromEntries(
          (body.students as Array<{ id: string; daily_follow_up: { note: string | null } | null }>).map((row) => [
            row.id,
            row.daily_follow_up?.note ?? null,
          ]),
        );
        expect(byId[sessionStudentAId]).toBe(`follow-up note a ${sessionStamp}`);
        expect(byId[sessionStudentBId]).toBeNull();
      });
    await request(server).put(`/api/v1/groups/group-sessions/${createdSession.body.id}/daily-follow-up`).set(teacher)
      .send({
        student_ids: [sessionStudentAId],
        homework_status_ids: { [sessionStudentAId]: '1' },
        student_behavior_ids: { [sessionStudentAId]: '1' },
        daily_study_ids: { [sessionStudentAId]: '1' },
      })
      .expect(403);
    await request(server).delete(`/api/v1/groups/group-sessions/${createdSession.body.id}`).set(admin).expect(204);
    await request(server).get(`/api/v1/groups/group-sessions/${createdSession.body.id}`).set(admin).expect(404);
    await request(server).get('/api/v1/groups/group-sessions').set(teacher).expect(403);
    await request(server).delete(`/api/v1/groups/student-groups/${sessionGroup.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/groups/groups/${sessionGroup.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/people/teachers/${sessionTeacher.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/subjects/${sessionSubject.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/classrooms/${sessionClassroom.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/study-classes/${sessionStudyClass.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/academic-years/${sessionYear.body.id}`).set(admin).expect(204);

    const examStamp = Date.now();
    const examYear = await request(server).post('/api/v1/settings/academic-years').set(admin)
      .send({
        name: `Exam Year ${examStamp}`,
        start_date: '2095-01-01',
        end_date: '2095-12-31',
      })
      .expect(201);
    const examStudyClass = await request(server).post('/api/v1/settings/study-classes').set(admin)
      .send({ name: `Exam Class ${examStamp}` })
      .expect(201);
    const examClassroom = await request(server).post('/api/v1/settings/classrooms').set(admin)
      .send({ name: `Exam Room ${examStamp}` })
      .expect(201);
    const examSubject = await request(server).post('/api/v1/settings/subjects').set(admin)
      .send({ name: `Exam Subject ${examStamp}` })
      .expect(201);
    const examTeacher = await request(server).post('/api/v1/people/teachers').set(admin)
      .send({
        name: `Exam Teacher ${examStamp}`,
        user_name: `exam_teacher_${examStamp}`,
        phone: `018${String(examStamp).slice(-8)}`,
        whatsapp: `019${String(examStamp).slice(-8)}`,
        employment_type: 'full_time',
        role: 'Teacher',
        salary: 900,
      })
      .expect(201);
    const examGrade = await request(server).post('/api/v1/settings/grades').set(admin)
      .send({ name: `Exam Band ${examStamp}`, color: `#${examStamp.toString(16).slice(-6).padStart(6, '0')}` })
      .expect(201);
    const examGradeB = await request(server).post('/api/v1/settings/grades').set(admin)
      .send({
        name: `Exam Band B ${examStamp}`,
        color: `#${(examStamp + 1).toString(16).slice(-6).padStart(6, '0')}`,
      })
      .expect(201);
    const examGroup = await request(server).post('/api/v1/groups/groups').set(admin)
      .send({
        name: `Exam Group ${examStamp}`,
        academic_year_id: examYear.body.id,
        study_class_id: examStudyClass.body.id,
        classroom_id: examClassroom.body.id,
        subject_ids: [examSubject.body.id],
        teacher_ids: [examTeacher.body.id],
        payment_student: 100,
        student_number: 20,
      })
      .expect(201);
    const examPasswordHash = '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi';
    const examStudentA = await source.query(
      `INSERT INTO students (name, code, user_name, password, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`Exam Student A ${examStamp}`, `ESA${examStamp}`, `esa_${examStamp}`, examPasswordHash],
    ) as { insertId: number };
    const examStudentB = await source.query(
      `INSERT INTO students (name, code, user_name, password, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`Exam Student B ${examStamp}`, `ESB${examStamp}`, `esb_${examStamp}`, examPasswordHash],
    ) as { insertId: number };
    const examStudentAId = String(examStudentA.insertId);
    const examStudentBId = String(examStudentB.insertId);
    await request(server).post('/api/v1/groups/student-groups').set(admin)
      .send({
        group_id: examGroup.body.id,
        academic_year_id: examYear.body.id,
        student_ids: [examStudentAId, examStudentBId],
      })
      .expect(201);
    const createdExam = await request(server).post('/api/v1/exams/exam-enrollments').set(admin)
      .send({
        name: `Nest Exam ${examStamp}`,
        test_date: '2095-06-15',
        group_id: examGroup.body.id,
        subject_id: examSubject.body.id,
        final_grade: 100,
        grading_type: 'percentage',
        grades: [
          { grade_settings_id: examGrade.body.id, min_value: 0, max_value: 49 },
          { grade_settings_id: examGradeB.body.id, min_value: 50, max_value: 100 },
        ],
      })
      .expect(201);
    expect(createdExam.body.id).toMatch(/^[1-9][0-9]*$/);
    expect(createdExam.body.name).toBe(`Nest Exam ${examStamp}`);
    expect(createdExam.body.test_date).toMatch(/^2095-06-15/);
    expect(createdExam.body.group_id).toBe(examGroup.body.id);
    expect(createdExam.body.subject_id).toBe(examSubject.body.id);
    expect(createdExam.body.academic_year_id).toBe(examYear.body.id);
    expect(createdExam.body.teacher_id).toBe(examTeacher.body.id);
    expect(createdExam.body.final_grade).toBe(100);
    expect(createdExam.body.grading_type).toBe('percentage');
    expect(createdExam.body.image).toBeNull();
    expect(createdExam.body.grades).toHaveLength(2);
    await request(server).get(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/download`).set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.exam_enrollment_id).toBe(createdExam.body.id);
        expect(body.image_path).toBeNull();
        expect(body.filename).toBeNull();
        expect(body.available).toBe(false);
      });
    const examPdf = Buffer.from('%PDF-1.7\nNest exam fixture');
    const uploadedExamFile = await request(server)
      .post(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/file`)
      .set(admin)
      .attach('file', examPdf, { filename: 'sample.pdf', contentType: 'application/pdf' })
      .expect(201);
    expect(uploadedExamFile.body.image).toMatch(/^exams\/[0-9a-f-]+\.pdf$/);
    const examFileResponse = await request(server)
      .get(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/file`)
      .set(admin)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(examFileResponse.body).toEqual(examPdf);
    expect(String(examFileResponse.headers['content-type'])).toContain('application/pdf');
    expect(String(examFileResponse.headers['content-disposition'])).toContain('attachment');
    await request(server)
      .post(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/file`)
      .set(teacher)
      .attach('file', examPdf, 'denied.pdf')
      .expect(403);
    await request(server).get(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/file`).set(teacher)
      .expect(403);
    await request(server)
      .post(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/file`)
      .set(admin)
      .attach('file', Buffer.from('not a pdf'), 'spoofed.pdf')
      .expect(400);
    await request(server).delete(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/file`).set(admin)
      .expect(204);
    await request(server).get(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/file`).set(admin)
      .expect(404);
    await request(server)
      .post(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/file`)
      .set(admin)
      .attach('file', examPdf, 'replacement.pdf')
      .expect(201);
    await request(server).get(`/api/v1/exams/exam-enrollments/${createdExam.body.id}/download`).set(teacher)
      .expect(403);
    await request(server).get('/api/v1/exams/exam-enrollments').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((item: { id: string }) => item.id === createdExam.body.id)).toBe(true));
    await request(server).get(`/api/v1/exams/exam-enrollments/${createdExam.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.final_grade).toBe(100);
        expect(body.grades.some((g: { grade_settings_id: string }) => g.grade_settings_id === examGrade.body.id)).toBe(true);
      });
    await request(server).put(`/api/v1/exams/exam-enrollments/${createdExam.body.id}`).set(admin)
      .send({
        name: `Nest Exam Updated ${examStamp}`,
        test_date: '2095-07-01',
        group_id: examGroup.body.id,
        subject_id: examSubject.body.id,
        final_grade: 50,
        grading_type: 'absolute',
        grades: [
          { grade_settings_id: examGrade.body.id, min_value: 0, max_value: 50 },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.name).toBe(`Nest Exam Updated ${examStamp}`);
        expect(body.final_grade).toBe(50);
        expect(body.grading_type).toBe('absolute');
        expect(body.grades).toHaveLength(1);
        expect(body.test_date).toMatch(/^2095-07-01/);
      });

    // Phase 7.4 exam-grades: list/show/upsert + Excel import/download + teacher deny (PDF deferred)
    await request(server).get(`/api/v1/exams/exam-grades/${createdExam.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.test_id).toBe(createdExam.body.id);
        expect(body.final_grade).toBe(50);
        expect(body.students).toHaveLength(2);
        expect(body.students.every((row: { attend: boolean }) => row.attend === true)).toBe(true);
      });

    const downloadRes = await request(server)
      .get(`/api/v1/exams/exam-grades/${createdExam.body.id}/download`)
      .set(admin)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(String(downloadRes.headers['content-type'])).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(String(downloadRes.headers['content-disposition'])).toContain('students_Grades.xlsx');
    expect(Buffer.isBuffer(downloadRes.body)).toBe(true);
    expect((downloadRes.body as Buffer).byteLength).toBeGreaterThan(100);
    {
      const { parseExamGradesXlsx } = await import('../src/exams/exam-grades/exam-grades-xlsx');
      const parsedDownload = await parseExamGradesXlsx(downloadRes.body as Buffer);
      expect(parsedDownload.errors).toEqual([]);
      expect(parsedDownload.rows).toHaveLength(2);
      expect(parsedDownload.rows.every((row) => row.test_id === String(createdExam.body.id))).toBe(true);
      expect(parsedDownload.rows.every((row) => row.attend === true && row.grade === null)).toBe(true);
      const codes = parsedDownload.rows.map((row) => row.student_code).sort();
      expect(codes).toEqual([`ESA${examStamp}`, `ESB${examStamp}`].sort());
    }
    await request(server).get(`/api/v1/exams/exam-grades/${createdExam.body.id}/download`).set(teacher).expect(403);
    await request(server).put(`/api/v1/exams/exam-grades/${createdExam.body.id}`).set(admin)
      .send({
        academic_year_id: examYear.body.id,
        scores: [
          { student_id: examStudentAId, grade: 45, attend: true },
          { student_id: examStudentBId, grade: 99, attend: false },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        const byId = Object.fromEntries(
          (body.students as Array<{ student_id: string; grade: number | null; attend: boolean }>).map((row) => [
            row.student_id,
            row,
          ]),
        );
        expect(byId[examStudentAId].grade).toBe(45);
        expect(byId[examStudentAId].attend).toBe(true);
        // attend false clears grade; grade 99 would clamp to final_grade 50 if attending
        expect(byId[examStudentBId].grade).toBeNull();
        expect(byId[examStudentBId].attend).toBe(false);
      });
    await request(server).put(`/api/v1/exams/exam-grades/${createdExam.body.id}`).set(admin)
      .send({
        scores: [
          { student_id: examStudentAId, grade: 80, attend: true },
          { student_id: examStudentBId, grade: 40, attend: true },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        const byId = Object.fromEntries(
          (body.students as Array<{ student_id: string; grade: number | null }>).map((row) => [
            row.student_id,
            row.grade,
          ]),
        );
        // final_grade is 50 — Livewire checkMaxGrade clamps 80 → 50
        expect(byId[examStudentAId]).toBe(50);
        expect(byId[examStudentBId]).toBe(40);
      });
    await request(server).get('/api/v1/exams/exam-grades').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.some((item: { test_id: string; student_grade_count: number }) => (
          item.test_id === createdExam.body.id && item.student_grade_count === 2
        ))).toBe(true);
      });

    const { buildExamGradesXlsxFixture } = await import('../src/exams/exam-grades/exam-grades-xlsx');
    const importBuffer = await buildExamGradesXlsxFixture([
      {
        test_id: createdExam.body.id,
        exam_name: `Nest Exam Updated ${examStamp}`,
        student_code: `ESA${examStamp}`,
        student_name: `Exam Student A ${examStamp}`,
        attend: 1,
        grade: 35,
      },
      {
        test_id: createdExam.body.id,
        exam_name: `Nest Exam Updated ${examStamp}`,
        student_code: `ESB${examStamp}`,
        student_name: `Exam Student B ${examStamp}`,
        attend: 0,
        grade: 20,
      },
      {
        test_id: createdExam.body.id,
        exam_name: `Nest Exam Updated ${examStamp}`,
        student_code: `ESA${examStamp}`,
        student_name: `Exam Student A ${examStamp}`,
        attend: 1,
        grade: 999,
      },
    ]);
    const imported = await request(server).post('/api/v1/exams/exam-grades/import').set(admin)
      .attach('excel_file', importBuffer, 'students_Grades.xlsx')
      .expect(201);
    expect(imported.body.imported).toBe(2);
    expect(imported.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({
        error: 'Grade exceeds the maximum allowed grade for this subject.',
      }),
    ]));
    await request(server).get(`/api/v1/exams/exam-grades/${createdExam.body.id}`).set(admin).expect(200)
      .expect(({ body }) => {
        const byId = Object.fromEntries(
          (body.students as Array<{ student_id: string; grade: number | null; attend: boolean }>).map((row) => [
            row.student_id,
            row,
          ]),
        );
        expect(byId[examStudentAId].grade).toBe(35);
        expect(byId[examStudentAId].attend).toBe(true);
        expect(byId[examStudentBId].grade).toBeNull();
        expect(byId[examStudentBId].attend).toBe(false);
      });
    await request(server).post('/api/v1/exams/exam-grades/import').set(teacher)
      .attach('excel_file', importBuffer, 'students_Grades.xlsx')
      .expect(403);

    await request(server).get('/api/v1/exams/exam-grades').set(teacher).expect(403);
    await request(server).get(`/api/v1/exams/exam-grades/${createdExam.body.id}`).set(teacher).expect(403);
    await request(server).put(`/api/v1/exams/exam-grades/${createdExam.body.id}`).set(teacher)
      .send({ scores: [{ student_id: examStudentAId, grade: 10, attend: true }] })
      .expect(403);
    await request(server).delete(`/api/v1/exams/exam-grades/${createdExam.body.id}`).set(teacher).expect(403);

    const examAuditRows = await source.query(
      `SELECT event, auditable_type, auditable_id, old_values, new_values, url, tags
       FROM audits
       WHERE (auditable_type = ? AND auditable_id = ?)
          OR (auditable_type = ? AND auditable_id IN (
            SELECT id FROM exam_grades WHERE test_id = ?
          ))
       ORDER BY id`,
      [
        'App\\Models\\ExamEnrollment', createdExam.body.id,
        'App\\Models\\ExamGrade', createdExam.body.id,
      ],
    );
    const operationalExamAudits = normalize(examAuditRows);
    expect(operationalExamAudits.filter((row) => row.auditable_type === 'App\\Models\\ExamEnrollment')
      .map((row) => row.event)).toEqual(['created', 'updated', 'updated', 'updated', 'updated']);
    expect(operationalExamAudits.filter((row) => row.auditable_type === 'App\\Models\\ExamGrade').length)
      .toBeGreaterThanOrEqual(6);
    expect(operationalExamAudits.every((row) => row.tags === 'nest-operational')).toBe(true);
    expect(JSON.stringify(operationalExamAudits)).not.toContain('password');
    expect(JSON.stringify(operationalExamAudits)).not.toContain('token');
    const examNotificationRows = normalize(await source.query(
      `SELECT student_id, message, seen FROM notifications
       WHERE student_id IN (?, ?) ORDER BY id`,
      [examStudentAId, examStudentBId],
    ));
    expect(examNotificationRows.length).toBeGreaterThanOrEqual(8);
    expect(examNotificationRows.some((row) => String(row.message).includes('is scheduled for'))).toBe(true);
    expect(examNotificationRows.some((row) => String(row.message).includes('Your grade for'))).toBe(true);
    expect(examNotificationRows.every((row) => Number(row.seen) === 0)).toBe(true);

    await request(server).delete(`/api/v1/exams/exam-grades/${createdExam.body.id}`).set(admin).expect(204);
    await request(server).get('/api/v1/exams/exam-grades').set(admin).expect(200)
      .expect(({ body }) => expect(body.some((row: { test_id: string }) => row.test_id === createdExam.body.id)).toBe(false));

    await request(server).delete(`/api/v1/exams/exam-enrollments/${createdExam.body.id}`).set(admin).expect(204);
    await request(server).get(`/api/v1/exams/exam-enrollments/${createdExam.body.id}`).set(admin).expect(404);
    await request(server).get('/api/v1/exams/exam-enrollments').set(teacher).expect(403);
    await request(server).delete(`/api/v1/groups/student-groups/${examGroup.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/groups/groups/${examGroup.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/grades/${examGradeB.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/grades/${examGrade.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/people/teachers/${examTeacher.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/subjects/${examSubject.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/classrooms/${examClassroom.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/study-classes/${examStudyClass.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/academic-years/${examYear.body.id}`).set(admin).expect(204);

    // Phase 7.5 financials.student-transactions: create/list/show/update/delete + teacher deny
    const finStamp = Date.now();
    const finYear = await request(server).post('/api/v1/settings/academic-years').set(admin)
      .send({
        name: `Fin Year ${finStamp}`,
        start_date: '2096-01-01',
        end_date: '2096-12-31',
      })
      .expect(201);
    const finStudyClass = await request(server).post('/api/v1/settings/study-classes').set(admin)
      .send({ name: `Fin Class ${finStamp}` })
      .expect(201);
    const finClassroom = await request(server).post('/api/v1/settings/classrooms').set(admin)
      .send({ name: `Fin Room ${finStamp}` })
      .expect(201);
    const finSubject = await request(server).post('/api/v1/settings/subjects').set(admin)
      .send({ name: `Fin Subject ${finStamp}` })
      .expect(201);
    const finTeacher = await request(server).post('/api/v1/people/teachers').set(admin)
      .send({
        name: `Fin Teacher ${finStamp}`,
        user_name: `fin_teacher_${finStamp}`,
        phone: `013${String(finStamp).slice(-8)}`,
        whatsapp: `014${String(finStamp).slice(-8)}`,
        employment_type: 'full_time',
        role: 'Teacher',
        salary: 800,
      })
      .expect(201);
    await source.query(
      `INSERT INTO payment_statuses (id, active, color, created_at, updated_at)
       VALUES
         (1, 1, '#e2efin1', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
         (2, 1, '#e2efin2', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
         (4, 1, '#e2efin4', UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE active = 1, deleted_at = NULL, color = VALUES(color)`,
    );
    const finGroup = await request(server).post('/api/v1/groups/groups').set(admin)
      .send({
        name: `Fin Group ${finStamp}`,
        academic_year_id: finYear.body.id,
        study_class_id: finStudyClass.body.id,
        classroom_id: finClassroom.body.id,
        subject_ids: [finSubject.body.id],
        teacher_ids: [finTeacher.body.id],
        payment_student: 100,
        student_number: 20,
      })
      .expect(201);
    const finPasswordHash = '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi';
    const finStudent = await source.query(
      `INSERT INTO students (name, code, user_name, password, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`Fin Student ${finStamp}`, `FS${finStamp}`, `fs_${finStamp}`, finPasswordHash],
    ) as { insertId: number };
    const finStudentId = String(finStudent.insertId);
    await request(server).post('/api/v1/groups/student-groups').set(admin)
      .send({
        group_id: finGroup.body.id,
        academic_year_id: finYear.body.id,
        student_ids: [finStudentId],
      })
      .expect(201);

    const createdFin = await request(server).post('/api/v1/financials/student-transactions').set(admin)
      .send({
        group_id: finGroup.body.id,
        student_id: finStudentId,
        academic_year_id: finYear.body.id,
        amount: 100,
        months: [
          {
            billing_month: '2096-01',
            paid: 40,
            remain: 60,
            payment_status_id: '1',
            discounted: 0,
          },
          {
            billing_month: '2096-02',
            paid: 70,
            remain: 0,
            payment_status_id: '2',
            discounted: 999,
          },
        ],
      })
      .expect(201);
    expect(createdFin.body.group_id).toBe(finGroup.body.id);
    expect(createdFin.body.student_id).toBe(finStudentId);
    expect(createdFin.body.academic_year_id).toBe(finYear.body.id);
    expect(createdFin.body.transactions).toHaveLength(2);
    const byMonth = Object.fromEntries(
      (createdFin.body.transactions as Array<{
        billing_month: string;
        paid: number;
        remain: number;
        discounted: number;
        payment_status_id: string;
      }>).map((row) => [row.billing_month, row]),
    );
    expect(byMonth['2096-01'].paid).toBe(40);
    expect(byMonth['2096-01'].remain).toBe(60);
    expect(byMonth['2096-01'].discounted).toBe(0);
    expect(byMonth['2096-01'].payment_status_id).toBe('1');
    // status 2 forces discounted = amount - paid (request discounted ignored)
    expect(byMonth['2096-02'].paid).toBe(70);
    expect(byMonth['2096-02'].discounted).toBe(30);
    expect(byMonth['2096-02'].payment_status_id).toBe('2');

    await request(server).get('/api/v1/financials/student-transactions').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.some((item: { student_id: string; group_id: string; total_paid: number }) => (
          item.student_id === finStudentId
          && item.group_id === finGroup.body.id
          && item.total_paid === 110
        ))).toBe(true);
      });

    const showPath = `/api/v1/financials/student-transactions/${finGroup.body.id}/${finStudentId}/${finYear.body.id}`;
    const shown = await request(server).get(showPath).set(admin).expect(200);
    expect(shown.body.transactions).toHaveLength(2);
    const lineId = shown.body.transactions[0].id as string;

    await request(server).get(`${showPath}/pdf`).set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="student-transaction-/)
      .expect(200)
      .expect(({ body }) => {
        expect(Buffer.isBuffer(body)).toBe(true);
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).put(
      `/api/v1/financials/student-transactions/${finGroup.body.id}/${finStudentId}`,
    ).set(admin)
      .send({
        group_id: finGroup.body.id,
        student_id: finStudentId,
        academic_year_id: finYear.body.id,
        amount: 100,
        lines: [
          {
            transaction_id: lineId,
            paid: 100,
            remain: 0,
            payment_status_id: '4',
            discounted: 0,
          },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        const updated = (body.transactions as Array<{ id: string; paid: number; payment_status_id: string }>)
          .find((row) => row.id === lineId);
        expect(updated?.paid).toBe(100);
        expect(updated?.payment_status_id).toBe('4');
      });

    await request(server).get('/api/v1/financials/student-transactions').set(teacher).expect(403);
    await request(server).get(showPath).set(teacher).expect(403);
    await request(server).post('/api/v1/financials/student-transactions').set(teacher)
      .send({
        group_id: finGroup.body.id,
        student_id: finStudentId,
        academic_year_id: finYear.body.id,
        amount: 100,
        months: [{ billing_month: '2096-03', paid: 10, remain: 90, payment_status_id: '1', discounted: 0 }],
      })
      .expect(403);

    await request(server).delete(showPath).set(admin).expect(204);
    await request(server).get(showPath).set(admin).expect(404);

    // Phase 7.5 financials.teacher-transactions: create/list/show/update/delete + teacher deny
    const createdTeacherTx = await request(server).post('/api/v1/financials/teacher-transactions').set(admin)
      .send({
        academic_year_id: finYear.body.id,
        billing_month: '2096-03',
        lines: [
          {
            teacher_id: finTeacher.body.id,
            group_id: null,
            subject_id: null,
            payment_type: 'full_time',
            amount: 800,
            paid: 700,
            bonus: 50,
            discounted: 100,
            payment_status_id: '2',
          },
          {
            teacher_id: finTeacher.body.id,
            group_id: finGroup.body.id,
            subject_id: finSubject.body.id,
            payment_type: 'part_time',
            amount: 100,
            paid: 100,
            bonus: 0,
            discounted: 0,
            payment_status_id: '4',
          },
        ],
      })
      .expect(201);
    expect(createdTeacherTx.body.billing_month).toBe('2096-03');
    expect(createdTeacherTx.body.transactions).toHaveLength(2);
    expect(createdTeacherTx.body.total_total).toBe(850);

    await request(server).get('/api/v1/financials/teacher-transactions').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.some((item: { id: string; billing_month: string; total_paid: number }) => (
          item.id === createdTeacherTx.body.id
          && item.billing_month === '2096-03'
          && item.total_paid === 800
        ))).toBe(true);
      });

    const shownTeacherTx = await request(server)
      .get(`/api/v1/financials/teacher-transactions/${createdTeacherTx.body.id}`)
      .set(admin)
      .expect(200);
    expect(shownTeacherTx.body.transactions).toHaveLength(2);

    await request(server)
      .get(`/api/v1/financials/teacher-transactions/${createdTeacherTx.body.id}/pdf`)
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="teacher-transaction-/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).put(`/api/v1/financials/teacher-transactions/${createdTeacherTx.body.id}`).set(admin)
      .send({
        academic_year_id: finYear.body.id,
        billing_month: '2096-03',
        lines: [
          {
            teacher_id: finTeacher.body.id,
            group_id: null,
            subject_id: null,
            payment_type: 'full_time',
            amount: 800,
            paid: 800,
            bonus: 0,
            discounted: 0,
            payment_status_id: '4',
          },
          {
            teacher_id: finTeacher.body.id,
            group_id: finGroup.body.id,
            subject_id: finSubject.body.id,
            payment_type: 'part_time',
            amount: 100,
            paid: 100,
            bonus: 0,
            discounted: 0,
            payment_status_id: '4',
          },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.total_paid).toBe(900);
        expect(body.transactions.every((row: { payment_status_id: string }) => (
          row.payment_status_id === '4'
        ))).toBe(true);
      });

    await request(server).get('/api/v1/financials/teacher-transactions').set(teacher).expect(403);
    await request(server).get(`/api/v1/financials/teacher-transactions/${createdTeacherTx.body.id}`).set(teacher).expect(403);
    await request(server).post('/api/v1/financials/teacher-transactions').set(teacher)
      .send({
        academic_year_id: finYear.body.id,
        billing_month: '2096-04',
        lines: [{
          teacher_id: finTeacher.body.id,
          payment_type: 'full_time',
          amount: 10,
          paid: 10,
          bonus: 0,
          discounted: 0,
          payment_status_id: '4',
        }],
      })
      .expect(403);

    await request(server).delete(`/api/v1/financials/teacher-transactions/${createdTeacherTx.body.id}`).set(admin).expect(204);
    await request(server).get(`/api/v1/financials/teacher-transactions/${createdTeacherTx.body.id}`).set(admin).expect(404);

    // Phase 7.5 financials.group-transactions: create/list/show/update/delete + teacher deny
    const createdGroupTx = await request(server).post('/api/v1/financials/group-transactions').set(admin)
      .send({
        group_id: finGroup.body.id,
        billing_month: '2096-05',
        academic_year_id: finYear.body.id,
        amount: 100,
        students: [
          {
            student_id: finStudentId,
            paid: 40,
            remain: 60,
            payment_status_id: '1',
          },
        ],
      })
      .expect(201);
    expect(createdGroupTx.body.group_id).toBe(finGroup.body.id);
    expect(createdGroupTx.body.billing_month).toBe('2096-05');
    expect(createdGroupTx.body.transactions).toHaveLength(1);
    expect(createdGroupTx.body.transactions[0].paid).toBe(40);
    expect(createdGroupTx.body.transactions[0].discounted).toBe(0);

    const createdGroupTxDiscounted = await request(server).post('/api/v1/financials/group-transactions').set(admin)
      .send({
        group_id: finGroup.body.id,
        billing_month: '2096-06',
        academic_year_id: finYear.body.id,
        amount: 100,
        students: [
          {
            student_id: finStudentId,
            paid: 70,
            remain: 0,
            payment_status_id: '2',
          },
        ],
      })
      .expect(201);
    expect(createdGroupTxDiscounted.body.transactions[0].discounted).toBe(30);

    await request(server).get('/api/v1/financials/group-transactions').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.some((item: { id: string; can_manage: boolean; total_paid: number }) => (
          item.id === createdGroupTx.body.id
          && item.can_manage === true
          && item.total_paid === 40
        ))).toBe(true);
      });

    await request(server).get(`/api/v1/financials/group-transactions/${createdGroupTx.body.id}`).set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.transactions).toHaveLength(1);
        expect(body.can_manage).toBe(true);
      });

    await request(server)
      .get(`/api/v1/financials/group-transactions/${createdGroupTx.body.id}/pdf`)
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="group-transaction-/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).put(`/api/v1/financials/group-transactions/${createdGroupTx.body.id}`).set(admin)
      .send({
        group_id: finGroup.body.id,
        billing_month: '2096-05',
        academic_year_id: finYear.body.id,
        amount: 100,
        students: [
          {
            student_id: finStudentId,
            paid: 100,
            remain: 0,
            payment_status_id: '4',
          },
        ],
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.transactions[0].paid).toBe(100);
        expect(body.transactions[0].payment_status_id).toBe('4');
      });

    await request(server).get('/api/v1/financials/group-transactions').set(teacher).expect(403);
    await request(server).get(`/api/v1/financials/group-transactions/${createdGroupTx.body.id}`).set(teacher).expect(403);
    await request(server).post('/api/v1/financials/group-transactions').set(teacher)
      .send({
        group_id: finGroup.body.id,
        billing_month: '2096-07',
        academic_year_id: finYear.body.id,
        amount: 100,
        students: [{ student_id: finStudentId, paid: 10, remain: 90, payment_status_id: '1' }],
      })
      .expect(403);

    await request(server).delete(`/api/v1/financials/group-transactions/${createdGroupTx.body.id}`).set(admin).expect(204);
    await request(server).get(`/api/v1/financials/group-transactions/${createdGroupTx.body.id}`).set(admin).expect(404);
    await request(server).delete(`/api/v1/financials/group-transactions/${createdGroupTxDiscounted.body.id}`).set(admin).expect(204);

    // Phase 7.5 financials.expenses: create/list/show/update/delete + teacher deny
    const expenseType = await request(server).post('/api/v1/settings/expense-types').set(admin)
      .send({ name: `Fin Expense Type ${finStamp}` })
      .expect(201);
    const createdExpense = await request(server).post('/api/v1/financials/expenses').set(admin)
      .send({
        expenses_type_id: expenseType.body.id,
        value: 125.5,
        note: 'Nest expense fixture',
        finance_date: '2096-08-01',
      })
      .expect(201);
    expect(createdExpense.body.expenses_type_id).toBe(expenseType.body.id);
    expect(createdExpense.body.value).toBe(125.5);
    expect(createdExpense.body.finance_date).toBe('2096-08-01');
    expect(createdExpense.body.note).toBe('Nest expense fixture');

    await request(server).get('/api/v1/financials/expenses').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.some((item: { id: string; value: number }) => (
          item.id === createdExpense.body.id && item.value === 125.5
        ))).toBe(true);
      });

    await request(server).get(`/api/v1/financials/expenses/${createdExpense.body.id}`).set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.expenses_type_name).toContain('Fin Expense Type');
      });

    await request(server).put(`/api/v1/financials/expenses/${createdExpense.body.id}`).set(admin)
      .send({
        expenses_type_id: expenseType.body.id,
        value: 200,
        note: 'Updated note',
        finance_date: '2096-08-15',
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.value).toBe(200);
        expect(body.note).toBe('Updated note');
        expect(body.finance_date).toBe('2096-08-15');
      });

    await request(server).get('/api/v1/financials/expenses').set(teacher).expect(403);
    await request(server).get(`/api/v1/financials/expenses/${createdExpense.body.id}`).set(teacher).expect(403);
    await request(server).post('/api/v1/financials/expenses').set(teacher)
      .send({ expenses_type_id: expenseType.body.id, value: 10 })
      .expect(403);

    await request(server).delete(`/api/v1/financials/expenses/${createdExpense.body.id}`).set(admin).expect(204);
    await request(server).get(`/api/v1/financials/expenses/${createdExpense.body.id}`).set(admin).expect(404);
    await request(server).delete(`/api/v1/settings/expense-types/${expenseType.body.id}`).set(admin).expect(204);

    // Phase 7.6 reports.track-financials: JSON + bounded PDF dataset/totals + cell gate
    const reportExpenseType = await request(server).post('/api/v1/settings/expense-types').set(admin)
      .send({ name: `Track Fin Report Type ${finStamp}` })
      .expect(201);
    const reportExpense = await request(server).post('/api/v1/financials/expenses').set(admin)
      .send({
        expenses_type_id: reportExpenseType.body.id,
        value: 55,
        note: 'Track financials report fixture',
        finance_date: '2030-08-10',
      })
      .expect(201);
    await source.query(
      `INSERT INTO audits
        (user_type, user_id, event, auditable_type, auditable_id, old_values, new_values, created_at, updated_at)
       VALUES (?, ?, 'created', ?, ?, ?, ?, '2030-08-10 12:00:00', '2030-08-10 12:00:00')`,
      [
        'Modules\\AdminRoleAuthModule\\Models\\Admin',
        1,
        'App\\Models\\Finance',
        reportExpense.body.id,
        JSON.stringify({}),
        JSON.stringify({
          expenses_type_id: Number(reportExpenseType.body.id),
          value: 55,
          note: 'Track financials report fixture',
        }),
      ],
    );

    await request(server).get('/api/v1/reports/track-financials').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.data).toEqual([]);
        expect(body.totals).toEqual({ count: 0 });
        expect(body.meta.total).toBe(0);
      });

    await request(server).get('/api/v1/reports/track-financials')
      .query({
        start_date: '2030-08-01',
        end_date: '2030-08-31',
        auditable_type: 'App\\Models\\Finance',
        event: 'created',
        order_by: 'ASC',
      })
      .set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.totals.count).toBeGreaterThanOrEqual(1);
        expect(body.meta.total).toBe(body.totals.count);
        expect(body.types['App\\Models\\Finance']).toBe('Finances');
        const row = body.data.find((item: { auditable_id: string }) => item.auditable_id === String(reportExpense.body.id));
        expect(row).toBeDefined();
        expect(row.event).toBe('created');
        expect(row.admin_name).toBe('Runtime Admin');
        expect(row.custom_name).toBe('-');
        expect(row.replacable_fields).toEqual(['payment_status_id', 'expenses_type_id']);
        expect(row.new_status).toContain('Track Fin Report Type');
      });

    await request(server).get('/api/v1/reports/track-financials/pdf')
      .query({
        start_date: '2030-08-01',
        end_date: '2030-08-31',
        auditable_type: 'App\\Models\\Finance',
        event: 'created',
        order_by: 'ASC',
      })
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="financial-activity-report\.pdf"/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).get('/api/v1/reports/track-financials')
      .query({ start_date: '2030-08-31', end_date: '2030-08-01' })
      .set(admin)
      .expect(400);

    // Teacher has Phase 5B reports.track-financials:view allow — business GET must succeed.
    await request(server).get('/api/v1/reports/track-financials')
      .query({ start_date: '2030-08-01', end_date: '2030-08-31' })
      .set(teacher)
      .expect(200)
      .expect(({ body }) => {
        expect(body.totals.count).toBeGreaterThanOrEqual(1);
      });

    await request(server).get('/api/v1/reports/track-financials').expect(401);

    await request(server).delete(`/api/v1/financials/expenses/${reportExpense.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/expense-types/${reportExpenseType.body.id}`).set(admin).expect(204);

    // Phase 7.6 reports.students-payments: JSON + bounded PDF dataset/totals + cell gate
    // Spatie: View Student Payment Report → reports.students-payments:view
    const existingPayStatusTr = await source.query(
      `SELECT id FROM payment_status_translations WHERE payment_status_id = 1 AND locale = 'ar' LIMIT 1`,
    ) as Array<{ id: string }>;
    if (existingPayStatusTr.length === 0) {
      await source.query(
        `INSERT INTO payment_status_translations (payment_status_id, locale, name, created_at, updated_at)
         VALUES (1, 'ar', 'Pending Pay', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      );
    }
    const payReportTx = await request(server).post('/api/v1/financials/student-transactions').set(admin)
      .send({
        group_id: finGroup.body.id,
        student_id: finStudentId,
        academic_year_id: finYear.body.id,
        amount: 150,
        months: [
          {
            billing_month: '2096-08',
            paid: 50,
            remain: 100,
            payment_status_id: '1',
            discounted: 0,
          },
        ],
      })
      .expect(201);
    const payLineId = String(payReportTx.body.transactions[0].id);
    await source.query(
      `UPDATE student_transaction_details SET payment_date = '2096-08-15 10:00:00' WHERE id = ?`,
      [payLineId],
    );

    await request(server).get('/api/v1/reports/students-payments').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.totals.count).toBeGreaterThanOrEqual(1);
        expect(body.meta.per_page).toBe(10);
      });

    await request(server).get('/api/v1/reports/students-payments')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        start_date: '2096-08-01',
        end_date: '2096-08-31',
        payment_status_id: '1',
        name: 'Fin Student',
      })
      .set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.totals.count).toBeGreaterThanOrEqual(1);
        expect(body.totals.amount).toBeGreaterThanOrEqual(150);
        expect(body.totals.paid).toBeGreaterThanOrEqual(50);
        const row = body.data.find((item: { id: string }) => item.id === payLineId);
        expect(row).toBeDefined();
        expect(row.billing_month).toBe('2096-08');
        expect(row.billing_month_name).toBe('August');
        expect(row.payment_status_id).toBe('1');
        expect(row.amount).toBe(150);
        expect(row.paid).toBe(50);
      });

    await request(server).get('/api/v1/reports/students-payments/pdf')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        start_date: '2096-08-01',
        end_date: '2096-08-31',
        payment_status_id: '1',
        name: 'Fin Student',
      })
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="students-payments-report\.pdf"/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).get('/api/v1/reports/students-payments')
      .query({ start_date: '2096-08-31', end_date: '2096-08-01' })
      .set(admin)
      .expect(400);

    // Teacher lacks reports.students-payments:view (only Phase 5B track-financials allow).
    await request(server).get('/api/v1/reports/students-payments')
      .query({ academic_year_id: finYear.body.id })
      .set(teacher)
      .expect(403);

    await request(server).get('/api/v1/reports/students-payments').expect(401);

    await request(server).delete(
      `/api/v1/financials/student-transactions/${finGroup.body.id}/${finStudentId}/${finYear.body.id}`,
    ).set(admin).expect(204);

    // Phase 7.6 reports.attendance-absence: JSON + bounded PDF dataset/totals + cell gate
    // Spatie: View Student Attendance Report → reports.attendance-absence:view
    const attSession = await source.query(
      `INSERT INTO group_sessions
        (group_id, teacher_id, subject_id, academic_year_id, session_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, '2096-08-15 10:30:00', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [finGroup.body.id, finTeacher.body.id, finSubject.body.id, finYear.body.id],
    ) as { insertId: number };
    const attSessionId = String(attSession.insertId);
    const attPresent = await source.query(
      `INSERT INTO student_attendances
        (group_session_id, student_id, active, created_at, updated_at)
       VALUES (?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [attSessionId, finStudentId],
    ) as { insertId: number };
    const attAbsentStudent = await source.query(
      `INSERT INTO students (name, code, user_name, password, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [`Att Absent ${finStamp}`, `AA${finStamp}`, `aa_${finStamp}`, finPasswordHash],
    ) as { insertId: number };
    const attAbsentStudentId = String(attAbsentStudent.insertId);
    const attAbsent = await source.query(
      `INSERT INTO student_attendances
        (group_session_id, student_id, active, created_at, updated_at)
       VALUES (?, ?, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [attSessionId, attAbsentStudentId],
    ) as { insertId: number };

    await request(server).get('/api/v1/reports/attendance-absence').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.meta.per_page).toBe(10);
        expect(body.totals.count).toBeGreaterThanOrEqual(2);
      });

    await request(server).get('/api/v1/reports/attendance-absence')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        session_id: attSessionId,
        month: '2096-08',
        attendance_status: 'present',
        student_ids: finStudentId,
      })
      .set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.totals.count).toBe(1);
        expect(body.totals.present_count).toBe(1);
        expect(body.totals.absent_count).toBe(0);
        expect(body.data).toHaveLength(1);
        expect(body.data[0].id).toBe(String(attPresent.insertId));
        expect(body.data[0].attendance_status).toBe('present');
        expect(body.data[0].session_date).toBe('2096-08-15 10:30');
        expect(body.data[0].teacher_name).toBe(`Fin Teacher ${finStamp}`);
      });

    await request(server).get('/api/v1/reports/attendance-absence/pdf')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        session_id: attSessionId,
        month: '2096-08',
        attendance_status: 'present',
        student_ids: finStudentId,
      })
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="attendance-report\.pdf"/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).get('/api/v1/reports/attendance-absence')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        attendance_status: 'absent',
      })
      .set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.some((row: { id: string }) => row.id === String(attAbsent.insertId))).toBe(true);
      });

    await request(server).get('/api/v1/reports/attendance-absence')
      .query({ academic_year_id: finYear.body.id })
      .set(teacher)
      .expect(403);

    await request(server).get('/api/v1/reports/attendance-absence').expect(401);

    await source.query(`DELETE FROM student_attendances WHERE group_session_id = ?`, [attSessionId]);
    await source.query(`DELETE FROM group_sessions WHERE id = ?`, [attSessionId]);
    await source.query(`DELETE FROM students WHERE id = ?`, [attAbsentStudentId]);

    // Phase 7.6 reports.students-grades: JSON + bounded PDF dataset/totals + cell gate
    // Spatie: View Students Grades Report → reports.students-grades:view
    const gradesReportGrade = await request(server).post('/api/v1/settings/grades').set(admin)
      .send({ name: `Grades Report Band ${finStamp}`, color: `#gr${String(finStamp).slice(-5)}` })
      .expect(201);
    const gradesReportExam = await request(server).post('/api/v1/exams/exam-enrollments').set(admin)
      .send({
        name: `Grades Report Exam ${finStamp}`,
        test_date: '2096-08-20',
        group_id: finGroup.body.id,
        subject_id: finSubject.body.id,
        final_grade: 100,
        grading_type: 'absolute',
        grades: [
          { grade_settings_id: gradesReportGrade.body.id, min_value: 0, max_value: 100 },
        ],
      })
      .expect(201);
    await request(server).put(`/api/v1/exams/exam-grades/${gradesReportExam.body.id}`).set(admin)
      .send({
        academic_year_id: finYear.body.id,
        scores: [{ student_id: finStudentId, grade: 88, attend: true }],
      })
      .expect(200);

    await request(server).get('/api/v1/reports/students-grades').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.data).toEqual([]);
        expect(body.totals.count).toBe(0);
      });

    await request(server).get('/api/v1/reports/students-grades')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        exam_id: gradesReportExam.body.id,
        month: '2096-08',
        min_grade: 50,
        max_grade: 100,
        student_ids: finStudentId,
      })
      .set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.totals.count).toBe(1);
        expect(body.data).toHaveLength(1);
        expect(body.data[0].grade_value).toBe(88);
        expect(body.data[0].student_id).toBe(finStudentId);
        expect(body.data[0].test_id).toBe(gradesReportExam.body.id);
        expect(body.data[0].grade_name).toContain('Grades Report Band');
        expect(body.data[0].exam_date).toBe('2096-08-20');
      });

    await request(server).get('/api/v1/reports/students-grades/pdf')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        exam_id: gradesReportExam.body.id,
        month: '2096-08',
        min_grade: 50,
        max_grade: 100,
        student_ids: finStudentId,
      })
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="students-grades-report\.pdf"/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).get('/api/v1/reports/students-grades')
      .query({ academic_year_id: finYear.body.id, group_id: finGroup.body.id })
      .set(teacher)
      .expect(403);

    await request(server).get('/api/v1/reports/students-grades').expect(401);

    await request(server).delete(`/api/v1/exams/exam-enrollments/${gradesReportExam.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/grades/${gradesReportGrade.body.id}`).set(admin).expect(204);

    // Phase 7.6 reports.daily-follow-up: JSON + bounded PDF dataset/totals + cell gate
    // Spatie: View Student Daily Follow Up Report → reports.daily-follow-up:view
    const dfuSession = await source.query(
      `INSERT INTO group_sessions
        (group_id, teacher_id, subject_id, academic_year_id, session_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, '2096-08-15 10:30:00', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [finGroup.body.id, finTeacher.body.id, finSubject.body.id, finYear.body.id],
    ) as { insertId: number };
    const dfuSessionId = String(dfuSession.insertId);
    const dfuHw = await request(server).post('/api/v1/settings/homework-statuses').set(admin)
      .send({ name: `DFU HW ${finStamp}`, color: `#a${String(finStamp).slice(-5)}` }).expect(201);
    const dfuBeh = await request(server).post('/api/v1/settings/behaviors').set(admin)
      .send({ name: `DFU Beh ${finStamp}`, color: `#b${String(finStamp).slice(-5)}` }).expect(201);
    const dfuStudy = await request(server).post('/api/v1/settings/daily-studies').set(admin)
      .send({ name: `DFU Study ${finStamp}`, color: `#c${String(finStamp).slice(-5)}` }).expect(201);
    const dfuRow = await source.query(
      `INSERT INTO daily_follow_ups
        (group_session_id, student_id, homework_status_id, student_behavior_id, daily_study_id,
         academic_year_id, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'ok', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [
        dfuSessionId,
        finStudentId,
        dfuHw.body.id,
        dfuBeh.body.id,
        dfuStudy.body.id,
        finYear.body.id,
      ],
    ) as { insertId: number };

    await request(server).get('/api/v1/reports/daily-follow-up').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.meta.per_page).toBe(10);
        expect(body.totals.count).toBeGreaterThanOrEqual(1);
      });

    await request(server).get('/api/v1/reports/daily-follow-up')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        month: '2096-08',
        student_ids: finStudentId,
      })
      .set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.totals.count).toBe(1);
        expect(body.data).toHaveLength(1);
        expect(body.data[0].id).toBe(String(dfuRow.insertId));
        expect(body.data[0].session_date).toBe('2096-08-15 10:30');
        expect(body.data[0].note).toBe('ok');
      });

    await request(server).get('/api/v1/reports/daily-follow-up/pdf')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        month: '2096-08',
        student_ids: finStudentId,
      })
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="daily-follow-up-report\.pdf"/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).get('/api/v1/reports/daily-follow-up')
      .query({ academic_year_id: finYear.body.id })
      .set(teacher)
      .expect(403);

    await request(server).get('/api/v1/reports/daily-follow-up').expect(401);

    await source.query(`DELETE FROM daily_follow_ups WHERE group_session_id = ?`, [dfuSessionId]);
    await source.query(`DELETE FROM group_sessions WHERE id = ?`, [dfuSessionId]);
    await request(server).delete(`/api/v1/settings/daily-studies/${dfuStudy.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/behaviors/${dfuBeh.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/homework-statuses/${dfuHw.body.id}`).set(admin).expect(204);

    // Phase 7.6 reports.schedules: JSON + bounded PDF dataset/totals + cell gate
    // Spatie: View Schedules Report → reports.schedules:view
    const schedRow = await source.query(
      `INSERT INTO group_schedules
        (group_id, subject_id, day_of_week, start_time, end_time, created_at, updated_at)
       VALUES (?, ?, 2, '10:00:00', '11:00:00', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [finGroup.body.id, finSubject.body.id],
    ) as { insertId: number };

    await request(server).get('/api/v1/reports/schedules').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.meta.per_page).toBe(10);
        expect(body.totals.count).toBeGreaterThanOrEqual(1);
      });

    await request(server).get('/api/v1/reports/schedules')
      .query({ academic_year_id: finYear.body.id, group_id: finGroup.body.id })
      .set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.totals.count).toBeGreaterThanOrEqual(1);
        expect(body.data.some((row: { id: string }) => row.id === String(schedRow.insertId))).toBe(true);
      });

    await request(server).get('/api/v1/reports/schedules/pdf')
      .query({ academic_year_id: finYear.body.id, group_id: finGroup.body.id })
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="schedules-report\.pdf"/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).get('/api/v1/reports/schedules/pdf')
      .query({ academic_year_id: finYear.body.id })
      .set(teacher)
      .expect(403);

    await request(server).get('/api/v1/reports/schedules')
      .query({ academic_year_id: finYear.body.id })
      .set(teacher)
      .expect(403);

    await request(server).get('/api/v1/reports/schedules').expect(401);

    await source.query(`DELETE FROM group_schedules WHERE id = ?`, [schedRow.insertId]);

    // Phase 7.6 reports.full-report: JSON + bounded PDF composite + cell gate
    // Spatie: View Full Report → reports.full-report:view
    const fullSession = await source.query(
      `INSERT INTO group_sessions
        (group_id, teacher_id, subject_id, academic_year_id, session_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, '2096-09-12 09:00:00', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [finGroup.body.id, finTeacher.body.id, finSubject.body.id, finYear.body.id],
    ) as { insertId: number };
    const fullSessionId = String(fullSession.insertId);
    await source.query(
      `INSERT INTO student_attendances
        (group_session_id, student_id, active, created_at, updated_at)
       VALUES (?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [fullSessionId, finStudentId],
    );
    const fullHw = await request(server).post('/api/v1/settings/homework-statuses').set(admin)
      .send({ name: `Full HW ${finStamp}`, color: `#d${String(finStamp).slice(-5)}` }).expect(201);
    const fullBeh = await request(server).post('/api/v1/settings/behaviors').set(admin)
      .send({ name: `Full Beh ${finStamp}`, color: `#e${String(finStamp).slice(-5)}` }).expect(201);
    const fullStudy = await request(server).post('/api/v1/settings/daily-studies').set(admin)
      .send({ name: `Full Study ${finStamp}`, color: `#f${String(finStamp).slice(-5)}` }).expect(201);
    await source.query(
      `INSERT INTO daily_follow_ups
        (group_session_id, student_id, homework_status_id, student_behavior_id, daily_study_id,
         academic_year_id, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'full-ok', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [fullSessionId, finStudentId, fullHw.body.id, fullBeh.body.id, fullStudy.body.id, finYear.body.id],
    );
    const fullGradeSetting = await request(server).post('/api/v1/settings/grades').set(admin)
      .send({ name: `Full Band ${finStamp}`, color: `#1${String(finStamp).slice(-5)}` }).expect(201);
    const fullExam = await request(server).post('/api/v1/exams/exam-enrollments').set(admin)
      .send({
        name: `Full Exam ${finStamp}`,
        test_date: '2096-09-20',
        group_id: finGroup.body.id,
        subject_id: finSubject.body.id,
        final_grade: 100,
        grading_type: 'absolute',
        grades: [{ grade_settings_id: fullGradeSetting.body.id, min_value: 0, max_value: 100 }],
      })
      .expect(201);
    await request(server).put(`/api/v1/exams/exam-grades/${fullExam.body.id}`).set(admin)
      .send({
        academic_year_id: finYear.body.id,
        scores: [{ student_id: finStudentId, grade: 91, attend: true }],
      })
      .expect(200);

    await request(server).get('/api/v1/reports/full-report').set(admin).expect(200)
      .expect(({ body }) => {
        expect(body.sessions.meta.per_page).toBe(10);
        expect(body.grades.meta.per_page).toBe(10);
        expect(body.sessions.totals.count).toBe(0);
        expect(body.grades.totals.count).toBe(0);
      });

    await request(server).get('/api/v1/reports/full-report')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        month: '2096-09',
        student_ids: finStudentId,
      })
      .set(admin)
      .expect(200)
      .expect(({ body }) => {
        expect(body.sessions.totals.count).toBe(1);
        expect(body.sessions.data).toHaveLength(1);
        expect(body.sessions.data[0].group_session_id).toBe(fullSessionId);
        expect(body.sessions.data[0].student_id).toBe(finStudentId);
        expect(body.sessions.data[0].session_date).toBe('2096-09-12 09:00');
        expect(body.sessions.data[0].attendance_active).toBe(true);
        expect(body.sessions.data[0].note).toBe('full-ok');
        expect(body.grades.totals.count).toBe(1);
        expect(body.grades.data).toHaveLength(1);
        expect(body.grades.data[0].student_id).toBe(finStudentId);
        expect(body.grades.data[0].grade_value).toBe(91);
      });

    await request(server).get('/api/v1/reports/full-report/pdf')
      .query({
        academic_year_id: finYear.body.id,
        group_id: finGroup.body.id,
        month: '2096-09',
        student_ids: finStudentId,
      })
      .set(admin)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', /attachment; filename="full-student-report\.pdf"/)
      .expect(200)
      .expect(({ body }) => {
        expect((body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
      });

    await request(server).get('/api/v1/reports/full-report/pdf')
      .query({ academic_year_id: finYear.body.id, group_id: finGroup.body.id })
      .set(teacher)
      .expect(403);

    await request(server).get('/api/v1/reports/full-report')
      .query({ academic_year_id: finYear.body.id, group_id: finGroup.body.id })
      .set(teacher)
      .expect(403);

    await request(server).get('/api/v1/reports/full-report').expect(401);

    await source.query(`DELETE FROM daily_follow_ups WHERE group_session_id = ?`, [fullSessionId]);
    await source.query(`DELETE FROM student_attendances WHERE group_session_id = ?`, [fullSessionId]);
    await source.query(`DELETE FROM group_sessions WHERE id = ?`, [fullSessionId]);
    await request(server).delete(`/api/v1/exams/exam-enrollments/${fullExam.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/grades/${fullGradeSetting.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/daily-studies/${fullStudy.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/behaviors/${fullBeh.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/homework-statuses/${fullHw.body.id}`).set(admin).expect(204);

    // Phase 7.7 integrations.notifications: student list + mark-as-seen (HTTP only; Echo/Pusher deferred)
    const studentLogin = await request(server).post('/api/v1/auth/login')
      .send({ identifier: 'runtime-student', password: 'nest-php-laravel-fixture', remember: false })
      .expect(201);
    const student = { Authorization: `Bearer ${studentLogin.body.token}` };
    const notifRow = await source.query(
      `INSERT INTO notifications (student_id, message, seen, created_at, updated_at)
       VALUES (1, 'exam grade updated', 0, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
    ) as { insertId: number };
    const notifId = String(notifRow.insertId);

    await request(server).get('/api/v1/integrations/notifications').set(student).expect(200)
      .expect(({ body }) => {
        expect(body.totals.unread_count).toBeGreaterThanOrEqual(1);
        expect(body.data.some((row: { id: string; seen: boolean }) => row.id === notifId && row.seen === false)).toBe(true);
      });

    await request(server).post(`/api/v1/integrations/notifications/${notifId}/mark-as-seen`)
      .set(student)
      .expect(201)
      .expect({ success: true });

    await request(server).get('/api/v1/integrations/notifications').set(student).expect(200)
      .expect(({ body }) => {
        expect(body.data.some((row: { id: string }) => row.id === notifId)).toBe(false);
      });

    await request(server).get('/api/v1/integrations/notifications').set(admin).expect(403);
    await request(server).get('/api/v1/integrations/notifications').set(teacher).expect(403);
    await request(server).get('/api/v1/integrations/notifications').expect(401);

    await source.query(`DELETE FROM notifications WHERE id = ?`, [notifId]);

    // Phase 7.7 integrations.file-manager: bounded shared-public-disk operations behind a separate flag/cells.
    await request(server).get('/api/v1/integrations/file-manager').set(admin).expect(200)
      .expect(({ body }) => expect(Array.isArray(body.entries)).toBe(true));
    await request(server).get('/api/v1/integrations/file-manager').set(teacher).expect(403);
    await request(server).post('/api/v1/integrations/file-manager/directories').set(admin)
      .send({ path: 'e2e-files' })
      .expect(201)
      .expect({ path: 'e2e-files', type: 'directory' });
    const managedPdf = Buffer.from('%PDF-1.7\nmanaged E2E fixture');
    await request(server).post('/api/v1/integrations/file-manager/upload').query({ path: 'e2e-files' })
      .set(admin)
      .attach('file', managedPdf, 'source.pdf')
      .expect(201)
      .expect(({ body }) => expect(body.relativePath).toBe('e2e-files/source.pdf'));
    await request(server).post('/api/v1/integrations/file-manager/upload').query({ path: 'e2e-files' })
      .set(admin)
      .attach('file', Buffer.from('<?php echo 1;'), 'shell.php')
      .expect(400);
    await request(server).get('/api/v1/integrations/file-manager').query({ path: 'e2e-files' })
      .set(admin)
      .expect(200)
      .expect(({ body }) => expect(body.entries).toEqual([
        expect.objectContaining({ name: 'source.pdf', path: 'e2e-files/source.pdf', type: 'file' }),
      ]));
    const managedDownload = await request(server).get('/api/v1/integrations/file-manager/file')
      .query({ path: 'e2e-files/source.pdf' })
      .set(admin)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(managedDownload.body).toEqual(managedPdf);
    await request(server).put('/api/v1/integrations/file-manager/move').set(admin)
      .send({ source_path: 'e2e-files/source.pdf', target_path: 'e2e-files/final.pdf' })
      .expect(200)
      .expect({ source_path: 'e2e-files/source.pdf', path: 'e2e-files/final.pdf' });
    await request(server).delete('/api/v1/integrations/file-manager').query({ path: 'e2e-files' })
      .set(admin)
      .expect(409);
    await request(server).delete('/api/v1/integrations/file-manager').query({ path: 'e2e-files/final.pdf' })
      .set(admin)
      .expect(204);
    await request(server).delete('/api/v1/integrations/file-manager').query({ path: 'e2e-files' })
      .set(admin)
      .expect(204);
    await request(server).get('/api/v1/integrations/file-manager').expect(401);

    await request(server).delete(`/api/v1/groups/student-groups/${finGroup.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/groups/groups/${finGroup.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/people/teachers/${finTeacher.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/subjects/${finSubject.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/classrooms/${finClassroom.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/study-classes/${finStudyClass.body.id}`).set(admin).expect(204);
    await request(server).delete(`/api/v1/settings/academic-years/${finYear.body.id}`).set(admin).expect(204);
  }, 180_000);

  it('reverts only Phase 5A, reapplies it, then drops only the acknowledged disposable schema', async () => {
    await app?.close();
    app = undefined;
    const legacyBefore = await legacySurface(source);
    await source.undoLastMigration({ transaction: 'all' });
    const [remainingAuthz] = await root.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = ? AND table_name LIKE 'authz\\_%'`, [schema]);
    expect(remainingAuthz).toEqual([]);
    expect(await legacySurface(source)).toEqual(legacyBefore);
    await source.runMigrations({ transaction: 'all' });
    expect((await baseTables(root, schema)).filter((table) => table.startsWith('authz_'))).toHaveLength(18);
    await source.destroy();
    const dropSource = createAuthorizationMigrationDataSource('drop');
    await dropSource.initialize();
    try { await dropAuthorizationDisposableSchema(dropSource); } finally { await dropSource.destroy(); }
    dropped = true;
    const [gone] = await root.query(`SELECT schema_name FROM information_schema.schemata WHERE schema_name = ?`, [schema]);
    expect(gone).toEqual([]);
    const sharedFingerprintAfter = await schemaFingerprint(root, sharedSchema);
    // eslint-disable-next-line no-console
    console.log(`shared_schema_fingerprint_after=${sharedFingerprintAfter}`);
    expect(sharedFingerprintAfter).toBe(sharedFingerprintBefore);
  }, 120_000);
});

function assertSafetyEnvironment(host: string | undefined, port: number, password: string | undefined): asserts password is string {
  if (host !== '127.0.0.1' || port !== 33307 || !password) throw new Error('Authorization E2E is locked to explicit disposable credentials on 127.0.0.1:33307.');
  const expected: Record<string, string> = {
    AUTHZ_E2E_SCHEMA_ACK: schema,
    AUTHZ_E2E_CREATE_ACK: `create-${schema}`,
    AUTHZ_E2E_DROP_ACK: `drop-${schema}`,
    AUTHZ_MIGRATIONS_ALLOWED: 'true',
    AUTHZ_MIGRATIONS_TARGET_ACK: schema,
    AUTHZ_MIGRATIONS_RUN_ACK: `run-${schema}`,
    AUTHZ_MIGRATIONS_REVERT_ACK: `revert-${schema}`,
    AUTHZ_MIGRATIONS_DROP_ACK: `drop-${schema}`,
    AUTHZ_DB_HOST: '127.0.0.1', AUTHZ_DB_PORT: '33307', AUTHZ_DB_DATABASE: schema, AUTHZ_DB_USERNAME: 'root', AUTHZ_DB_SSL: 'false',
  };
  for (const [key, value] of Object.entries(expected)) if (process.env[key] !== value) throw new Error(`Missing exact ${key} disposable acknowledgement.`);
  if (process.env.AUTHZ_DB_PASSWORD !== password) throw new Error('Authorization migration and E2E credentials must identify the same disposable target.');
}

function assertExactDockerTarget(): void {
  const inspected = JSON.parse(execFileSync('docker', ['inspect', 'courses-nestjs-dev-db', '--format', '{{json .}}'], { encoding: 'utf8' })) as {
    State?: { Running?: boolean }; HostConfig?: { PortBindings?: Record<string, Array<{ HostIp?: string; HostPort?: string }>> };
  };
  const binding = inspected.HostConfig?.PortBindings?.['3306/tcp'];
  if (inspected.State?.Running !== true || binding?.length !== 1 || binding[0].HostIp !== '127.0.0.1' || binding[0].HostPort !== '33307') {
    throw new Error('The exact courses-nestjs-dev-db container/loopback port binding was not verified.');
  }
}

async function seedSyntheticAuthorizationCatalog(source: DataSource): Promise<void> {
  await source.query(`INSERT INTO authz_resources (id,resource_key,parent_resource_id,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
    (1,'root',NULL,'Root','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (2,'courses',1,'Courses','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (3,'course.lessons',2,'Course lessons','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (4,'authorization.roles',NULL,'Authorization roles','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_closure VALUES
    (1,1,0),(2,2,0),(1,2,1),(3,3,0),(2,3,1),(1,3,2),(4,4,0)`);
  await source.query(`INSERT INTO authz_actions (id,action_key,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
    (1,'read','Read','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),(2,'update','Update','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_actions (id,resource_id,action_id,permission_key,status,row_version,created_at,updated_at) VALUES
    (1,1,1,'root:read','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (2,2,1,'courses:read','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (3,2,2,'courses:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (4,3,2,'course.lessons:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (5,1,2,'root:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (7,4,2,'authorization.roles:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_scope_definitions (id,scope_key,provider_key,value_kind,status,row_version,created_at,updated_at)
    VALUES (1,'campus','campus.ids','uint64','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_action_scopes VALUES (3,1),(4,1)`);
  await source.query(`INSERT INTO authz_roles
    (id,role_key,principal_type,display_name,role_kind,status,valid_from,expires_at,is_super_administrator,is_protected,row_version,created_at,updated_at) VALUES
    (1,'admin.super','admin','Super','job_title_primary','active','2020-01-01',NULL,1,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (2,'teacher.base','teacher','Teacher','job_title_primary','active','2020-01-01',NULL,0,0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (3,'teacher.reader','teacher','Reader','additional','active','2020-01-01',NULL,0,0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (4,'teacher.lead','teacher','Lead','job_title_primary','active','2020-01-01',NULL,0,0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (5,'teacher.unassigned','teacher','Unassigned','additional','active','2020-01-01',NULL,0,0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (6,'teacher.scheduled_exposure','teacher','Scheduled exposure','additional','active','2020-01-01',NULL,0,0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (7,'teacher.scheduled_fanout','teacher','Scheduled fanout','additional','active','2020-01-01',NULL,0,0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_job_titles (id,job_title_key,principal_type,display_name,primary_role_id,status,is_protected,row_version,created_at,updated_at) VALUES
    (1,'admin.super','admin','Super',1,'active',1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (2,'teacher.base','teacher','Teacher',2,'active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (3,'teacher.lead','teacher','Lead',4,'active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_principals
    (principal_type,principal_id,primary_job_title_id,authorization_status,is_protected,authorization_version,row_version,created_at,updated_at) VALUES
    ('admin',1,1,'active',1,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),('admin',2,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    ('teacher',10,2,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),('teacher',11,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    ('teacher',12,NULL,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_principal_role_assignments
    (id,principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at) VALUES
    (1,'admin',1,1,'primary',1,'2020-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3)),
    (2,'teacher',10,2,'primary',2,'2020-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3)),
    (3,'teacher',11,3,'additional',NULL,'2020-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3)),
    (4,'teacher',12,3,'additional',NULL,'2020-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_role_decisions (role_id,resource_action_id,effect,row_version,created_at,updated_at) VALUES
    (1,1,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),(1,5,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (2,2,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (3,3,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),(3,5,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_assignment_scope_values VALUES (3,1,'7'),(4,1,'8')`);
}

async function seedRuntimeAuthorizationFixture(source: DataSource): Promise<void> {
  const manifest: AuthorizationCatalogManifest = {
    version: 'runtime.test.v1',
    resources: [
      { key: 'root', parentKey: null, displayName: 'Root' },
      { key: 'reports.track-financials', parentKey: 'root', displayName: 'Track financials report' },
    ],
    actions: [{ key: 'view', displayName: 'View' }],
    scopes: [],
    cells: [
      { resourceKey: 'root', actionKey: 'view', permissionKey: 'root:view', requiredScopeKeys: [] },
      { resourceKey: 'reports.track-financials', actionKey: 'view', permissionKey: 'reports.track-financials:view', requiredScopeKeys: [] },
    ],
    roles: [
      { key: 'admin.super', displayName: 'Super', principalType: 'admin', kind: 'job_title_primary', protected: true,
        superAdministrator: true, decisions: [{ resourceKey: 'root', actionKey: 'view', effect: 'allow' }] },
      { key: 'teacher.reader', displayName: 'Teacher viewer', principalType: 'teacher', kind: 'additional', protected: false,
        superAdministrator: false, decisions: [{ resourceKey: 'reports.track-financials', actionKey: 'view', effect: 'allow' }] },
      { key: 'student.runtime-viewer', displayName: 'Student viewer', principalType: 'student', kind: 'job_title_primary', protected: false,
        superAdministrator: false, decisions: [{ resourceKey: 'reports.track-financials', actionKey: 'view', effect: 'allow' }] },
    ],
    jobTitles: [
      { key: 'admin.super', displayName: 'Super', principalType: 'admin', primaryRoleKey: 'admin.super', protected: true },
      { key: 'student.runtime-viewer', displayName: 'Student viewer', principalType: 'student', primaryRoleKey: 'student.runtime-viewer', protected: false },
    ],
    legacyGuardPrincipalTypes: [
      { guardName: 'admin', principalType: 'admin' },
      { guardName: 'teacher', principalType: 'teacher' },
      { guardName: 'student', principalType: 'student' },
    ],
    legacyRoleMappings: [],
    legacyPermissionMappings: [
      { guardName: 'admin', legacyPermissionId: '700', legacyPermissionName: 'View Track Financials Report', permissionKey: 'reports.track-financials:view' },
      { guardName: 'teacher', legacyPermissionId: '701', legacyPermissionName: 'View Track Financials Report', permissionKey: 'reports.track-financials:view' },
      { guardName: 'student', legacyPermissionId: '702', legacyPermissionName: 'View Track Financials Report', permissionKey: 'reports.track-financials:view' },
    ],
    explicitSuperLegacyRoles: [],
    bootstrapSuperAdministrator: { principalType: 'admin', principalId: '1', jobTitleKey: 'admin.super' },
  };
  expect(validateAuthorizationCatalog(manifest)).toEqual([]);

  const passwordHash = '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi';
  await source.query(`INSERT INTO admins (id,name,code,user_name,password,active) VALUES (1,'Runtime Admin','runtime-admin','runtime-admin',?,1)`, [passwordHash]);
  await source.query(`INSERT INTO teachers (id,name,code,user_name,password,active) VALUES (11,'Runtime Teacher','runtime-teacher','runtime-teacher',?,1)`, [passwordHash]);
  await source.query(`INSERT INTO students (id,name,code,user_name,password,active) VALUES (1,'Runtime Student','runtime-student','runtime-student',?,1)`, [passwordHash]);
  await source.query(`INSERT INTO authz_resources
    (id,resource_key,parent_resource_id,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
    (10,'reports.track-financials',1,'Track financials report','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_closure VALUES (10,10,0),(1,10,1)`);
  await source.query(`INSERT INTO authz_actions
    (id,action_key,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
    (10,'view','View','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_actions
    (id,resource_id,action_id,permission_key,status,row_version,created_at,updated_at) VALUES
    (10,1,10,'root:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (11,10,10,'reports.track-financials:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_roles
    (id,role_key,principal_type,display_name,role_kind,status,valid_from,expires_at,is_super_administrator,is_protected,row_version,created_at,updated_at) VALUES
    (10,'student.runtime-viewer','student','Student viewer','job_title_primary','active','2020-01-01',NULL,0,0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_job_titles
    (id,job_title_key,principal_type,display_name,primary_role_id,status,is_protected,row_version,created_at,updated_at) VALUES
    (10,'student.runtime-viewer','student','Student viewer',10,'active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_principals
    (principal_type,principal_id,primary_job_title_id,authorization_status,is_protected,authorization_version,row_version,created_at,updated_at) VALUES
    ('student',1,10,'active',0,1,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_principal_role_assignments
    (id,principal_type,principal_id,role_id,assignment_kind,job_title_id,valid_from,expires_at,revoked_at,revoke_reason,row_version,created_at) VALUES
    (10,'student',1,10,'primary',10,'2020-01-01',NULL,NULL,NULL,1,UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_role_decisions (role_id,resource_action_id,effect,row_version,created_at,updated_at) VALUES
    (1,10,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (3,11,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (10,11,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_legacy_permission_maps
    (legacy_guard_name,legacy_permission_id,legacy_permission_name,resource_action_id,source_fingerprint,manifest_version,mapped_at) VALUES
    ('admin',700,'View Track Financials Report',3,UNHEX(SHA2('poison-admin',256)),'runtime.test.v1',UTC_TIMESTAMP(3)),
    ('teacher',701,'View Track Financials Report',3,UNHEX(SHA2('poison-teacher',256)),'runtime.test.v1',UTC_TIMESTAMP(3)),
    ('student',702,'View Track Financials Report',3,UNHEX(SHA2('poison-student',256)),'runtime.test.v1',UTC_TIMESTAMP(3))`);

  await source.query(`INSERT INTO authz_resources
    (id,resource_key,parent_resource_id,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
    (20,'authorization.system',NULL,'Authorization system','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (21,'authorization.catalog',NULL,'Authorization catalog','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (22,'authorization.job_titles',NULL,'Authorization job titles','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (23,'authorization.principals',NULL,'Authorization principals','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (24,'authorization.assignments',NULL,'Authorization assignments','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (25,'authorization.audit',NULL,'Authorization audit','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_closure VALUES
    (20,20,0),(21,21,0),(22,22,0),(23,23,0),(24,24,0),(25,25,0)`);
  await source.query(`INSERT INTO authz_actions
    (id,action_key,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
    (20,'assign','Assign','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (21,'suspend','Suspend','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (22,'revoke','Revoke','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_actions
    (id,resource_id,action_id,permission_key,status,row_version,created_at,updated_at) VALUES
    (20,20,10,'authorization.system:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (21,21,10,'authorization.catalog:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (22,22,10,'authorization.job_titles:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (23,4,10,'authorization.roles:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (24,23,10,'authorization.principals:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (25,25,10,'authorization.audit:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (26,22,20,'authorization.job_titles:assign','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (27,23,21,'authorization.principals:suspend','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (28,24,22,'authorization.assignments:revoke','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_role_decisions (role_id,resource_action_id,effect,row_version,created_at,updated_at) VALUES
    (1,20,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,21,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,22,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,23,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,24,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,25,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,26,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,7,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,27,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,28,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);

  await source.query(`INSERT INTO authz_resources
    (id,resource_key,parent_resource_id,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
    (30,'settings.departments',NULL,'Departments','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (35,'settings.languages',NULL,'Languages','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (36,'settings.general',NULL,'General Settings','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (40,'settings.types',NULL,'Types','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (50,'settings.academic-years',NULL,'Academic Years','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (60,'settings.study-classes',NULL,'Study Classes','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (70,'settings.subjects',NULL,'Subjects','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (80,'settings.classrooms',NULL,'Classrooms','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (90,'settings.behaviors',NULL,'Behaviors','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (100,'settings.homework-statuses',NULL,'Homework Statuses','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (110,'settings.payment-statuses',NULL,'Payment Statuses','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (120,'settings.expense-types',NULL,'Expense Types','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (130,'settings.grades',NULL,'Grades','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (140,'settings.daily-studies',NULL,'Daily Studies','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (150,'settings.subject-grades',NULL,'Subject Grades','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (160,'settings.total-grades',NULL,'Total Grades','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (170,'people.teachers',NULL,'Teachers','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (180,'people.students',NULL,'Students','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (190,'people.admins',NULL,'Admins','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (200,'groups.groups',NULL,'Groups','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (210,'groups.student-groups',NULL,'Student Groups','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (220,'groups.group-schedules',NULL,'Group Schedules','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (230,'groups.group-sessions',NULL,'Group Sessions','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (240,'exams.exam-enrollments',NULL,'Exam Enrollments','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (250,'exams.exam-grades',NULL,'Exam Grades','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (260,'financials.student-transactions',NULL,'Student Transactions','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (270,'financials.teacher-transactions',NULL,'Teacher Transactions','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (280,'financials.group-transactions',NULL,'Group Transactions','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (290,'financials.expenses',NULL,'Expenses','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (300,'reports.students-payments',1,'Students payments report','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (301,'reports.attendance-absence',1,'Attendance absence report','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (302,'reports.students-grades',1,'Students grades report','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (303,'reports.daily-follow-up',1,'Daily follow-up report','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (304,'reports.schedules',1,'Schedules report','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (305,'reports.full-report',1,'Full student report','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (310,'integrations.notifications',NULL,'Notifications','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (320,'integrations.file-manager',1,'File Manager','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_closure VALUES (30,30,0),(35,35,0),(36,36,0),(40,40,0),(50,50,0),(60,60,0),(70,70,0),(80,80,0),(90,90,0),(100,100,0),(110,110,0),(120,120,0),(130,130,0),(140,140,0),(150,150,0),(160,160,0),(170,170,0),(180,180,0),(190,190,0),(200,200,0),(210,210,0),(220,220,0),(230,230,0),(240,240,0),(250,250,0),(260,260,0),(270,270,0),(280,280,0),(290,290,0),(300,300,0),(1,300,1),(301,301,0),(1,301,1),(302,302,0),(1,302,1),(303,303,0),(1,303,1),(304,304,0),(1,304,1),(305,305,0),(1,305,1),(310,310,0),(320,320,0),(1,320,1)`);
  await source.query(`INSERT INTO authz_actions
    (id,action_key,display_name,status,sort_order,row_version,created_at,updated_at) VALUES
    (30,'create','Create','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (31,'delete','Delete','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (32,'attendance','Attendance','active',0,1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_resource_actions
    (id,resource_id,action_id,permission_key,status,row_version,created_at,updated_at) VALUES
    (30,30,10,'settings.departments:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (31,30,30,'settings.departments:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (32,30,2,'settings.departments:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (33,30,31,'settings.departments:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (35,35,10,'settings.languages:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (36,35,30,'settings.languages:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (37,35,2,'settings.languages:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (38,35,31,'settings.languages:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (39,36,10,'settings.general:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (34,36,2,'settings.general:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (40,40,10,'settings.types:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (41,40,30,'settings.types:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (42,40,2,'settings.types:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (43,40,31,'settings.types:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (50,50,10,'settings.academic-years:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (51,50,30,'settings.academic-years:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (52,50,2,'settings.academic-years:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (53,50,31,'settings.academic-years:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (60,60,10,'settings.study-classes:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (61,60,30,'settings.study-classes:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (62,60,2,'settings.study-classes:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (63,60,31,'settings.study-classes:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (70,70,10,'settings.subjects:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (71,70,30,'settings.subjects:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (72,70,2,'settings.subjects:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (73,70,31,'settings.subjects:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (80,80,10,'settings.classrooms:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (81,80,30,'settings.classrooms:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (82,80,2,'settings.classrooms:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (83,80,31,'settings.classrooms:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (90,90,10,'settings.behaviors:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (91,90,30,'settings.behaviors:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (92,90,2,'settings.behaviors:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (93,90,31,'settings.behaviors:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (100,100,10,'settings.homework-statuses:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (101,100,30,'settings.homework-statuses:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (102,100,2,'settings.homework-statuses:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (103,100,31,'settings.homework-statuses:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (110,110,10,'settings.payment-statuses:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (111,110,30,'settings.payment-statuses:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (112,110,2,'settings.payment-statuses:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (113,110,31,'settings.payment-statuses:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (120,120,10,'settings.expense-types:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (121,120,30,'settings.expense-types:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (122,120,2,'settings.expense-types:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (123,120,31,'settings.expense-types:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (130,130,10,'settings.grades:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (131,130,30,'settings.grades:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (132,130,2,'settings.grades:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (133,130,31,'settings.grades:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (140,140,10,'settings.daily-studies:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (141,140,30,'settings.daily-studies:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (142,140,2,'settings.daily-studies:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (143,140,31,'settings.daily-studies:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (150,150,10,'settings.subject-grades:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (151,150,30,'settings.subject-grades:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (152,150,2,'settings.subject-grades:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (153,150,31,'settings.subject-grades:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (160,160,10,'settings.total-grades:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (161,160,30,'settings.total-grades:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (162,160,2,'settings.total-grades:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (163,160,31,'settings.total-grades:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (170,170,10,'people.teachers:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (171,170,30,'people.teachers:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (172,170,2,'people.teachers:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (173,170,31,'people.teachers:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (180,180,10,'people.students:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (181,180,30,'people.students:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (182,180,2,'people.students:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (183,180,31,'people.students:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (190,190,10,'people.admins:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (191,190,30,'people.admins:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (192,190,2,'people.admins:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (193,190,31,'people.admins:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (200,200,10,'groups.groups:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (201,200,30,'groups.groups:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (202,200,2,'groups.groups:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (203,200,31,'groups.groups:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (210,210,10,'groups.student-groups:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (211,210,30,'groups.student-groups:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (212,210,2,'groups.student-groups:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (213,210,31,'groups.student-groups:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (220,220,10,'groups.group-schedules:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (221,220,30,'groups.group-schedules:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (222,220,2,'groups.group-schedules:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (223,220,31,'groups.group-schedules:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (230,230,10,'groups.group-sessions:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (231,230,30,'groups.group-sessions:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (232,230,2,'groups.group-sessions:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (233,230,31,'groups.group-sessions:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (234,230,32,'groups.group-sessions:attendance','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (240,240,10,'exams.exam-enrollments:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (241,240,30,'exams.exam-enrollments:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (242,240,2,'exams.exam-enrollments:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (243,240,31,'exams.exam-enrollments:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (250,250,10,'exams.exam-grades:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (251,250,2,'exams.exam-grades:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (252,250,31,'exams.exam-grades:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (260,260,10,'financials.student-transactions:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (261,260,30,'financials.student-transactions:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (262,260,2,'financials.student-transactions:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (263,260,31,'financials.student-transactions:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (270,270,10,'financials.teacher-transactions:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (271,270,30,'financials.teacher-transactions:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (272,270,2,'financials.teacher-transactions:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (273,270,31,'financials.teacher-transactions:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (280,280,10,'financials.group-transactions:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (281,280,30,'financials.group-transactions:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (282,280,2,'financials.group-transactions:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (283,280,31,'financials.group-transactions:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (290,290,10,'financials.expenses:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (291,290,30,'financials.expenses:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (292,290,2,'financials.expenses:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (293,290,31,'financials.expenses:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (300,300,10,'reports.students-payments:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (301,301,10,'reports.attendance-absence:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (302,302,10,'reports.students-grades:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (303,303,10,'reports.daily-follow-up:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (304,304,10,'reports.schedules:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (305,305,10,'reports.full-report:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (310,310,10,'integrations.notifications:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (311,310,2,'integrations.notifications:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (320,320,10,'integrations.file-manager:view','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (321,320,30,'integrations.file-manager:create','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (322,320,2,'integrations.file-manager:update','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (323,320,31,'integrations.file-manager:delete','active',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
  await source.query(`INSERT INTO authz_role_decisions (role_id,resource_action_id,effect,row_version,created_at,updated_at) VALUES
    (1,30,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,31,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,32,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,33,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,35,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,36,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,37,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,38,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,39,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,34,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,40,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,41,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,42,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,43,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,50,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,51,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,52,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,53,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,60,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,61,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,62,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,63,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,70,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,71,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,72,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,73,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,80,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,81,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,82,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,83,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,90,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,91,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,92,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,93,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,100,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,101,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,102,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,103,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,110,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,111,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,112,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,113,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,120,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,121,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,122,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,123,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,130,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,131,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,132,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,133,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,140,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,141,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,142,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,143,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,150,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,151,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,152,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,153,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,160,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,161,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,162,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,163,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,170,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,171,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,172,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,173,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,180,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,181,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,182,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,183,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,190,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,191,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,192,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,193,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,200,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,201,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,202,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,203,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,210,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,211,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,212,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,213,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,220,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,221,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,222,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,223,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,230,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,231,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,232,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,233,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,234,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,240,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,241,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,242,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,243,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,250,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,251,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,252,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,260,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,261,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,262,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,263,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,270,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,271,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,272,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,273,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,280,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,281,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,282,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,283,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,290,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,291,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,292,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,293,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,320,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,321,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,322,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (1,323,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (10,310,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)),
    (10,311,'allow',1,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`);
}

function transactionService(
  source: DataSource,
  cache = { evictPrincipal: async () => undefined },
  authority: AuthorizationMutationAuthorityPort = { recompute: async () => ({ allowed: true, actorScopePlan: [{ dimensions: [] }] }) },
): AuthorizationTransactionService {
  return new AuthorizationTransactionService(source, new AuthorizationAuditWriter(), authority, cache);
}

async function scalar(source: DataSource, sql: string): Promise<string> {
  const rows = await source.query(sql) as Raw[];
  return String(rows[0].value);
}

async function legacySurface(source: DataSource): Promise<unknown> {
  return source.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()
    AND (table_name IN ('migrations','nest_migrations','auth_sessions','auth_login_attempts') OR table_name NOT LIKE 'authz\\_%') ORDER BY table_name`);
}

async function baseTables(connection: Connection, database: string): Promise<string[]> {
  const [rows] = await connection.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE' ORDER BY table_name`, [database]);
  return normalize(rows).map((row) => String(row.table_name));
}

async function schemaFingerprint(connection: Connection, database: string): Promise<string> {
  const queries = [
    `SELECT 'table' kind,table_name a,engine b,table_collation c,NULL d,NULL e FROM information_schema.tables WHERE table_schema = ?`,
    `SELECT 'column' kind,table_name a,column_name b,column_type c,is_nullable d,COALESCE(column_default,'<NULL>') e FROM information_schema.columns WHERE table_schema = ?`,
    `SELECT 'index' kind,table_name a,index_name b,seq_in_index c,column_name d,non_unique e FROM information_schema.statistics WHERE table_schema = ?`,
    `SELECT 'fk' kind,table_name a,constraint_name b,referenced_table_name c,delete_rule d,update_rule e FROM information_schema.referential_constraints WHERE constraint_schema = ?`,
    `SELECT 'check' kind,tc.table_name a,tc.constraint_name b,cc.check_clause c,NULL d,NULL e FROM information_schema.table_constraints tc JOIN information_schema.check_constraints cc ON cc.constraint_schema=tc.constraint_schema AND cc.constraint_name=tc.constraint_name WHERE tc.table_schema = ? AND tc.constraint_type='CHECK'`,
    `SELECT 'trigger' kind,event_object_table a,trigger_name b,event_manipulation c,action_timing d,action_statement e FROM information_schema.triggers WHERE trigger_schema = ?`,
  ];
  const all: Raw[] = [];
  for (const query of queries) { const [rows] = await connection.query(query, [database]); all.push(...normalize(rows)); }
  all.sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return createHash('sha256').update(JSON.stringify(all)).digest('hex');
}

function normalize(rows: unknown): Raw[] {
  return (rows as Raw[]).map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value])));
}
