import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { StructuredLogger } from '../../observability/structured-logger.service';
import {
  CREATE_TEACHER_PAYMENTS_LOCK_KEY,
  CREATE_TEACHER_PAYMENTS_REQUIRED_TYPE,
  CREATE_TEACHER_PAYMENTS_SHARED_SCHEMA_BLOCKLIST,
} from './create-teacher-payments.constants';

export type CreateTeacherPaymentsClock = {
  now: Date;
};

export type CreateTeacherPaymentsRunOptions = {
  clock?: CreateTeacherPaymentsClock;
  /** When true, allow blocklisted shared schemas (tests / explicit ops only). */
  allowSharedSchema?: boolean;
  dryRun?: boolean;
};

export type CreateTeacherPaymentsAssignment = {
  group_id: string;
  academic_year_id: string;
  teacher_id: string;
  subject_id: string;
  payment_teacher: number;
  payment_type: string;
};

export type CreateTeacherPaymentsResult = {
  locked: boolean;
  dry_run: boolean;
  billing_month: string;
  academic_year_id: string | null;
  payment_type: string | null;
  skipped_reason: string | null;
  matched_assignments: number;
  headers_upserted: number;
  details_created: number;
  skipped_existing: number;
  detail_ids: string[];
};

type RawAssignment = {
  group_id: string | number;
  academic_year_id: string | number;
  teacher_id: string | number;
  subject_id: string | number;
  payment_teacher: string | number | null;
  payment_type: string | null;
};

/**
 * Port of Laravel `app:create-teacher-payments` (CreateTeacherPayments).
 *
 * Laravel still references dropped `groups.teacher_id` / `groups.payment_teacher`.
 * Nest uses current schema: `group_teacher_subjects` + `subjects.payment_teacher`
 * (same source Livewire TeacherGroupTransaction uses for part-time lines).
 *
 * Idempotent per (billing_month, academic_year, teacher, group, subject).
 * Uses MySQL advisory GET_LOCK — no Nest lock-table migration.
 */
@Injectable()
export class CreateTeacherPaymentsService {
  constructor(
    private readonly source: DataSource,
    private readonly logger: StructuredLogger,
  ) {}

  assertSafeTarget(database: string, allowSharedSchema = false): void {
    if (
      CREATE_TEACHER_PAYMENTS_SHARED_SCHEMA_BLOCKLIST.has(database)
      && !allowSharedSchema
    ) {
      throw new Error(
        `Refusing CreateTeacherPayments against shared schema "${database}". `
          + 'Use a disposable database or set allowSharedSchema for explicit ops.',
      );
    }
  }

