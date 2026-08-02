import { createAuthMigrationDataSource, ensureLaravelMigrationLedger } from './auth-migration.data-source';

describe('auth migration data source', () => {
  it('refuses migration setup without the explicit allowed gate', () => {
    expect(() => createAuthMigrationDataSource({ NEST_DB_HOST: '127.0.0.1', NEST_DB_PORT: '33307', NEST_DB_DATABASE: 'courses_nestjs_auth_e2e', NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: 'local' })).toThrow('NEST_MIGRATIONS_ALLOWED');
  });

  it('keeps synchronize and migrationsRun disabled, validates SSL, and uses a separate ledger', () => {
    const source = createAuthMigrationDataSource({ NEST_MIGRATIONS_ALLOWED: 'true', NEST_MIGRATIONS_TARGET_ACK: 'courses_nestjs_auth_e2e', NEST_DB_HOST: '127.0.0.1', NEST_DB_PORT: '33307', NEST_DB_DATABASE: 'courses_nestjs_auth_e2e', NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: 'local', NEST_DB_SSL: 'false' });
    expect(source.options).toMatchObject({ synchronize: false, migrationsRun: false, database: 'courses_nestjs_auth_e2e', migrationsTableName: 'nest_migrations', timezone: 'Z' });
  });

  it.each([
    { NEST_MIGRATIONS_ALLOWED: 'true', NEST_MIGRATIONS_TARGET_ACK: 'courses_nestjs_auth_e2e', NEST_DB_HOST: '127.0.0.1', NEST_DB_PORT: '33307', NEST_DB_DATABASE: 'courses_nestjs_dev', NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: 'local', NEST_DB_SSL: 'false' },
    { NEST_MIGRATIONS_ALLOWED: 'true', NEST_MIGRATIONS_TARGET_ACK: 'courses_nestjs_auth_e2e', NEST_DB_HOST: 'db', NEST_DB_PORT: '33307', NEST_DB_DATABASE: 'courses_nestjs_auth_e2e', NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: 'local', NEST_DB_SSL: 'false' },
    { NEST_MIGRATIONS_ALLOWED: 'true', NEST_MIGRATIONS_TARGET_ACK: 'courses_nestjs_auth_e2e', NEST_DB_HOST: '127.0.0.1', NEST_DB_PORT: '3306', NEST_DB_DATABASE: 'courses_nestjs_auth_e2e', NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: 'local', NEST_DB_SSL: 'false' },
  ])('refuses non-disposable migration targets', (environment) => expect(() => createAuthMigrationDataSource(environment)).toThrow('restricted'));

  it('requires an exact target acknowledgement and explicit TLS choice', () => {
    const environment = { NEST_MIGRATIONS_ALLOWED: 'true', NEST_DB_HOST: '127.0.0.1', NEST_DB_PORT: '33307', NEST_DB_DATABASE: 'courses_nestjs_auth_e2e', NEST_DB_USERNAME: 'root', NEST_DB_PASSWORD: 'local' };
    expect(() => createAuthMigrationDataSource(environment)).toThrow('NEST_MIGRATIONS_TARGET_ACK');
    expect(() => createAuthMigrationDataSource({ ...environment, NEST_MIGRATIONS_TARGET_ACK: 'courses_nestjs_auth_e2e' })).toThrow('NEST_DB_SSL');
  });

  it('creates Laravel migration storage independently of the TypeORM ledger', async () => {
    const source = { query: jest.fn().mockResolvedValue(undefined) };
    await ensureLaravelMigrationLedger(source as any);
    expect(source.query).toHaveBeenCalledTimes(1);
    expect(source.query.mock.calls[0][0]).toContain('CREATE TABLE IF NOT EXISTS `migrations`');
    expect(source.query.mock.calls[0][0]).not.toContain('nest_migrations');
  });
});
