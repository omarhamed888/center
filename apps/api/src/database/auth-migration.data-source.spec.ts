import { createAuthMigrationDataSource } from './auth-migration.data-source';

describe('auth migration data source', () => {
  it('refuses migration setup without the explicit allowed gate', () => {
    expect(() => createAuthMigrationDataSource({ NEST_DB_HOST: '127.0.0.1', NEST_DB_PORT: '33307', NEST_DB_DATABASE: 'courses_nestjs_auth_e2e', NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: 'local' })).toThrow('NEST_MIGRATIONS_ALLOWED');
  });

  it('keeps synchronize and migrationsRun disabled even when explicitly gated', () => {
    const source = createAuthMigrationDataSource({ NEST_MIGRATIONS_ALLOWED: 'true', NEST_DB_HOST: '127.0.0.1', NEST_DB_PORT: '33307', NEST_DB_DATABASE: 'courses_nestjs_auth_e2e', NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: 'local' });
    expect(source.options).toMatchObject({ synchronize: false, migrationsRun: false, database: 'courses_nestjs_auth_e2e' });
  });
});
