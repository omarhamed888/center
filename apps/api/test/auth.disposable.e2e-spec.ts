import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { createConnection, type Connection } from 'mysql2/promise';
import * as request from 'supertest';
import { createAuthMigrationDataSource } from '../src/database/auth-migration.data-source';

const schema = 'courses_nestjs_auth_e2e';
const enabled = process.env.AUTH_E2E_DB_ENABLED === 'true';
const describeDisposable = enabled ? describe : describe.skip;

describeDisposable('Auth HTTP disposable-schema E2E', () => {
  let root: Connection; let app: INestApplication;
  const host = process.env.AUTH_E2E_DB_HOST; const port = Number(process.env.AUTH_E2E_DB_PORT); const password = process.env.AUTH_E2E_ROOT_PASSWORD;

  beforeAll(async () => {
    if (host !== '127.0.0.1' || port !== 33307 || !password) throw new Error('Auth E2E is restricted to 127.0.0.1:33307 with explicit disposable credentials.');
    root = await createConnection({ host, port, user: 'root', password });
    const [containerRows] = await root.query('SELECT @@hostname AS current_host');
    const containerCheck = containerRows as Array<{ current_host: string }>;
    if (!containerCheck[0]?.current_host) throw new Error('Unable to verify the explicitly named disposable MySQL target.');
    await root.query(`DROP DATABASE IF EXISTS \`${schema}\``);
    await root.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await root.query(`USE \`${schema}\``);
    for (const table of ['admins', 'teachers', 'students']) await root.query(`CREATE TABLE \`${table}\` (id bigint unsigned NOT NULL AUTO_INCREMENT, code varchar(255) NOT NULL, user_name varchar(255) NULL, password varchar(255) NOT NULL, active tinyint(1) NOT NULL DEFAULT 1, deleted_at timestamp NULL DEFAULT NULL, PRIMARY KEY (id), UNIQUE KEY \`${table}_code_unique\` (code)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    await root.query(`INSERT INTO \`admins\` (code, user_name, password, active) VALUES ('admin-1', 'admin', '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi', 1)`);

    Object.assign(process.env, { NEST_MIGRATIONS_ALLOWED: 'true', NEST_DB_HOST: host, NEST_DB_PORT: String(port), NEST_DB_DATABASE: schema, NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: password, NEST_DB_SSL: 'false', NEST_DB_ENABLED: 'true', NEST_CORS_ORIGINS: 'http://localhost:8000' });
    const dataSource = createAuthMigrationDataSource(); await dataSource.initialize();
    await dataSource.runMigrations({ transaction: 'all' }); await dataSource.undoLastMigration({ transaction: 'all' }); await dataSource.runMigrations({ transaction: 'all' }); await dataSource.destroy();
    const { createApplication } = await import('../src/main'); app = await createApplication(); await app.init();
  });

  afterAll(async () => {
    await app?.close();
    if (root) { await root.query(`DROP DATABASE IF EXISTS \`${schema}\``); await root.end(); }
  });

  it('issues an opaque token once, authenticates, confirms actual time, and revokes idempotently', async () => {
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ identifier: ' ADMIN ', password: 'nest-php-laravel-fixture', remember: false }).expect(201);
    expect(login.body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(login.body)).not.toContain('password');
    const auth = { Authorization: `Bearer ${login.body.token}` };
    await request(app.getHttpServer()).get('/api/v1/auth/me').set(auth).expect(200).expect(({ body }) => expect(body.principal).toEqual({ type: 'admin', id: '1' }));
    await request(app.getHttpServer()).post('/api/v1/auth/password/confirm').set(auth).send({ password: 'nest-php-laravel-fixture' }).expect(201).expect(({ body }) => expect(body.confirmedAt).toBeTruthy());
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set(auth).expect(204);
    await request(app.getHttpServer()).post('/api/v1/auth/logout').set(auth).expect(204);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set(auth).expect(401);
  });
});