  /**
   * Previous calendar month Y-m.
   * Laravel Carbon mutated `$now` via addMonth/subMonth so its `$previousMonth`
   * accidentally equaled the current month; Nest bills the intended prior month
   * (same semantics as CreateStudentPayments).
   */
  previousBillingMonth(now: Date): string {
    const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const y = previous.getFullYear();
    const m = String(previous.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  formatDateTimeSql(now: Date): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }

  async run(options: CreateTeacherPaymentsRunOptions = {}): Promise<CreateTeacherPaymentsResult> {
    const database = String(this.source.options.database ?? '');
    this.assertSafeTarget(database, options.allowSharedSchema === true);

    const now = options.clock?.now ?? new Date();
    const billingMonth = this.previousBillingMonth(now);
    const paymentDate = this.formatDateTimeSql(now);
    const dryRun = options.dryRun === true;

    const locked = await this.acquireLock();
    if (!locked) {
      this.logger.warn({
        event: 'create_teacher_payments_lock_busy',
        lock: CREATE_TEACHER_PAYMENTS_LOCK_KEY,
        billing_month: billingMonth,
      }, 'CreateTeacherPayments');
      return {
        locked: false,
        dry_run: dryRun,
        billing_month: billingMonth,
        academic_year_id: null,
        payment_type: null,
        skipped_reason: 'lock_busy',
        matched_assignments: 0,
        headers_upserted: 0,
        details_created: 0,
        skipped_existing: 0,
        detail_ids: [],
      };
    }

    try {
      const academicYearId = await this.resolveCurrentAcademicYearId(now);
      const paymentType = await this.resolvePaymentType();

      if (!academicYearId || paymentType !== CREATE_TEACHER_PAYMENTS_REQUIRED_TYPE) {
        const skippedReason = !academicYearId
          ? 'no_current_academic_year'
          : 'payment_type_not_monthly';
        const result: CreateTeacherPaymentsResult = {
          locked: true,
          dry_run: dryRun,
          billing_month: billingMonth,
          academic_year_id: academicYearId,
          payment_type: paymentType,
          skipped_reason: skippedReason,
          matched_assignments: 0,
          headers_upserted: 0,
          details_created: 0,
          skipped_existing: 0,
          detail_ids: [],
        };
        this.logger.log({
          event: 'create_teacher_payments_skipped',
          ...result,
        }, 'CreateTeacherPayments');
        return result;
      }

      const assignments = await this.findEligibleAssignments(academicYearId);
      const result: CreateTeacherPaymentsResult = {
        locked: true,
        dry_run: dryRun,
        billing_month: billingMonth,
        academic_year_id: academicYearId,
        payment_type: paymentType,
        skipped_reason: null,
        matched_assignments: assignments.length,
        headers_upserted: 0,
        details_created: 0,
        skipped_existing: 0,
        detail_ids: [],
      };

      this.logger.log({
        event: 'create_teacher_payments_started',
        ...result,
      }, 'CreateTeacherPayments');

      // One header per (billing_month, academic_year) — upsert once then reuse.
      let headerId: string | null = null;
      let headerUpserted = false;

      for (const assignment of assignments) {
        const exists = await this.detailExists(billingMonth, assignment);
        if (exists) {
          result.skipped_existing += 1;
          this.logger.log({
            event: 'create_teacher_payments_skipped_existing',
            group_id: assignment.group_id,
            teacher_id: assignment.teacher_id,
            subject_id: assignment.subject_id,
            billing_month: billingMonth,
          }, 'CreateTeacherPayments');
          continue;
        }

        if (dryRun) {
          result.details_created += 1;
          this.logger.log({
            event: 'create_teacher_payments_dry_run_would_create',
            ...assignment,
            billing_month: billingMonth,
          }, 'CreateTeacherPayments');
          continue;
        }

        if (!headerId) {
          const upserted = await this.upsertHeader(academicYearId, billingMonth);
          headerId = upserted.headerId;
          headerUpserted = true;
          result.headers_upserted = 1;
        }

        const detailId = await this.insertDetail(headerId, assignment, paymentDate);
        result.details_created += 1;
        result.detail_ids.push(detailId);
        this.logger.log({
          event: 'create_teacher_payments_created',
          ...assignment,
          billing_month: billingMonth,
          header_id: headerId,
          detail_id: detailId,
        }, 'CreateTeacherPayments');
      }

      if (dryRun && result.details_created > 0 && !headerUpserted) {
        result.headers_upserted = 1;
      }

      this.logger.log({
        event: 'create_teacher_payments_completed',
        ...result,
      }, 'CreateTeacherPayments');

      return result;
    } finally {
      await this.releaseLock();
    }
  }

  private async acquireLock(): Promise<boolean> {
    const rows = await this.source.query(
      'SELECT GET_LOCK(?, 0) AS acquired',
      [CREATE_TEACHER_PAYMENTS_LOCK_KEY],
    ) as Array<{ acquired: number | string | Buffer }>;
    return Number(rows[0]?.acquired) === 1;
  }

  private async releaseLock(): Promise<void> {
    await this.source.query(
      'SELECT RELEASE_LOCK(?) AS released',
      [CREATE_TEACHER_PAYMENTS_LOCK_KEY],
    );
  }

  private async resolveCurrentAcademicYearId(now: Date): Promise<string | null> {
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const rows = await this.source.query(
      `SELECT id FROM academic_years
       WHERE deleted_at IS NULL
         AND start_date <= ?
         AND end_date >= ?
       ORDER BY id ASC
       LIMIT 1`,
      [today, today],
    ) as Array<{ id: string | number }>;
    return rows[0] ? String(rows[0].id) : null;
  }

  private async resolvePaymentType(): Promise<string | null> {
    const rows = await this.source.query(
      'SELECT name FROM payment_settings ORDER BY id ASC LIMIT 1',
    ) as Array<{ name: string | null }>;
    const name = rows[0]?.name;
    return name == null || name === '' ? null : String(name);
  }

  /**
   * Eligible group↔teacher↔subject rows for groups that have students this year.
   * Amount from subjects.payment_teacher (Livewire parity); payment_type from teacher.
   */
  private async findEligibleAssignments(
    academicYearId: string,
  ): Promise<CreateTeacherPaymentsAssignment[]> {
    const rows = await this.source.query(
      `SELECT
         g.id AS group_id,
         g.academic_year_id AS academic_year_id,
         gts.teacher_id AS teacher_id,
         gts.subject_id AS subject_id,
         COALESCE(s.payment_teacher, 0) AS payment_teacher,
         COALESCE(t.employment_type, 'part_time') AS payment_type
       FROM \`groups\` g
       INNER JOIN group_teacher_subjects gts
         ON gts.group_id = g.id
         AND gts.academic_year_id = g.academic_year_id
         AND gts.teacher_id IS NOT NULL
         AND gts.subject_id IS NOT NULL
       INNER JOIN teachers t
         ON t.id = gts.teacher_id
         AND t.deleted_at IS NULL
       LEFT JOIN subjects s
         ON s.id = gts.subject_id
         AND s.deleted_at IS NULL
       WHERE g.deleted_at IS NULL
         AND g.academic_year_id = ?
         AND EXISTS (
           SELECT 1 FROM student_groups sg
           WHERE sg.group_id = g.id
             AND sg.academic_year_id = ?
         )`,
      [academicYearId, academicYearId],
    ) as RawAssignment[];

    return rows.map((row) => ({
      group_id: String(row.group_id),
      academic_year_id: String(row.academic_year_id),
      teacher_id: String(row.teacher_id),
      subject_id: String(row.subject_id),
      payment_teacher: Number(row.payment_teacher ?? 0),
      payment_type: String(row.payment_type ?? 'part_time'),
    }));
  }

  private async detailExists(
    billingMonth: string,
    assignment: CreateTeacherPaymentsAssignment,
  ): Promise<boolean> {
    const rows = await this.source.query(
      `SELECT ttd.id
       FROM teacher_transaction_details ttd
       INNER JOIN teacher_transactions tt
         ON tt.id = ttd.teacher_transaction_id
         AND tt.deleted_at IS NULL
       WHERE tt.billing_month = ?
         AND tt.academic_year_id = ?
         AND ttd.teacher_id = ?
         AND ttd.group_id = ?
         AND ttd.subject_id = ?
         AND ttd.deleted_at IS NULL
       LIMIT 1`,
      [
        billingMonth,
        assignment.academic_year_id,
        assignment.teacher_id,
        assignment.group_id,
        assignment.subject_id,
      ],
    ) as Array<{ id: string | number }>;
    return rows.length > 0;
  }

  private async upsertHeader(
    academicYearId: string,
    billingMonth: string,
  ): Promise<{ headerId: string; headerCreated: boolean }> {
    const existing = await this.source.query(
      `SELECT id FROM teacher_transactions
       WHERE billing_month = ?
         AND academic_year_id = ?
         AND deleted_at IS NULL
       LIMIT 1`,
      [billingMonth, academicYearId],
    ) as Array<{ id: string | number }>;

    if (existing[0]) {
      await this.source.query(
        `UPDATE teacher_transactions
         SET updated_at = UTC_TIMESTAMP()
         WHERE id = ?`,
        [existing[0].id],
      );
      return { headerId: String(existing[0].id), headerCreated: false };
    }

    const insert = await this.source.query(
      `INSERT INTO teacher_transactions
        (billing_month, academic_year_id, created_at, updated_at)
       VALUES (?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [billingMonth, academicYearId],
    ) as { insertId: number };
    return { headerId: String(insert.insertId), headerCreated: true };
  }

  private async insertDetail(
    headerId: string,
    assignment: CreateTeacherPaymentsAssignment,
    paymentDate: string,
  ): Promise<string> {
    // Mirror Laravel create fields + modern subject/payment_type; defaults for the rest.
    const insert = await this.source.query(
      `INSERT INTO teacher_transaction_details
        (teacher_transaction_id, group_id, teacher_id, subject_id, payment_type,
         amount, payment_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [
        headerId,
        assignment.group_id,
        assignment.teacher_id,
        assignment.subject_id,
        assignment.payment_type,
        assignment.payment_teacher,
        paymentDate,
      ],
    ) as { insertId: number };
    return String(insert.insertId);
  }
}
