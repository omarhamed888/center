/**
 * Explicit CLI for Phase 7.8 PromoteStudentsToNextClass.
 *
 * Usage:
 *   NEST_COMMANDS_PROMOTE_STUDENTS_ENABLED=true \
 *   NEST_DB_ENABLED=true ...db env... \
 *   npx ts-node scripts/promote-students.ts --execute --old-year-id=1 --new-year-id=2 [--dry-run]
 *
 * Never auto-runs from API boot. Refuses shared schema `courses_nestjs_dev`
 * unless NEST_PROMOTE_STUDENTS_ALLOW_SHARED=true.
 */
import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import { DataSource } from 'typeorm';
import { PromoteStudentsService } from '../src/commands/promote-students/promote-students.service';
import { StructuredLogger } from '../src/observability/structured-logger.service';

loadEnv({ path: resolve(process.cwd(), '../../.env'), override: false, quiet: true });
loadEnv({ path: resolve(process.cwd(), '.env'), override: false, quiet: true });

function readArg(args: string[], name: string): string | undefined {
  const prefix = `${name}=`;
  const hit = args.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const flags = new Set(argv);
  if (!flags.has('--execute')) {
    throw new Error(
      'Refusing to run: pass --execute explicitly. '
        + 'Example: ts-node scripts/promote-students.ts --execute '
        + '--old-year-id=1 --new-year-id=2 [--dry-run]',
    );
  }
  if (process.env.NEST_COMMANDS_PROMOTE_STUDENTS_ENABLED !== 'true') {
    throw new Error('NEST_COMMANDS_PROMOTE_STUDENTS_ENABLED=true is required.');
  }
  if (process.env.NEST_DB_ENABLED !== 'true') {
    throw new Error('NEST_DB_ENABLED=true is required.');
  }

  const oldYearId = readArg(argv, '--old-year-id');
  const newYearId = readArg(argv, '--new-year-id');
  if (!oldYearId || !newYearId) {
    throw new Error('--old-year-id and --new-year-id are required.');
  }

  const host = process.env.NEST_DB_HOST;
  const port = Number(process.env.NEST_DB_PORT);
  const database = process.env.NEST_DB_DATABASE;
  const username = process.env.NEST_DB_USERNAME;
  const password = process.env.NEST_DB_PASSWORD;
  if (!host || !port || !database || !username || password === undefined) {
    throw new Error('Missing NEST_DB_* connection settings.');
  }

  const source = new DataSource({
    type: 'mysql',
    host,
    port,
    username,
    password,
    database,
    timezone: 'Z',
    synchronize: false,
    migrationsRun: false,
    ssl: process.env.NEST_DB_SSL === 'true' ? {} : undefined,
  });

  await source.initialize();
  const logger = new StructuredLogger();
  const service = new PromoteStudentsService(source, logger);
  try {
    const result = await service.run({
      oldYearId,
      newYearId,
      dryRun: flags.has('--dry-run'),
      allowSharedSchema: process.env.NEST_PROMOTE_STUDENTS_ALLOW_SHARED === 'true',
    });
    console.log(JSON.stringify({ event: 'promote_students_cli_result', ...result }));
    if (!result.locked) process.exitCode = 2;
  } finally {
    await source.destroy();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
