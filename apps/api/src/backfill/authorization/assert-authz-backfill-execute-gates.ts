import {
  AUTHORIZATION_MIGRATION_DATABASE,
  createAuthorizationMigrationDataSource,
} from '../../authorization/migration/authorization-migration.data-source';

/**
 * Execute-mode gates for Phase 9 backfill.
 *
 * Reuses the exact authorization migration acknowledgements and target lock —
 * no new weaker ack env vars are introduced.
 */
export function assertAuthorizationBackfillExecuteGates(
  environment: NodeJS.ProcessEnv = process.env,
): void {
  // Factory already enforces AUTHZ_MIGRATIONS_ALLOWED, TARGET_ACK, RUN_ACK,
  // and 127.0.0.1:33307/courses_nestjs_authz_e2e + explicit TLS.
  createAuthorizationMigrationDataSource('run', environment);
}

export function authorizationBackfillForbiddenTargets(): readonly string[] {
  return [
    'courses_nestjs_dev',
    'courses',
    'production',
    'staging',
    'mysql',
    AUTHORIZATION_MIGRATION_DATABASE === 'courses_nestjs_authz_e2e'
      ? 'courses_nestjs_auth_e2e'
      : AUTHORIZATION_MIGRATION_DATABASE,
  ];
}
