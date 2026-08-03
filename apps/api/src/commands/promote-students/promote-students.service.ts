import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { StructuredLogger } from '../../observability/structured-logger.service';
import {
  PROMOTE_STUDENTS_GRADUATION_CLASS_ID,
  PROMOTE_STUDENTS_GROUP_NAME_LOCALE,
  PROMOTE_STUDENTS_LOCK_KEY,
  PROMOTE_STUDENTS_SHARED_SCHEMA_BLOCKLIST,
} from './promote-students.constants';

export type PromoteStudentsRunOptions = {
  oldYearId: string;
  newYearId: string;
  allowSharedSchema?: boolean;
  dryRun?: boolean;
};

export type PromoteStudentsResult = {
  locked: boolean;
  dry_run: boolean;
  old_year_id: string;
  new_year_id: string;
  skipped_reason: string | null;
  source_enrollments: number;
  promoted: number;
  graduated: number;
  unassigned: number;
  skipped_no_class: number;
};

type NewGroupInfo = {
  id: string;
  name: string;
  type: 'boys' | 'girls' | 'other';
  number: string | null;
};

type SourceEnrollment = {
  student_id: string;
  study_class_id: number | null;
  group_name: string;
};

/**
 * Port of Laravel `students:promote` (PromoteStudentsToNextClass).
 * Idempotent via updateOrCreate on (student_id, academic_year_id).
 * Uses MySQL advisory GET_LOCK — no Nest lock-table migration.
 */
@Injectable()
export class PromoteStudentsService {
  constructor(
    private readonly source: DataSource,
    private readonly logger: StructuredLogger,
  ) {}

  assertSafeTarget(database: string, allowSharedSchema = false): void {
    if (
      PROMOTE_STUDENTS_SHARED_SCHEMA_BLOCKLIST.has(database)
      && !allowSharedSchema
    ) {
      throw new Error(
        `Refusing PromoteStudents against shared schema "${database}". `
          + 'Use a disposable database or set allowSharedSchema for explicit ops.',
      );
    }
  }

  /** Mirror Laravel determineGroupType. */
  determineGroupType(groupName: string): 'boys' | 'girls' | 'other' {
    if (groupName.includes('بنين')) return 'boys';
    if (groupName.includes('بنات')) return 'girls';
    return 'other';
  }

  /** Mirror Laravel extractGroupNumber — captures N from `(X / N)`. */
  extractGroupNumber(groupName: string): string | null {
    const match = groupName.match(/\(\d+ \/ (\d+)\)/);
    return match ? match[1] : null;
  }

