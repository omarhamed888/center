import { DataSource } from 'typeorm';
import { StructuredLogger } from '../../observability/structured-logger.service';
import { CREATE_TEACHER_PAYMENTS_LOCK_KEY } from './create-teacher-payments.constants';
import { CreateTeacherPaymentsService } from './create-teacher-payments.service';

describe('CreateTeacherPaymentsService', () => {
  const logger = {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    verbose: jest.fn(),
  } as unknown as StructuredLogger;

  function buildService(queryImpl: jest.Mock) {
    const source = {
      options: { database: 'courses_nestjs_authz_e2e' },
      query: queryImpl,
    } as unknown as DataSource;
    return new CreateTeacherPaymentsService(source, logger);
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('formats previous billing month like Y-m', () => {
    const service = buildService(jest.fn());
    expect(service.previousBillingMonth(new Date(2096, 7, 15, 10, 30, 0))).toBe('2096-07');
  });

  it('refuses shared baseline schema without allowSharedSchema', () => {
    const source = {
      options: { database: 'courses_nestjs_dev' },
      query: jest.fn(),
    } as unknown as DataSource;
    const service = new CreateTeacherPaymentsService(source, logger);
    expect(() => service.assertSafeTarget('courses_nestjs_dev')).toThrow('shared schema');
    expect(() => service.assertSafeTarget('courses_nestjs_dev', true)).not.toThrow();
  });

  it('returns locked=false when advisory lock is busy', async () => {
    const query = jest.fn().mockResolvedValueOnce([{ acquired: 0 }]);
    const result = await buildService(query).run({
      clock: { now: new Date(2096, 7, 15, 10, 30, 0) },
    });
    expect(result.locked).toBe(false);
    expect(result.skipped_reason).toBe('lock_busy');
    expect(query).toHaveBeenCalledWith(
      'SELECT GET_LOCK(?, 0) AS acquired',
      [CREATE_TEACHER_PAYMENTS_LOCK_KEY],
    );
  });

  it('skips when payment type is not monthly', async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM academic_years')) return [{ id: 30 }];
      if (sql.includes('FROM payment_settings')) return [{ name: 'session' }];
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const result = await buildService(query).run({
      clock: { now: new Date(2096, 7, 15, 10, 30, 0) },
    });
    expect(result.skipped_reason).toBe('payment_type_not_monthly');
    expect(result.details_created).toBe(0);
  });

  it('creates details idempotently and skips existing on second run', async () => {
    const now = new Date(2096, 7, 15, 10, 30, 0);
    const assignment = {
      group_id: 10,
      academic_year_id: 30,
      teacher_id: 40,
      subject_id: 20,
      payment_teacher: 300,
      payment_type: 'part_time',
    };

    const queryFirst = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM academic_years')) return [{ id: 30 }];
      if (sql.includes('FROM payment_settings')) return [{ name: 'monthly' }];
      if (sql.includes('FROM group_teacher_subjects') || sql.includes('INNER JOIN group_teacher_subjects')) {
        return [assignment];
      }
      if (sql.includes('FROM teacher_transaction_details')) return [];
      if (sql.includes('FROM teacher_transactions') && sql.includes('SELECT id')) return [];
      if (sql.startsWith('INSERT INTO teacher_transactions')) return { insertId: 70 };
      if (sql.startsWith('INSERT INTO teacher_transaction_details')) return { insertId: 701 };
      throw new Error(`Unexpected SQL: ${sql}`);
    });

    const first = await buildService(queryFirst).run({ clock: { now } });
    expect(first.locked).toBe(true);
    expect(first.matched_assignments).toBe(1);
    expect(first.details_created).toBe(1);
    expect(first.detail_ids).toEqual(['701']);
    expect(first.billing_month).toBe('2096-07');

    const querySecond = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM academic_years')) return [{ id: 30 }];
      if (sql.includes('FROM payment_settings')) return [{ name: 'monthly' }];
      if (sql.includes('INNER JOIN group_teacher_subjects')) return [assignment];
      if (sql.includes('FROM teacher_transaction_details')) return [{ id: 701 }];
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const second = await buildService(querySecond).run({ clock: { now } });
    expect(second.details_created).toBe(0);
    expect(second.skipped_existing).toBe(1);
  });

  it('dry-run does not insert payments', async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM academic_years')) return [{ id: 30 }];
      if (sql.includes('FROM payment_settings')) return [{ name: 'monthly' }];
      if (sql.includes('INNER JOIN group_teacher_subjects')) {
        return [{
          group_id: 10,
          academic_year_id: 30,
          teacher_id: 40,
          subject_id: 20,
          payment_teacher: 300,
          payment_type: 'part_time',
        }];
      }
      if (sql.includes('FROM teacher_transaction_details')) return [];
      if (sql.startsWith('INSERT')) throw new Error('dry-run must not insert');
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const result = await buildService(query).run({
      clock: { now: new Date(2096, 7, 15, 10, 30, 0) },
      dryRun: true,
    });
    expect(result.dry_run).toBe(true);
    expect(result.details_created).toBe(1);
    expect(result.detail_ids).toEqual([]);
  });
});
