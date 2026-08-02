import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { CreateAuthorizationKernel1720000000000 } from './1720000000000-create-authorization-kernel';

export const AUTHORIZATION_MIGRATION_DATABASE = 'courses_nestjs_authz_e2e';
export const AUTHORIZATION_MIGRATION_LEDGER = 'nest_authz_migrations';

export type AuthorizationMigrationOperation = 'run' | 'revert' | 'drop';

const operationAcknowledgements: Record<AuthorizationMigrationOperation, string> = {
  run: `run-${AUTHORIZATION_MIGRATION_DATABASE}`,
  revert: `revert-${AUTHORIZATION_MIGRATION_DATABASE}`,
  drop: `drop-${AUTHORIZATION_MIGRATION_DATABASE}`,
};

export function createAuthorizationMigrationDataSource(
  operation: AuthorizationMigrationOperation,
  environment: NodeJS.ProcessEnv = process.env,
): DataSource {
  if (environment.AUTHZ_MIGRATIONS_ALLOWED !== 'true') {
    throw new Error('Set AUTHZ_MIGRATIONS_ALLOWED=true to operate the authorization migration.');
  }
  if (environment.AUTHZ_MIGRATIONS_TARGET_ACK !== AUTHORIZATION_MIGRATION_DATABASE) {
    throw new Error(`Set AUTHZ_MIGRATIONS_TARGET_ACK=${AUTHORIZATION_MIGRATION_DATABASE}.`);
  }

  const acknowledgementName = `AUTHZ_MIGRATIONS_${operation.toUpperCase()}_ACK`;
  if (environment[acknowledgementName] !== operationAcknowledgements[operation]) {
    throw new Error(`Set ${acknowledgementName}=${operationAcknowledgements[operation]}.`);
  }

  for (const key of ['AUTHZ_DB_HOST', 'AUTHZ_DB_PORT', 'AUTHZ_DB_DATABASE', 'AUTHZ_DB_USERNAME', 'AUTHZ_DB_PASSWORD']) {
    if (!environment[key]) throw new Error(`Missing ${key} for the authorization migration data source.`);
  }
  if (
    environment.AUTHZ_DB_HOST !== '127.0.0.1'
    || Number(environment.AUTHZ_DB_PORT) !== 33307
    || environment.AUTHZ_DB_DATABASE !== AUTHORIZATION_MIGRATION_DATABASE
  ) {
    throw new Error(`Authorization migrations are restricted to 127.0.0.1:33307/${AUTHORIZATION_MIGRATION_DATABASE}.`);
  }
  if (!['true', 'false'].includes(environment.AUTHZ_DB_SSL ?? '')) {
    throw new Error('AUTHZ_DB_SSL must be explicitly true or false.');
  }

  return new DataSource({
    type: 'mysql',
    host: environment.AUTHZ_DB_HOST,
    port: Number(environment.AUTHZ_DB_PORT),
    username: environment.AUTHZ_DB_USERNAME,
    password: environment.AUTHZ_DB_PASSWORD,
    database: environment.AUTHZ_DB_DATABASE,
    synchronize: false,
    migrationsRun: false,
    migrations: [CreateAuthorizationKernel1720000000000],
    migrationsTableName: AUTHORIZATION_MIGRATION_LEDGER,
    timezone: 'Z',
    ssl: environment.AUTHZ_DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
}

/** Drops the schema itself (not merely its tables) after the drop-specific factory gate has succeeded. */
export async function dropAuthorizationDisposableSchema(source: DataSource): Promise<void> {
  const options = source.options;
  if (options.type !== 'mysql' || options.host !== '127.0.0.1' || Number(options.port) !== 33307
    || options.database !== AUTHORIZATION_MIGRATION_DATABASE) {
    throw new Error('Refusing to drop anything except the exact authorization disposable schema.');
  }
  await source.query(`DROP DATABASE \`${AUTHORIZATION_MIGRATION_DATABASE}\``);
}
