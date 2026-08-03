import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { StructuredLogger } from '../../observability/structured-logger.service';
import {
  CREATE_SESSIONS_DEFAULT_DAILY_STUDY_ID,
  CREATE_SESSIONS_DEFAULT_HOMEWORK_STATUS_ID,
  CREATE_SESSIONS_DEFAULT_STUDENT_BEHAVIOR_ID,
  CREATE_SESSIONS_LOCK_KEY,
  CREATE_SESSIONS_SHARED_SCHEMA_BLOCKLIST,
} from './create-sessions.constants';

export type CreateSessionsClock = {
  now: Date;
};

export type CreateSessionsRunOptions = {
  clock?: CreateSessionsClock;
  /** When true, allow blocklisted shared schemas (tests / explicit ops only). */
  allowSharedSchema?: boolean;
  dryRun?: boolean;
};

export type CreateSessionsScheduleMatch = {
  schedule_id: string;
  group_id: string;
  subject_id: string;
  academic_year_id: string;
};

export type CreateSessionsResult = {
  locked: boolean;
  dry_run: boolean;
  current_date_time: string;
  day_of_week: number;
  current_time: string;
  matched: number;
  created: number;
  skipped_existing: number;
  skipped_no_teacher: number;
  skipped_no_students: number;
  session_ids: string[];
};

type RawSchedule = {
  schedule_id: string | number;
  group_id: string | number;
  subject_id: string | number;
  academic_year_id: string | number;
};

/**
 * Port of Laravel `app:create-sessions` (CreateSessions).
 * Idempotent per (group, teacher, subject, session_date, academic_year).
 * Uses MySQL advisory GET_LOCK — no Nest lock-table migration.
 */
@Injectable()
export class CreateSessionsService {
  constructor(
    private readonly source: DataSource,
    private readonly logger: StructuredLogger,
  ) {}

  assertSafeTarget(database: string, allowSharedSchema = false): void {
    if (
      CREATE_SESSIONS_SHARED_SCHEMA_BLOCKLIST.has(database)
      && !allowSharedSchema
    ) {
      throw new Error(
        `Refusing CreateSessions against shared schema "${database}". `
          + 'Use a disposable database or set allowSharedSchema for explicit ops.',
      );
    }
  }

  async run(options: CreateSessionsRunOptions = {}): Promise<CreateSessionsResult> {
    const database = String(this.source.options.database ?? '');
    this.assertSafeTarget(database, options.allowSharedSchema === true);

    const now = options.clock?.now ?? new Date();
    const dayOfWeek = now.getDay();
    const currentTime = this.formatTimeHi(now);
    const currentDateTime = this.formatDateTimeHi(now);
    const dryRun = options.dryRun === true;

    const locked = await this.acquireLock();
    if (!locked) {
      this.logger.warn({
        event: 'create_sessions_lock_busy',
        lock: CREATE_SESSIONS_LOCK_KEY,
        current_date_time: currentDateTime,
      }, 'CreateSessions');
      return {
        locked: false,
        dry_run: dryRun,
        current_date_time: currentDateTime,
        day_of_week: dayOfWeek,
        current_time: currentTime,
        matched: 0,
        created: 0,
        skipped_existing: 0,
        skipped_no_teacher: 0,
        skipped_no_students: 0,
        session_ids: [],
      };
    }

    try {
      const schedules = await this.findMatchingSchedules(dayOfWeek, currentTime, now);
      const result: CreateSessionsResult = {
        locked: true,
        dry_run: dryRun,
        current_date_time: currentDateTime,
        day_of_week: dayOfWeek,
        current_time: currentTime,
        matched: schedules.length,
        created: 0,
        skipped_existing: 0,
        skipped_no_teacher: 0,
        skipped_no_students: 0,
        session_ids: [],
      };

      this.logger.log({
        event: 'create_sessions_started',
        ...result,
        schedule_ids: schedules.map((row) => row.schedule_id),
      }, 'CreateSessions');

      for (const schedule of schedules) {
        const outcome = await this.processSchedule(schedule, currentDateTime, dryRun);
        if (outcome.kind === 'created') {
          result.created += 1;
          if (outcome.sessionId) result.session_ids.push(outcome.sessionId);
        } else if (outcome.kind === 'existing') {
          result.skipped_existing += 1;
        } else if (outcome.kind === 'no_teacher') {
          result.skipped_no_teacher += 1;
        } else if (outcome.kind === 'no_students') {
          result.skipped_no_students += 1;
        }
      }

      this.logger.log({
        event: 'create_sessions_completed',
        ...result,
      }, 'CreateSessions');

      return result;
    } finally {
      await this.releaseLock();
    }
  }

