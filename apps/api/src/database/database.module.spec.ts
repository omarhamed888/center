import { DatabaseModule, createTypeOrmOptions } from './database.module';

describe('DatabaseModule', () => {
  it('omits TypeORM registration when the database is disabled', () => {
    expect(DatabaseModule.register(false).imports).toHaveLength(1);
  });

  it('adds TypeORM registration only when enabled without opening a connection', () => {
    expect(DatabaseModule.register(true).imports).toHaveLength(2);
    const config = { getOrThrow: jest.fn((key: string) => ({ NEST_DB_SSL: false, NEST_DB_HOST: 'db.internal', NEST_DB_PORT: 3306, NEST_DB_USERNAME: 'runtime', NEST_DB_PASSWORD: 'secret', NEST_DB_DATABASE: 'isolated' })[key]) } as any;
    expect(createTypeOrmOptions(config)).toMatchObject({ type: 'mysql', synchronize: false, migrationsRun: false, migrationsTableName: 'nest_migrations', timezone: 'Z' });
  });
});
