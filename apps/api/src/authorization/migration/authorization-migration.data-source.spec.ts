import {
  AUTHORIZATION_MIGRATION_DATABASE,
  AUTHORIZATION_MIGRATION_LEDGER,
  AuthorizationMigrationOperation,
  createAuthorizationMigrationDataSource,
  dropAuthorizationDisposableSchema,
} from './authorization-migration.data-source';

const validEnvironment = (operation: AuthorizationMigrationOperation): NodeJS.ProcessEnv => ({
  AUTHZ_MIGRATIONS_ALLOWED: 'true',
  AUTHZ_MIGRATIONS_TARGET_ACK: AUTHORIZATION_MIGRATION_DATABASE,
  [`AUTHZ_MIGRATIONS_${operation.toUpperCase()}_ACK`]: `${operation}-${AUTHORIZATION_MIGRATION_DATABASE}`,
  AUTHZ_DB_HOST: '127.0.0.1',
  AUTHZ_DB_PORT: '33307',
  AUTHZ_DB_DATABASE: AUTHORIZATION_MIGRATION_DATABASE,
  AUTHZ_DB_USERNAME: 'root',
  AUTHZ_DB_PASSWORD: 'local-only',
  AUTHZ_DB_SSL: 'false',
});

describe('authorization migration data source', () => {
  it.each<AuthorizationMigrationOperation>(['run', 'revert', 'drop'])('requires a distinct %s acknowledgement', (operation) => {
    const environment = validEnvironment(operation);
    delete environment[`AUTHZ_MIGRATIONS_${operation.toUpperCase()}_ACK`];
    expect(() => createAuthorizationMigrationDataSource(operation, environment)).toThrow(`${operation.toUpperCase()}_ACK`);
  });

  it('requires the global gate and exact target acknowledgement', () => {
    const environment = validEnvironment('run');
    delete environment.AUTHZ_MIGRATIONS_ALLOWED;
    expect(() => createAuthorizationMigrationDataSource('run', environment)).toThrow('AUTHZ_MIGRATIONS_ALLOWED');
    environment.AUTHZ_MIGRATIONS_ALLOWED = 'true';
    environment.AUTHZ_MIGRATIONS_TARGET_ACK = 'courses_nestjs_dev';
    expect(() => createAuthorizationMigrationDataSource('run', environment)).toThrow('TARGET_ACK');
  });

  it.each([
    { AUTHZ_DB_HOST: 'localhost' },
    { AUTHZ_DB_PORT: '3306' },
    { AUTHZ_DB_DATABASE: 'courses_nestjs_dev' },
  ])('rejects every non-disposable target variant', (override) => {
    expect(() => createAuthorizationMigrationDataSource('run', { ...validEnvironment('run'), ...override })).toThrow('restricted');
  });

  it('requires an explicit TLS choice and uses only the dedicated ledger', () => {
    const environment = validEnvironment('run');
    delete environment.AUTHZ_DB_SSL;
    expect(() => createAuthorizationMigrationDataSource('run', environment)).toThrow('AUTHZ_DB_SSL');

    const source = createAuthorizationMigrationDataSource('run', validEnvironment('run'));
    expect(source.options).toMatchObject({
      database: AUTHORIZATION_MIGRATION_DATABASE,
      migrationsTableName: AUTHORIZATION_MIGRATION_LEDGER,
      migrationsRun: false,
      synchronize: false,
      timezone: 'Z',
    });
    expect(source.options.migrations).toHaveLength(1);
  });

  it('drops the schema itself only for an already exact-locked data source', async () => {
    const exact = { options: { type: 'mysql', host: '127.0.0.1', port: 33307, database: AUTHORIZATION_MIGRATION_DATABASE }, query: jest.fn() };
    await dropAuthorizationDisposableSchema(exact as any);
    expect(exact.query).toHaveBeenCalledWith(`DROP DATABASE \`${AUTHORIZATION_MIGRATION_DATABASE}\``);
    await expect(dropAuthorizationDisposableSchema({ ...exact, options: { ...exact.options, database: 'courses_nestjs_dev' } } as any)).rejects.toThrow('Refusing');
  });
});