  formatTimeHi(now: Date): string {
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  formatDateTimeHi(now: Date): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d} ${this.formatTimeHi(now)}`;
  }

  private async acquireLock(): Promise<boolean> {
    const rows = await this.source.query(
      'SELECT GET_LOCK(?, 0) AS acquired',
      [CREATE_SESSIONS_LOCK_KEY],
    ) as Array<{ acquired: number | string | Buffer }>;
    return Number(rows[0]?.acquired) === 1;
  }

  private async releaseLock(): Promise<void> {
    await this.source.query('SELECT RELEASE_LOCK(?) AS released', [CREATE_SESSIONS_LOCK_KEY]);
  }

  private async findMatchingSchedules(
    dayOfWeek: number,
    currentTime: string,
    now: Date,
  ): Promise<CreateSessionsScheduleMatch[]> {
    const nowDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const rows = await this.source.query(
      `SELECT
         gs.id AS schedule_id,
         gs.group_id AS group_id,
         gs.subject_id AS subject_id,
         g.academic_year_id AS academic_year_id
       FROM group_schedules gs
       INNER JOIN \`groups\` g
         ON g.id = gs.group_id AND g.deleted_at IS NULL
       INNER JOIN academic_years ay
         ON ay.id = g.academic_year_id
         AND ay.deleted_at IS NULL
         AND ay.start_date <= ?
         AND ay.end_date >= ?
       WHERE gs.day_of_week = ?
         AND TIME_FORMAT(gs.start_time, '%H:%i') = ?
         AND EXISTS (
           SELECT 1 FROM student_groups sg
           WHERE sg.group_id = g.id
             AND sg.academic_year_id = g.academic_year_id
         )
         AND gs.subject_id IS NOT NULL`,
      [nowDate, nowDate, dayOfWeek, currentTime],
    ) as RawSchedule[];

    return rows.map((row) => ({
      schedule_id: String(row.schedule_id),
      group_id: String(row.group_id),
      subject_id: String(row.subject_id),
      academic_year_id: String(row.academic_year_id),
    }));
  }

  private async processSchedule(
    schedule: CreateSessionsScheduleMatch,
    currentDateTime: string,
    dryRun: boolean,
  ): Promise<
    | { kind: 'existing' }
    | { kind: 'no_teacher' }
    | { kind: 'no_students' }
    | { kind: 'created'; sessionId?: string }
  > {
    const teacherId = await this.resolveTeacherId(
      schedule.group_id,
      schedule.subject_id,
      schedule.academic_year_id,
    );
    if (!teacherId) {
      this.logger.warn({
        event: 'create_sessions_skipped_no_teacher',
        group_id: schedule.group_id,
        subject_id: schedule.subject_id,
      }, 'CreateSessions');
      return { kind: 'no_teacher' };
    }

    const existsRows = await this.source.query(
      `SELECT id FROM group_sessions
       WHERE group_id = ?
         AND teacher_id = ?
         AND subject_id = ?
         AND session_date = ?
         AND academic_year_id = ?
       LIMIT 1`,
      [
        schedule.group_id,
        teacherId,
        schedule.subject_id,
        currentDateTime,
        schedule.academic_year_id,
      ],
    ) as Array<{ id: string | number }>;
    if (existsRows.length > 0) {
      this.logger.log({
        event: 'create_sessions_skipped_existing',
        group_id: schedule.group_id,
        session_id: String(existsRows[0].id),
      }, 'CreateSessions');
      return { kind: 'existing' };
    }

    const studentIds = await this.loadStudentIds(schedule.group_id, schedule.academic_year_id);
    if (studentIds.length === 0) {
      this.logger.warn({
        event: 'create_sessions_skipped_no_students',
        group_id: schedule.group_id,
      }, 'CreateSessions');
      return { kind: 'no_students' };
    }

    if (dryRun) {
      this.logger.log({
        event: 'create_sessions_dry_run_would_create',
        group_id: schedule.group_id,
        teacher_id: teacherId,
        subject_id: schedule.subject_id,
        student_count: studentIds.length,
        session_date: currentDateTime,
      }, 'CreateSessions');
      return { kind: 'created' };
    }

    const sessionId = await this.source.transaction(async (manager) => {
      const insert = await manager.query(
        `INSERT INTO group_sessions
          (group_id, teacher_id, subject_id, academic_year_id, session_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [
          schedule.group_id,
          teacherId,
          schedule.subject_id,
          schedule.academic_year_id,
          currentDateTime,
        ],
      ) as { insertId: number };
      const id = String(insert.insertId);

      for (const studentId of studentIds) {
        await manager.query(
          `INSERT INTO student_attendances
            (group_session_id, student_id, active, created_at, updated_at)
           VALUES (?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
          [id, studentId],
        );
        await manager.query(
          `INSERT INTO daily_follow_ups
            (group_session_id, student_id, homework_status_id, student_behavior_id,
             daily_study_id, academic_year_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
          [
            id,
            studentId,
            CREATE_SESSIONS_DEFAULT_HOMEWORK_STATUS_ID,
            CREATE_SESSIONS_DEFAULT_STUDENT_BEHAVIOR_ID,
            CREATE_SESSIONS_DEFAULT_DAILY_STUDY_ID,
            schedule.academic_year_id,
          ],
        );
      }
      return id;
    });

    this.logger.log({
      event: 'create_sessions_created',
      group_id: schedule.group_id,
      teacher_id: teacherId,
      subject_id: schedule.subject_id,
      session_id: sessionId,
      student_count: studentIds.length,
      session_date: currentDateTime,
    }, 'CreateSessions');

    return { kind: 'created', sessionId };
  }

  private async resolveTeacherId(
    groupId: string,
    subjectId: string,
    academicYearId: string,
  ): Promise<string | null> {
    const rows = await this.source.query(
      `SELECT gts.teacher_id AS teacher_id
       FROM group_teacher_subjects gts
       INNER JOIN academic_years ay
         ON ay.id = gts.academic_year_id
         AND ay.deleted_at IS NULL
         AND ay.id = ?
       WHERE gts.group_id = ?
         AND gts.subject_id = ?
         AND gts.teacher_id IS NOT NULL
       LIMIT 1`,
      [academicYearId, groupId, subjectId],
    ) as Array<{ teacher_id: string | number | null }>;
    const teacherId = rows[0]?.teacher_id;
    return teacherId == null ? null : String(teacherId);
  }

  private async loadStudentIds(groupId: string, academicYearId: string): Promise<string[]> {
    const rows = await this.source.query(
      `SELECT student_id FROM student_groups
       WHERE group_id = ? AND academic_year_id = ?`,
      [groupId, academicYearId],
    ) as Array<{ student_id: string | number }>;
    return rows.map((row) => String(row.student_id));
  }
}
