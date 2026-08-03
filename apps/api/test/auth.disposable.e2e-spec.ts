import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { createHash } from 'crypto';
import { createConnection, type Connection } from 'mysql2/promise';
import * as request from 'supertest';
import { createAuthMigrationDataSource, ensureLaravelMigrationLedger } from '../src/database/auth-migration.data-source';
import { MySqlAuthRateLimitAdapter } from '../src/auth/auth-rate-limit.adapter';

const schema = 'courses_nestjs_auth_e2e';
const enabled = process.env.AUTH_E2E_DB_ENABLED === 'true';
const describeDisposable = enabled ? describe : describe.skip;

describeDisposable('Auth HTTP disposable-schema E2E', () => {
  let root: Connection; let app: INestApplication;
  const host = process.env.AUTH_E2E_DB_HOST; const port = Number(process.env.AUTH_E2E_DB_PORT); const password = process.env.AUTH_E2E_ROOT_PASSWORD;

  beforeAll(async () => {
    if (host !== '127.0.0.1' || port !== 33307 || !password) throw new Error('Auth E2E is restricted to 127.0.0.1:33307 with explicit disposable credentials.');
    root = await createConnection({ host, port, user: 'root', password, timezone: 'Z' });
    const [containerRows] = await root.query('SELECT @@hostname AS current_host');
    const containerCheck = containerRows as Array<{ current_host: string }>;
    if (!containerCheck[0]?.current_host) throw new Error('Unable to verify the explicitly named disposable MySQL target.');
    await root.query(`DROP DATABASE IF EXISTS \`${schema}\``);
    await root.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await root.query(`USE \`${schema}\``);
    for (const table of ['admins', 'teachers', 'students']) await root.query(`CREATE TABLE \`${table}\` (id bigint unsigned NOT NULL AUTO_INCREMENT, code varchar(255) NOT NULL, user_name varchar(255) NULL, password varchar(255) NOT NULL, active tinyint(1) NOT NULL DEFAULT 1, deleted_at timestamp NULL DEFAULT NULL, PRIMARY KEY (id), UNIQUE KEY \`${table}_code_unique\` (code)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    await root.query(`INSERT INTO \`admins\` (code, user_name, password, active) VALUES ('admin-1', 'admin', '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi', 1)`);

    Object.assign(process.env, { NEST_MIGRATIONS_ALLOWED: 'true', NEST_MIGRATIONS_TARGET_ACK: schema, NEST_DB_HOST: host, NEST_DB_PORT: String(port), NEST_DB_DATABASE: schema, NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: password, NEST_DB_SSL: 'false', NEST_DB_ENABLED: 'true', NEST_CORS_ORIGINS: 'http://localhost:8000' });
    const dataSource = createAuthMigrationDataSource(); await dataSource.initialize();
    try {
      // Laravel's ledger is created first and must survive TypeORM up/down/up unchanged.
      await ensureLaravelMigrationLedger(dataSource);
      await dataSource.query("INSERT INTO `migrations` (`migration`, `batch`) VALUES ('legacy_fixture', 7)");
      await dataSource.runMigrations({ transaction: 'all' }); await assertAuthSchema(root);
      const [ledgers] = await root.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = ? AND table_name IN ('migrations', 'nest_migrations') ORDER BY table_name`, [schema]);
      expect(normalizeRows(ledgers)).toEqual([{ table_name: 'migrations' }, { table_name: 'nest_migrations' }]);
      await assertLegacyLedger(dataSource);
      await dataSource.undoLastMigration({ transaction: 'all' });
      const [gone] = await root.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = ? AND table_name IN ('auth_sessions', 'auth_login_attempts')`, [schema]);
      expect(gone).toEqual([]);
      await assertLegacyLedger(dataSource);
      await dataSource.runMigrations({ transaction: 'all' }); await assertAuthSchema(root);
      await assertLegacyLedger(dataSource);
    } finally { await dataSource.destroy(); }
    const { createApplication } = await import('../src/main'); app = await createApplication(); await app.init();
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    if (root) {
      try {
        await root.query(`DROP DATABASE IF EXISTS \`${schema}\``);
        const [schemas] = await root.query('SELECT schema_name FROM information_schema.schemata WHERE schema_name = ?', [schema]);
        expect(schemas).toEqual([]);
        const [devTables] = await root.query(`SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = 'courses_nestjs_dev' AND table_type = 'BASE TABLE'`);
        expect(Number((devTables as Array<{ count: number }>)[0]?.count)).toBe(73);
      } finally { await root.end(); }
    }
  }, 120_000);

  it('issues an opaque token once, authenticates, confirms actual time, and revokes idempotently', async () => {
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: ' ADMIN ', password: 'nest-php-laravel-fixture', remember: false }).expect(201);
    expect(login.body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(login.body)).not.toContain('password');
    const auth = { Authorization: `Bearer ${login.body.token}` };
    await request(app.getHttpServer()).get('/api/v1/auth/me').set({ Authorization: `bEaReR ${login.body.token}` }).expect(200).expect(({ body }) => expect(body.principal).toEqual({ type: 'admin', id: '1' }));
    await request(app.getHttpServer()).get('/api/v1/auth/me').set({ Authorization: `Bearer ${login.body.token} extra` }).expect(401);
    await request(app.getHttpServer()).post('/api/v1/auth/password/confirm').set(auth).send({ password: 'nest-php-laravel-fixture' }).expect(201).expect(({ body }) => expect(body.confirmedAt).toBeTruthy());
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set(auth).expect(204);
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set(auth).expect(204);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set(auth).expect(401);
  });

  it('gates credential verification with the shared limiter until the failed-attempt row is cleared', async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: 'ADMIN', password: 'wrong-password', remember: false }).expect(401);
    }
    await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: 'admin', password: 'nest-php-laravel-fixture', remember: false }).expect(401);
    const [blockedRows] = await root.query('SELECT `attempt_count` FROM `auth_login_attempts`');
    expect((blockedRows as Array<{ attempt_count: number }>).some((row) => Number(row.attempt_count) === 255)).toBe(true);
    await root.query('DELETE FROM `auth_login_attempts`');
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: 'admin', password: 'nest-php-laravel-fixture', remember: false }).expect(201);
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set({ Authorization: `Bearer ${login.body.token}` }).expect(204);
  });

  it('invalidates expired, revoked, inactive, deleted, and password-changed sessions', async () => {
    const login = async (): Promise<{ token: string; hash: Buffer }> => {
      const response = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: 'admin', password: 'nest-php-laravel-fixture', remember: false }).expect(201);
      return { token: response.body.token, hash: createHash('sha256').update(response.body.token).digest() };
    };
    const expectRejected = (token: string) => request(app.getHttpServer()).get('/api/v1/auth/me').set({ Authorization: `Bearer ${token}` }).expect(401);

    const expired = await login();
    await root.query('UPDATE `auth_sessions` SET `expires_at` = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 SECOND) WHERE `token_hash` = ?', [expired.hash]);
    await expectRejected(expired.token);

    const revoked = await login();
    await root.query('UPDATE `auth_sessions` SET `revoked_at` = UTC_TIMESTAMP() WHERE `token_hash` = ?', [revoked.hash]);
    await expectRejected(revoked.token);

    const inactive = await login();
    try {
      await root.query('UPDATE `admins` SET `active` = 0 WHERE `id` = 1');
      await expectRejected(inactive.token);
    } finally { await root.query('UPDATE `admins` SET `active` = 1 WHERE `id` = 1'); }

    const deleted = await login();
    try {
      await root.query('UPDATE `admins` SET `deleted_at` = UTC_TIMESTAMP() WHERE `id` = 1');
      await expectRejected(deleted.token);
    } finally { await root.query('UPDATE `admins` SET `deleted_at` = NULL WHERE `id` = 1'); }

    const passwordChanged = await login();
    try {
      await root.query("UPDATE `admins` SET `password` = 'changed-password-hash' WHERE `id` = 1");
      await expectRejected(passwordChanged.token);
    } finally { await root.query("UPDATE `admins` SET `password` = '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi' WHERE `id` = 1"); }
  });

  it('slides ordinary idle expiry while preserving remember-session absolute expiry', async () => {
    const ordinary = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: 'admin', password: 'nest-php-laravel-fixture', remember: false }).expect(201);
    const ordinaryHash = createHash('sha256').update(ordinary.body.token).digest();
    await root.query('UPDATE `auth_sessions` SET `expires_at` = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 SECOND) WHERE `token_hash` = ?', [ordinaryHash]);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set({ Authorization: `Bearer ${ordinary.body.token}` }).expect(200);
    const [ordinaryRows] = await root.query('SELECT `expires_at` FROM `auth_sessions` WHERE `token_hash` = ?', [ordinaryHash]);
    expect((ordinaryRows as Array<{ expires_at: Date }>)[0].expires_at.getTime()).toBeGreaterThan(Date.now() + 7_100_000);

    const remembered = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: 'admin', password: 'nest-php-laravel-fixture', remember: true }).expect(201);
    const rememberedHash = createHash('sha256').update(remembered.body.token).digest();
    const [beforeRows] = await root.query('SELECT `expires_at` FROM `auth_sessions` WHERE `token_hash` = ?', [rememberedHash]);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set({ Authorization: `Bearer ${remembered.body.token}` }).expect(200);
    const [afterRows] = await root.query('SELECT `expires_at` FROM `auth_sessions` WHERE `token_hash` = ?', [rememberedHash]);
    expect((afterRows as Array<{ expires_at: Date }>)[0].expires_at.getTime()).toBe((beforeRows as Array<{ expires_at: Date }>)[0].expires_at.getTime());
  });

  it('enforces one shared five-failure window across adapters and clears it after success', async () => {
    const firstSource = createAuthMigrationDataSource(); const secondSource = createAuthMigrationDataSource();
    await Promise.all([firstSource.initialize(), secondSource.initialize()]);
    try {
      const first = new MySqlAuthRateLimitAdapter(firstSource); const second = new MySqlAuthRateLimitAdapter(secondSource); const key = '127.0.0.1\u0000shared-user'; const now = Date.now();
      const results = await Promise.all(Array.from({ length: 8 }, (_, index) => (index % 2 ? first : second).consume(key, now)));
      expect(results.filter(Boolean)).toHaveLength(5);
    } finally { await Promise.all([firstSource.destroy(), secondSource.destroy()]); }

    const restartedSource = createAuthMigrationDataSource(); await restartedSource.initialize();
    try {
      const restarted = new MySqlAuthRateLimitAdapter(restartedSource); const key = '127.0.0.1\u0000shared-user'; const now = Date.now();
      await expect(restarted.consume(key, now)).resolves.toBe(false);
      await restarted.clear(key);
      await expect(restarted.consume(key, now)).resolves.toBe(true);
      await restartedSource.query('UPDATE `auth_login_attempts` SET `reset_at` = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 SECOND)');
      (restarted as unknown as { cleanupCounter: number }).cleanupCounter = 99;
      await expect(restarted.consume('cleanup-trigger', now)).resolves.toBe(true);
      const expired = await restartedSource.query('SELECT COUNT(*) AS count FROM `auth_login_attempts` WHERE `reset_at` <= UTC_TIMESTAMP()') as Array<{ count: number }>;
      expect(Number(expired[0]?.count)).toBe(0);
    } finally { await restartedSource.destroy(); }
  });
});

