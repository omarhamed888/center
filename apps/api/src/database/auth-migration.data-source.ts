import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { CreateAuthSessions1710000000000 } from './migrations/1710000000000-create-auth-sessions';

export function createAuthMigrationDataSource(environment = process.env): DataSource {
  if (environment.NEST_MIGRATIONS_ALLOWED !== 'true') throw new Error('Set NEST_MIGRATIONS_ALLOWED=true to run auth session migrations.');
  if (environment.NEST_MIGRATIONS_TARGET_ACK !== 'courses_nestjs_auth_e2e') throw new Error('Set NEST_MIGRATIONS_TARGET_ACK=courses_nestjs_auth_e2e for the disposable migration target.');
  for (const key of ['NEST_DB_HOST', 'NEST_DB_PORT', 'NEST_DB_DATABASE', 'NEST_DB_USERNAME', 'NEST_DB_PASSWORD']) if (!environment[key]) throw new Error(`Missing ${key} for migration data source.`);
  if (environment.NEST_DB_HOST !== '127.0.0.1' || Number(environment.NEST_DB_PORT) !== 33307 || environment.NEST_DB_DATABASE !== 'courses_nestjs_auth_e2e') {
    throw new Error('Auth migrations are restricted to 127.0.0.1:33307/courses_nestjs_auth_e2e.');
  }
  if (!['true', 'false'].includes(environment.NEST_DB_SSL ?? '')) throw new Error('NEST_DB_SSL must be explicitly true or false for auth migrations.');
  return new DataSource({
    type: 'mysql', host: environment.NEST_DB_HOST, port: Number(environment.NEST_DB_PORT), username: environment.NEST_DB_USERNAME,
    password: environment.NEST_DB_PASSWORD, database: environment.NEST_DB_DATABASE, synchronize: false, migrationsRun: false,
    migrations: [CreateAuthSessions1710000000000], migrationsTableName: 'nest_migrations',
    timezone: 'Z', ssl: environment.NEST_DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
}

/** The legacy Laravel migration ledger is intentionally retained alongside TypeORM's ledger. */
export async function ensureLaravelMigrationLedger(source: DataSource): Promise<void> {
  await source.query(`CREATE TABLE IF NOT EXISTS \`migrations\` (
    \`id\` int unsigned NOT NULL AUTO_INCREMENT,
    \`migration\` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    \`batch\` int NOT NULL,
    PRIMARY KEY (\`id\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}
