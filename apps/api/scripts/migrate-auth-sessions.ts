import { createAuthMigrationDataSource } from '../src/database/auth-migration.data-source';

async function main(): Promise<void> {
  const action = process.argv[2];
  if (!['run', 'revert'].includes(action)) throw new Error('Usage: migrate-auth-sessions.ts <run|revert>.');
  const source = createAuthMigrationDataSource();
  await source.initialize();
  try {
    if (action === 'run') await source.runMigrations({ transaction: 'all' });
    else await source.undoLastMigration({ transaction: 'all' });
    console.log(`Auth session migration ${action} completed.`);
  } finally { await source.destroy(); }
}
void main();
