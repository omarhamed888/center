import {
  AuthorizationMigrationOperation,
  createAuthorizationMigrationDataSource,
  dropAuthorizationDisposableSchema,
} from '../src/authorization/migration/authorization-migration.data-source';

async function main(): Promise<void> {
  const operation = process.argv[2] as AuthorizationMigrationOperation;
  if (!['run', 'revert', 'drop'].includes(operation)) {
    throw new Error('Usage: migrate-authorization.ts <run|revert|drop>.');
  }

  const source = createAuthorizationMigrationDataSource(operation);
  await source.initialize();
  try {
    if (operation === 'run') await source.runMigrations({ transaction: 'all' });
    else if (operation === 'revert') await source.undoLastMigration({ transaction: 'all' });
    else await dropAuthorizationDisposableSchema(source);
    console.log(`Authorization migration ${operation} completed for the locked disposable target.`);
  } finally {
    await source.destroy();
  }
}

void main();