async function assertAuthSchema(root: Connection): Promise<void> {
  const [columns] = await root.query(`SELECT table_name, column_name, column_type, is_nullable, column_default, collation_name
    FROM information_schema.columns WHERE table_schema = ? AND table_name IN ('auth_sessions', 'auth_login_attempts') ORDER BY table_name, ordinal_position`, [schema]);
  expect(normalizeRows(columns)).toEqual([
    column('auth_login_attempts', 'key_hash', 'binary(32)', 'NO', null, null),
    column('auth_login_attempts', 'attempt_count', 'tinyint unsigned', 'NO', null, null),
    column('auth_login_attempts', 'reset_at', 'timestamp', 'NO', null, null),
    column('auth_login_attempts', 'updated_at', 'timestamp', 'NO', null, null),
    column('auth_sessions', 'id', 'char(36)', 'NO', null, 'utf8mb4_unicode_ci'),
    column('auth_sessions', 'token_hash', 'binary(32)', 'NO', null, null),
    column('auth_sessions', 'credential_fingerprint', 'binary(32)', 'NO', null, null),
    column('auth_sessions', 'principal_type', "enum('admin','teacher','student')", 'NO', null, 'utf8mb4_unicode_ci'),
    column('auth_sessions', 'principal_id', 'bigint unsigned', 'NO', null, null),
    column('auth_sessions', 'remember', 'tinyint(1)', 'NO', '0', null),
    column('auth_sessions', 'issued_at', 'timestamp', 'NO', null, null),
    column('auth_sessions', 'last_seen_at', 'timestamp', 'NO', null, null),
    column('auth_sessions', 'expires_at', 'timestamp', 'NO', null, null),
    column('auth_sessions', 'confirmed_at', 'timestamp', 'YES', null, null),
    column('auth_sessions', 'revoked_at', 'timestamp', 'YES', null, null),
    column('auth_sessions', 'revoke_reason', 'varchar(64)', 'YES', null, 'utf8mb4_unicode_ci'),
    column('auth_sessions', 'session_version', 'int unsigned', 'NO', '1', null),
    column('auth_sessions', 'authorization_version', 'int unsigned', 'NO', '1', null),
    column('auth_sessions', 'updated_at', 'timestamp', 'YES', null, null),
  ]);
  const [indexes] = await root.query(`SELECT table_name, index_name, non_unique, seq_in_index, column_name
    FROM information_schema.statistics WHERE table_schema = ? AND table_name IN ('auth_sessions', 'auth_login_attempts')`, [schema]);
  expect(normalizeRows(indexes).sort(compareIndexRows)).toEqual([
    index('auth_login_attempts', 'auth_login_attempts_reset_at_index', 1, 1, 'reset_at'),
    index('auth_login_attempts', 'PRIMARY', 0, 1, 'key_hash'),
    index('auth_sessions', 'auth_sessions_expires_at_index', 1, 1, 'expires_at'),
    index('auth_sessions', 'auth_sessions_principal_active_index', 1, 1, 'principal_type'),
    index('auth_sessions', 'auth_sessions_principal_active_index', 1, 2, 'principal_id'),
    index('auth_sessions', 'auth_sessions_principal_active_index', 1, 3, 'revoked_at'),
    index('auth_sessions', 'auth_sessions_principal_active_index', 1, 4, 'expires_at'),
    index('auth_sessions', 'auth_sessions_token_hash_unique', 0, 1, 'token_hash'),
    index('auth_sessions', 'PRIMARY', 0, 1, 'id'),
  ].sort(compareIndexRows));
}

async function assertLegacyLedger(source: { query: (sql: string) => Promise<unknown> }): Promise<void> {
  await expect(source.query("SELECT `migration`, `batch` FROM `migrations` WHERE `migration` = 'legacy_fixture'")).resolves.toEqual([{ migration: 'legacy_fixture', batch: 7 }]);
}

function column(table_name: string, column_name: string, column_type: string, is_nullable: string, column_default: string | null, collation_name: string | null): Record<string, unknown> {
  return { table_name, column_name, column_type, is_nullable, column_default, collation_name };
}

function index(table_name: string, index_name: string, non_unique: number, seq_in_index: number, column_name: string): Record<string, unknown> {
  return { table_name, index_name, non_unique, seq_in_index, column_name };
}

function compareIndexRows(left: Record<string, unknown>, right: Record<string, unknown>): number {
  return `${left.table_name}\u0000${left.index_name}\u0000${left.seq_in_index}`.localeCompare(`${right.table_name}\u0000${right.index_name}\u0000${right.seq_in_index}`, 'en');
}

function normalizeRows(rows: unknown): Array<Record<string, unknown>> {
  return (rows as Array<Record<string, unknown>>).map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value])));
}
