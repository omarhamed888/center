import { DataSource } from 'typeorm';
import { StructuredLogger } from '../../observability/structured-logger.service';
import { PROMOTE_STUDENTS_LOCK_KEY } from './promote-students.constants';
import { PromoteStudentsService } from './promote-students.service';

describe('PromoteStudentsService', () => {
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
    return new PromoteStudentsService(source, logger);
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('parses group type and number like Laravel', () => {
    const service = buildService(jest.fn());
    expect(service.determineGroupType('مجموعة بنين')).toBe('boys');
    expect(service.determineGroupType('مجموعة بنات')).toBe('girls');
    expect(service.determineGroupType('أخرى')).toBe('other');
    expect(service.extractGroupNumber('صف (4 / 2)')).toBe('2');
    expect(service.extractGroupNumber('no number')).toBeNull();
  });

  it('refuses shared baseline schema without allowSharedSchema', () => {
    const source = {
      options: { database: 'courses_nestjs_dev' },
      query: jest.fn(),
    } as unknown as DataSource;
    const service = new PromoteStudentsService(source, logger);
    expect(() => service.assertSafeTarget('courses_nestjs_dev')).toThrow('shared schema');
    expect(() => service.assertSafeTarget('courses_nestjs_dev', true)).not.toThrow();
  });

  it('returns locked=false when advisory lock is busy', async () => {
    const query = jest.fn().mockResolvedValueOnce([{ acquired: 0 }]);
    const result = await buildService(query).run({
      oldYearId: '1',
      newYearId: '2',
    });
    expect(result.locked).toBe(false);
    expect(result.skipped_reason).toBe('lock_busy');
    expect(query).toHaveBeenCalledWith(
      'SELECT GET_LOCK(?, 0) AS acquired',
      [PROMOTE_STUDENTS_LOCK_KEY],
    );
  });

  it('assigns gender for class 1-3 and number for class 4-5; graduates class 6+', async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM academic_years')) return [{ id: 1 }, { id: 2 }];
      if (sql.includes('FROM student_groups sg')) {
        return [
          { student_id: 10, study_class_id: 2, group_name: 'بنين أ' },
          { student_id: 11, study_class_id: 4, group_name: 'صف (4 / 1)' },
          { student_id: 12, study_class_id: 6, group_name: 'سادس' },
          { student_id: 13, study_class_id: null, group_name: '' },
        ];
      }
      if (sql.includes('g.study_class_id AS study_class_id')) {
        return [
          { id: 101, study_class_id: 3, name: 'بنين ب' },
          { id: 102, study_class_id: 5, name: 'صف (5 / 1)' },
        ];
      }
      if (sql.includes('SELECT id FROM student_groups')) return [];
      if (sql.startsWith('INSERT INTO student_groups')) return { insertId: 1 };
      throw new Error(`Unexpected SQL: ${sql}`);
    });

    const result = await buildService(query).run({
      oldYearId: '1',
      newYearId: '2',
    });
    expect(result.locked).toBe(true);
    expect(result.source_enrollments).toBe(4);
    expect(result.promoted).toBe(2);
    expect(result.graduated).toBe(1);
    expect(result.skipped_no_class).toBe(1);
    expect(result.unassigned).toBe(0);
  });

  it('dry-run does not upsert student_groups', async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('GET_LOCK')) return [{ acquired: 1 }];
      if (sql.includes('RELEASE_LOCK')) return [{ released: 1 }];
      if (sql.includes('FROM academic_years')) return [{ id: 1 }, { id: 2 }];
      if (sql.includes('FROM student_groups sg')) {
        return [{ student_id: 10, study_class_id: 2, group_name: 'بنين أ' }];
      }
      if (sql.includes('g.study_class_id AS study_class_id')) {
        return [{ id: 101, study_class_id: 3, name: 'بنين ب' }];
      }
      if (sql.startsWith('INSERT') || sql.startsWith('UPDATE')) {
        throw new Error('dry-run must not mutate');
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    });
    const result = await buildService(query).run({
      oldYearId: '1',
      newYearId: '2',
      dryRun: true,
    });
    expect(result.dry_run).toBe(true);
    expect(result.promoted).toBe(1);
  });

  it('assignGroup matches gender and number', () => {
    const service = buildService(jest.fn());
    const map = new Map([
      [3, [{ id: '101', name: 'بنين', type: 'boys' as const, number: null }]],
      [5, [{ id: '201', name: 'صف (5 / 2)', type: 'other' as const, number: '2' }]],
    ]);
    expect(service.assignGroup(2, 3, 'مجموعة بنين', map)).toBe('101');
    expect(service.assignGroup(4, 5, 'صف (4 / 2)', map)).toBe('201');
    expect(service.assignGroup(4, 5, 'صف (4 / 9)', map)).toBeNull();
  });
});
