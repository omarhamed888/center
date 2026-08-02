import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { CreateAuthSessions1710000000000 } from './migrations/1710000000000-create-auth-sessions';

export function createAuthMigrationDataSource(environment = process.env): DataSource {
  if (environment.NEST_MIGRATIONS_ALLOWED !== 'true') throw new Error('Set NEST_MIGRATIONS_ALLOWED=true to run auth session migrations.');
  for (const key of ['NEST_DB_HOST', 'NEST_DB_PORT', 'NEST_DB_DATABASE', 'NEST_DB_USERNAME', 'NEST_DB_PASSWORD']) if (!environment[key]) throw new Error(`Missing ${key} for migration data source.`);
  return new DataSource({
    type: 'mysql', host: environment.NEST_DB_HOST, port: Number(environment.NEST_DB_PORT), username: environment.NEST_DB_USERNAME,
    password: environment.NEST_DB_PASSWORD, database: environment.NEST_DB_DATABASE, synchronize: false, migrationsRun: false,
    migrations: [CreateAuthSessions1710000000000],
  });
}