  async run(options: PromoteStudentsRunOptions): Promise<PromoteStudentsResult> {
    const database = String(this.source.options.database ?? '');
    this.assertSafeTarget(database, options.allowSharedSchema === true);

    const oldYearId = String(options.oldYearId);
    const newYearId = String(options.newYearId);
    const dryRun = options.dryRun === true;

    if (!/^[1-9][0-9]*$/.test(oldYearId) || !/^[1-9][0-9]*$/.test(newYearId)) {
      throw new Error('old_year_id and new_year_id must be positive integers.');
    }
    if (oldYearId === newYearId) {
      throw new Error('old_year_id and new_year_id must differ.');
    }

    const locked = await this.acquireLock();
    if (!locked) {
      this.logger.warn({
        event: 'promote_students_lock_busy',
        lock: PROMOTE_STUDENTS_LOCK_KEY,
        old_year_id: oldYearId,
        new_year_id: newYearId,
      }, 'PromoteStudents');
      return {
        locked: false,
        dry_run: dryRun,
        old_year_id: oldYearId,
        new_year_id: newYearId,
        skipped_reason: 'lock_busy',
        source_enrollments: 0,
        promoted: 0,
        graduated: 0,
        unassigned: 0,
        skipped_no_class: 0,
      };
    }

    try {
      const yearsOk = await this.assertYearsExist(oldYearId, newYearId);
      if (!yearsOk) {
        const result: PromoteStudentsResult = {
          locked: true,
          dry_run: dryRun,
          old_year_id: oldYearId,
          new_year_id: newYearId,
          skipped_reason: 'academic_year_missing',
          source_enrollments: 0,
          promoted: 0,
          graduated: 0,
          unassigned: 0,
          skipped_no_class: 0,
        };
        this.logger.log({ event: 'promote_students_skipped', ...result }, 'PromoteStudents');
        return result;
      }

      const sourceEnrollments = await this.loadSourceEnrollments(oldYearId);
      const newGroupsByClass = await this.loadNewGroupsByClass(newYearId);

      const result: PromoteStudentsResult = {
        locked: true,
        dry_run: dryRun,
        old_year_id: oldYearId,
        new_year_id: newYearId,
        skipped_reason: null,
        source_enrollments: sourceEnrollments.length,
        promoted: 0,
        graduated: 0,
        unassigned: 0,
        skipped_no_class: 0,
      };

      this.logger.log({
        event: 'promote_students_started',
        ...result,
      }, 'PromoteStudents');

      for (const enrollment of sourceEnrollments) {
        if (enrollment.study_class_id == null) {
          result.skipped_no_class += 1;
          continue;
        }

        const currentClassId = Number(enrollment.study_class_id);
        if (currentClassId >= PROMOTE_STUDENTS_GRADUATION_CLASS_ID) {
          result.graduated += 1;
          this.logger.log({
            event: 'promote_students_graduated',
            student_id: enrollment.student_id,
            study_class_id: currentClassId,
          }, 'PromoteStudents');
          continue;
        }

        const nextClassId = currentClassId + 1;
        const assignedGroupId = this.assignGroup(
          currentClassId,
          nextClassId,
          enrollment.group_name,
          newGroupsByClass,
        );

        if (assignedGroupId) {
          result.promoted += 1;
        } else {
          result.unassigned += 1;
        }

        if (dryRun) {
          this.logger.log({
            event: 'promote_students_dry_run_would_upsert',
            student_id: enrollment.student_id,
            new_year_id: newYearId,
            group_id: assignedGroupId,
          }, 'PromoteStudents');
          continue;
        }

        await this.upsertStudentGroup(
          enrollment.student_id,
          newYearId,
          assignedGroupId,
        );
        this.logger.log({
          event: 'promote_students_upserted',
          student_id: enrollment.student_id,
          new_year_id: newYearId,
          group_id: assignedGroupId,
        }, 'PromoteStudents');
      }

      this.logger.log({
        event: 'promote_students_completed',
        ...result,
      }, 'PromoteStudents');

      return result;
    } finally {
      await this.releaseLock();
    }
  }

  /**
   * Effective Laravel assignment rules:
   * - classes 1–3: match gender type (بنين/بنات) — artisan `<= 3` branch
   * - classes 4–5: match group number from `(X / N)`
   * - class ≥6: graduated (caller)
   * Note: artisan's `elseif ($currentClassId == 3)` even-distribute is unreachable
   * because the `<= 3` gender branch runs first.
   */
  assignGroup(
    currentClassId: number,
    nextClassId: number,
    currentGroupName: string,
    newGroupsByClass: Map<number, NewGroupInfo[]>,
  ): string | null {
    const nextGroups = newGroupsByClass.get(nextClassId);
    if (!nextGroups || nextGroups.length === 0) return null;

    const currentGroupType = this.determineGroupType(currentGroupName);
    const currentGroupNumber = this.extractGroupNumber(currentGroupName);

    if (currentClassId <= 3) {
      const match = nextGroups.find((group) => group.type === currentGroupType);
      return match?.id ?? null;
    }

    if (currentClassId === 4 || currentClassId === 5) {
      const match = nextGroups.find((group) => group.number === currentGroupNumber);
      return match?.id ?? null;
    }

    return null;
  }

