import { AUTHORIZATION_MIGRATION_DATABASE } from '../../authorization/migration/authorization-migration.data-source';

export interface AuthzE2eSpatieDryRunGateResult {
  readonly ok: boolean;
  readonly skipReason: string | null;
  readonly nestDbLockedToAuthzE2e: boolean;
  readonly authzAcksPresent: boolean;
}

/**
 * Optional live Spatie read dry-run against disposable authz e2e.
 *
 * Requires existing AUTHZ migration acknowledgements AND NEST_DB pointing at
 * 127.0.0.1:33307/courses_nestjs_authz_e2e. When gates fail, callers must skip
 * (exit 0) — never fall back to shared schema.
 */
export function evaluateAuthzE2eSpatieDryRunGates(
  environment: NodeJS.ProcessEnv = process.env,
): AuthzE2eSpatieDryRunGateResult {
  const authzAcksPresent = environment.AUTHZ_MIGRATIONS_ALLOWED === 'true'
    && environment.AUTHZ_MIGRATIONS_TARGET_ACK === AUTHORIZATION_MIGRATION_DATABASE
    && environment.AUTHZ_MIGRATIONS_RUN_ACK === `run-${AUTHORIZATION_MIGRATION_DATABASE}`
    && environment.AUTHZ_DB_HOST === '127.0.0.1'
    && Number(environment.AUTHZ_DB_PORT) === 33307
    && environment.AUTHZ_DB_DATABASE === AUTHORIZATION_MIGRATION_DATABASE
    && (environment.AUTHZ_DB_SSL === 'true' || environment.AUTHZ_DB_SSL === 'false');

  const nestDbLockedToAuthzE2e = environment.NEST_DB_ENABLED === 'true'
    && environment.NEST_DB_HOST === '127.0.0.1'
    && Number(environment.NEST_DB_PORT) === 33307
    && environment.NEST_DB_DATABASE === AUTHORIZATION_MIGRATION_DATABASE
    && typeof environment.NEST_DB_USERNAME === 'string'
    && environment.NEST_DB_USERNAME.length > 0
    && typeof environment.NEST_DB_PASSWORD === 'string'
    && (environment.NEST_DB_SSL === 'true' || environment.NEST_DB_SSL === 'false');

  if (!authzAcksPresent && !nestDbLockedToAuthzE2e) {
    return {
      ok: false,
      skipReason: [
        'Skipped Phase 9 authz-e2e Spatie dry-run:',
        'set existing AUTHZ_MIGRATIONS_* acks (ALLOWED/TARGET_ACK/RUN_ACK + AUTHZ_DB_* @ 127.0.0.1:33307/courses_nestjs_authz_e2e)',
        `AND NEST_DB_ENABLED=true with NEST_DB_* pointing at 127.0.0.1:33307/${AUTHORIZATION_MIGRATION_DATABASE}.`,
        'Still dry-run only (read Spatie tables; write zero authz rows).',
      ].join(' '),
      nestDbLockedToAuthzE2e: false,
      authzAcksPresent: false,
    };
  }
  if (!authzAcksPresent) {
    return {
      ok: false,
      skipReason: 'Skipped: AUTHZ_MIGRATIONS_* acknowledgements / AUTHZ_DB_* disposable lock not fully set.',
      nestDbLockedToAuthzE2e,
      authzAcksPresent: false,
    };
  }
  if (!nestDbLockedToAuthzE2e) {
    return {
      ok: false,
      skipReason: `Skipped: NEST_DB_* must be enabled and locked to 127.0.0.1:33307/${AUTHORIZATION_MIGRATION_DATABASE}.`,
      nestDbLockedToAuthzE2e: false,
      authzAcksPresent: true,
    };
  }

  return {
    ok: true,
    skipReason: null,
    nestDbLockedToAuthzE2e: true,
    authzAcksPresent: true,
  };
}
