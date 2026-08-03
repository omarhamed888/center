import { DataSource } from 'typeorm';
import { StructuredLogger } from '../../observability/structured-logger.service';
import { CREATE_SESSIONS_LOCK_KEY } from './create-sessions.constants';
import { CreateSessionsService } from './create-sessions.service';

describe('CreateSessionsService', () => {
  const logger = {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    verbose: jest.fn(),
  } as unknown as StructuredLogger;

  function buildService(queryImpl: jest.Mock, transactionImpl?: jest.Mock) {
    const source = {
      options: { database: 'courses_nestjs_authz_e2e' },
      query: queryImpl,
      transaction: transactionImpl ?? (async (fn: (manager: { query: jest.Mock }) => Promise<unknown>) => (
        fn({ query: queryImpl })
      )),
    } as unknown as DataSource;
    return new CreateSessionsService(source, logger);
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('formats clock values like Laravel H:i / Y-m-d H:i', () => {
    const service = buildService(jest.fn());
    const now = new Date(2096, 7, 15, 10, 30, 45);
    expect(service.formatTimeHi(now)).toBe('10:30');
    expect(service.formatDateTimeHi(now)).toBe('2096-08-15 10:30');
  });

  it('refuses shared baseline schema without allowSharedSchema', () => {
    const source = {
      options: { database: 'courses_nestjs_dev' },
      query: jest.fn(),
    } as unknown as DataSource;
    const service = new CreateSessionsService(source, logger);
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
    expect(result.created).toBe(0);
    expect(query).toHaveBeenCalledWith('SELECT GET_LOCK(?, 0) AS acquired', [CREATE_SESSIONS_LOCK_KEY]);
  });

  it('creates a session idempotently and skips existing on second run', async () => {
    const now = new Date(2096, 7, 15, 10, 30, 0);
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM group_schedules')) {
        return [{
          schedule_id: 1,
          group_id: 10,
          subject_id: 20,
          academic_year_id: 30,
        }];
      }
      if (sql.includes('FROM group_teacher_subjects')) {
        return [{ teacher_id: 40 }];
      }
      if (sql.includes('FROM group_sessions')) {
        return [];
      }
      if (sql.includes('FROM student_groups')) {
        return [{ student_id: 50 }, { student_id: 51 }];
      }
      if (sql.startsWith('INSERT INTO group_sessions')) {
        return { insertId: 99 };
      }
      if (sql.startsWith('INSERT INTO student_attendances')) return {};
      if (sql.startsWith('INSERT INTO daily_follow_ups')) return {};
      throw new Error(`Unexpected SQL: ${sql}`);
    });

    const service = buildService(query);
    const first = await service.run({ clock: { now } });
    expect(first.locked).toBe(true);
    expect(first.matched).toBe(1);
    expect(first.created).toBe(1);
    expect(first.session_ids).toEqual(['99']);

    const querySecond = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM group_schedules')) {
        return [{
          schedule_id: 1,
          group_id: 10,
          subject_id: 20,
          academic_year_id: 30,
        }];
      }
      if (sql.includes('FROM group_teacher_subjects')) {
        return [{ teacher_id: 40 }];
      }
      if (sql.includes('FROM group_sessions')) {
        return [{ id: 99 }];
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const second = await buildService(querySecond).run({ clock: { now } });
    expect(second.created).toBe(0);
    expect(second.skipped_existing).toBe(1);
  });

  it('dry-run does not insert sessions', async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM group_schedules')) {
        return [{
          schedule_id: 1,
          group_id: 10,
          subject_id: 20,
          academic_year_id: 30,
        }];
      }
      if (sql.includes('FROM group_teacher_subjects')) return [{ teacher_id: 40 }];
      if (sql.includes('FROM group_sessions')) return [];
      if (sql.includes('FROM student_groups')) return [{ student_id: 50 }];
      if (sql.startsWith('INSERT')) throw new Error('dry-run must not insert');
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const result = await buildService(query).run({
      clock: { now: new Date(2096, 7, 15, 10, 30, 0) },
      dryRun: true,
    });
    expect(result.dry_run).toBe(true);
    expect(result.created).toBe(1);
    expect(result.session_ids).toEqual([]);
  });
});