  private async acquireLock(): Promise<boolean> {
    const rows = await this.source.query(
      'SELECT GET_LOCK(?, 0) AS acquired',
      [PROMOTE_STUDENTS_LOCK_KEY],
    ) as Array<{ acquired: number | string | Buffer }>;
    return Number(rows[0]?.acquired) === 1;
  }

  private async releaseLock(): Promise<void> {
    await this.source.query(
      'SELECT RELEASE_LOCK(?) AS released',
      [PROMOTE_STUDENTS_LOCK_KEY],
    );
  }

  private async assertYearsExist(oldYearId: string, newYearId: string): Promise<boolean> {
    const rows = await this.source.query(
      `SELECT id FROM academic_years
       WHERE deleted_at IS NULL
         AND id IN (?, ?)`,
      [oldYearId, newYearId],
    ) as Array<{ id: string | number }>;
    const ids = new Set(rows.map((row) => String(row.id)));
    return ids.has(oldYearId) && ids.has(newYearId);
  }

  private async loadSourceEnrollments(oldYearId: string): Promise<SourceEnrollment[]> {
    const rows = await this.source.query(
      `SELECT
         sg.student_id AS student_id,
         g.study_class_id AS study_class_id,
         COALESCE(gt.name, '') AS group_name
       FROM student_groups sg
       LEFT JOIN \`groups\` g
         ON g.id = sg.group_id AND g.deleted_at IS NULL
       LEFT JOIN group_translations gt
         ON gt.group_id = g.id AND gt.locale = ?
       WHERE sg.academic_year_id = ?`,
      [PROMOTE_STUDENTS_GROUP_NAME_LOCALE, oldYearId],
    ) as Array<{
      student_id: string | number;
      study_class_id: string | number | null;
      group_name: string | null;
    }>;

    return rows.map((row) => ({
      student_id: String(row.student_id),
      study_class_id: row.study_class_id == null ? null : Number(row.study_class_id),
      group_name: row.group_name ?? '',
    }));
  }

  private async loadNewGroupsByClass(newYearId: string): Promise<Map<number, NewGroupInfo[]>> {
    const rows = await this.source.query(
      `SELECT
         g.id AS id,
         g.study_class_id AS study_class_id,
         COALESCE(gt.name, '') AS name
       FROM \`groups\` g
       LEFT JOIN group_translations gt
         ON gt.group_id = g.id AND gt.locale = ?
       WHERE g.deleted_at IS NULL
         AND g.academic_year_id = ?
         AND g.study_class_id IS NOT NULL`,
      [PROMOTE_STUDENTS_GROUP_NAME_LOCALE, newYearId],
    ) as Array<{
      id: string | number;
      study_class_id: string | number;
      name: string | null;
    }>;

    const map = new Map<number, NewGroupInfo[]>();
    for (const row of rows) {
      const classId = Number(row.study_class_id);
      const name = row.name ?? '';
      const info: NewGroupInfo = {
        id: String(row.id),
        name,
        type: this.determineGroupType(name),
        number: this.extractGroupNumber(name),
      };
      const list = map.get(classId) ?? [];
      list.push(info);
      map.set(classId, list);
    }
    return map;
  }

  private async upsertStudentGroup(
    studentId: string,
    newYearId: string,
    groupId: string | null,
  ): Promise<void> {
    const existing = await this.source.query(
      `SELECT id FROM student_groups
       WHERE student_id = ? AND academic_year_id = ?
       LIMIT 1`,
      [studentId, newYearId],
    ) as Array<{ id: string | number }>;

    if (existing[0]) {
      await this.source.query(
        `UPDATE student_groups
         SET group_id = ?, updated_at = UTC_TIMESTAMP()
         WHERE id = ?`,
        [groupId, existing[0].id],
      );
      return;
    }

    await this.source.query(
      `INSERT INTO student_groups
        (student_id, academic_year_id, group_id, created_at, updated_at)
       VALUES (?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [studentId, newYearId, groupId],
    );
  }
}
