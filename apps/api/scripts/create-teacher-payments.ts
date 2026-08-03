/**
 * Explicit CLI for Phase 7.8 CreateTeacherPayments.
 *
 * Usage:
 *   NEST_COMMANDS_CREATE_TEACHER_PAYMENTS_ENABLED=true \
 *   NEST_DB_ENABLED=true ...db env... \
 *   npx ts-node scripts/create-teacher-payments.ts --execute [--dry-run]
 *
 * Never auto-runs from API boot. Refuses shared schema `courses_nestjs_dev`
 * unless NEST_CREATE_TEACHER_PAYMENTS_ALLOW_SHARED=true.
 *
 * Modern schema note: Laravel artisan still references dropped groups.teacher_id /
 * payment_teacher; Nest generates from group_teacher_subjects + subjects.payment_teacher.
 */
import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import { DataSource } from 'typeorm';
import { CreateTeacherPaymentsService } from '../src/commands/create-teacher-payments/create-teacher-payments.service';
import { StructuredLogger } from '../src/observability/structured-logger.service';

loadEnv({ path: resolve(process.cwd(), '../../.env'), override: false, quiet: true });
loadEnv({ path: resolve(process.cwd(), '.env'), override: false, quiet: true });

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  if (!args.has('--execute')) {
    throw new Error(
      'Refusing to run: pass --execute explicitly. '
        + 'Example: ts-node scripts/create-teacher-payments.ts --execute [--dry-run]',
    );
  }
  if (process.env.NEST_COMMANDS_CREATE_TEACHER_PAYMENTS_ENABLED !== 'true') {
    throw new Error('NEST_COMMANDS_CREATE_TEACHER_PAYMENTS_ENABLED=true is required.');
  }
  if (process.env.NEST_DB_ENABLED !== 'true') {
    throw new Error('NEST_DB_ENABLED=true is required.');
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
  const service = new CreateTeacherPaymentsService(source, logger);
  try {
    const result = await service.run({
      dryRun: args.has('--dry-run'),
      allowSharedSchema: process.env.NEST_CREATE_TEACHER_PAYMENTS_ALLOW_SHARED === 'true',
    });
    console.log(JSON.stringify({ event: 'create_teacher_payments_cli_result', ...result }));
    if (!result.locked) process.exitCode = 2;
  } finally {
    await source.destroy();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
