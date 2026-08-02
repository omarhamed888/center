import { createAuthMigrationDataSource, ensureLaravelMigrationLedger } from '../src/database/auth-migration.data-source';

async function main(): Promise<void> {
  const action = process.argv[2];
  if (!['run', 'revert'].includes(action)) throw new Error('Usage: migrate-auth-sessions.ts <run|revert>.');
  if (action === 'revert' && process.env.NEST_MIGRATIONS_REVERT_ACK !== 'revert-courses_nestjs_auth_e2e') {
    throw new Error('Set NEST_MIGRATIONS_REVERT_ACK=revert-courses_nestjs_auth_e2e to revert the disposable migration.');
  }
  const source = createAuthMigrationDataSource();
  await source.initialize();
  try {
    await ensureLaravelMigrationLedger(source);
    if (action === 'run') await source.runMigrations({ transaction: 'all' });
    else await source.undoLastMigration({ transaction: 'all' });
    console.log(`Auth session migration ${action} completed.`);
  } finally { await source.destroy(); }
}
void main();
