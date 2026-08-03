import { DataSource } from 'typeorm';
import { StructuredLogger } from '../../observability/structured-logger.service';
import { CREATE_STUDENT_PAYMENTS_LOCK_KEY } from './create-student-payments.constants';
import { CreateStudentPaymentsService } from './create-student-payments.service';

describe('CreateStudentPaymentsService', () => {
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
    return new CreateStudentPaymentsService(source, logger);
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('formats previous billing month like Laravel Y-m', () => {
    const service = buildService(jest.fn());
    expect(service.previousBillingMonth(new Date(2096, 7, 15, 10, 30, 0))).toBe('2096-07');
    expect(service.previousBillingMonth(new Date(2096, 0, 1, 0, 0, 0))).toBe('2095-12');
  });

  it('refuses shared baseline schema without allowSharedSchema', () => {
    const source = {
      options: { database: 'courses_nestjs_dev' },
      query: jest.fn(),
    } as unknown as DataSource;
    const service = new CreateStudentPaymentsService(source, logger);
    expect(() => service.assertSafeTarget('courses_nestjs_dev')).toThrow('shared schema');
    expect(() => service.assertSafeTarget('courses_nestjs_dev', true)).not.toThrow();
  });

  it('returns locked=false when advisory lock is busy', async () => {
    const query = jest.fn().mockResolvedValueOnce([{ acquired: 0 }]);
    const service = buildService(query);
    const result = await service.run({
      clock: { now: new Date(2096, 7, 15, 10, 30, 0) },
    });
    expect(result.locked).toBe(false);
    expect(result.details_created).toBe(0);
    expect(result.skipped_reason).toBe('lock_busy');
    expect(query).toHaveBeenCalledWith(
      'SELECT GET_LOCK(?, 0) AS acquired',
      [CREATE_STUDENT_PAYMENTS_LOCK_KEY],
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
    expect(result.locked).toBe(true);
    expect(result.skipped_reason).toBe('payment_type_not_monthly');
    expect(result.details_created).toBe(0);
  });

  it('creates details idempotently and skips students already billed', async () => {
    const now = new Date(2096, 7, 15, 10, 30, 0);
    let studentQueryCount = 0;
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM academic_years')) return [{ id: 30 }];
      if (sql.includes('FROM payment_settings')) return [{ name: 'monthly' }];
      if (sql.includes('FROM `groups`') || sql.includes('FROM \\`groups\\`')) {
        return [{ group_id: 10, academic_year_id: 30, payment_student: 150 }];
      }
      if (sql.includes('FROM students s')) {
        studentQueryCount += 1;
        if (studentQueryCount === 1) return [{ student_id: 50 }, { student_id: 51 }];
        return [];
      }
      if (sql.includes('FROM student_transactions') && sql.includes('SELECT id')) {
        return [];
      }
      if (sql.startsWith('INSERT INTO student_transactions')) {
        return { insertId: 80 };
      }
      if (sql.startsWith('INSERT INTO student_transaction_details')) {
        return { insertId: 900 + studentQueryCount };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });

    const service = buildService(query);
    const first = await service.run({ clock: { now } });
    expect(first.locked).toBe(true);
    expect(first.matched_groups).toBe(1);
    expect(first.details_created).toBe(2);
    expect(first.billing_month).toBe('2096-07');

    const second = await buildService(query).run({ clock: { now } });
    expect(second.details_created).toBe(0);
    expect(second.groups_skipped_no_students).toBe(1);
  });

  it('dry-run does not insert payments', async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM academic_years')) return [{ id: 30 }];
      if (sql.includes('FROM payment_settings')) return [{ name: 'monthly' }];
      if (sql.includes('FROM `groups`') || sql.includes("FROM \\`groups\\`")) {
        return [{ group_id: 10, academic_year_id: 30, payment_student: 150 }];
      }
      if (sql.includes('FROM students s')) return [{ student_id: 50 }];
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
