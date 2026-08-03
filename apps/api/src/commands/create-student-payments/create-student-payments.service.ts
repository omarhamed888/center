import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { StructuredLogger } from '../../observability/structured-logger.service';
import {
  CREATE_STUDENT_PAYMENTS_LOCK_KEY,
  CREATE_STUDENT_PAYMENTS_REQUIRED_TYPE,
  CREATE_STUDENT_PAYMENTS_SHARED_SCHEMA_BLOCKLIST,
} from './create-student-payments.constants';

export type CreateStudentPaymentsClock = {
  now: Date;
};

export type CreateStudentPaymentsRunOptions = {
  clock?: CreateStudentPaymentsClock;
  /** When true, allow blocklisted shared schemas (tests / explicit ops only). */
  allowSharedSchema?: boolean;
  dryRun?: boolean;
};

export type CreateStudentPaymentsGroup = {
  group_id: string;
  academic_year_id: string;
  payment_student: number;
};

export type CreateStudentPaymentsResult = {
  locked: boolean;
  dry_run: boolean;
  billing_month: string;
  academic_year_id: string | null;
  payment_type: string | null;
  skipped_reason: string | null;
  matched_groups: number;
  headers_upserted: number;
  details_created: number;
  groups_skipped_no_students: number;
  detail_ids: string[];
};

type RawGroup = {
  group_id: string | number;
  academic_year_id: string | number;
  payment_student: string | number;
};

/**
 * Port of Laravel `app:create-student-payments` (CreateStudentPayments).
 * Idempotent per (group, academic_year, billing_month, student) detail.
 * Uses MySQL advisory GET_LOCK — no Nest lock-table migration.
 */
@Injectable()
export class CreateStudentPaymentsService {
  constructor(
    private readonly source: DataSource,
    private readonly logger: StructuredLogger,
  ) {}

  assertSafeTarget(database: string, allowSharedSchema = false): void {
    if (
      CREATE_STUDENT_PAYMENTS_SHARED_SCHEMA_BLOCKLIST.has(database)
      && !allowSharedSchema
    ) {
      throw new Error(
        `Refusing CreateStudentPayments against shared schema "${database}". `
          + 'Use a disposable database or set allowSharedSchema for explicit ops.',
      );
    }
  }

  /** Mirror Carbon `now->subMonth()->format('Y-m')` without mutating payment_date. */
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

  async run(options: CreateStudentPaymentsRunOptions = {}): Promise<CreateStudentPaymentsResult> {
    const database = String(this.source.options.database ?? '');
    this.assertSafeTarget(database, options.allowSharedSchema === true);

    const now = options.clock?.now ?? new Date();
    const billingMonth = this.previousBillingMonth(now);
    const paymentDate = this.formatDateTimeSql(now);
    const dryRun = options.dryRun === true;

    const locked = await this.acquireLock();
    if (!locked) {
      this.logger.warn({
        event: 'create_student_payments_lock_busy',
        lock: CREATE_STUDENT_PAYMENTS_LOCK_KEY,
        billing_month: billingMonth,
      }, 'CreateStudentPayments');
      return {
        locked: false,
        dry_run: dryRun,
        billing_month: billingMonth,
        academic_year_id: null,
        payment_type: null,
        skipped_reason: 'lock_busy',
        matched_groups: 0,
        headers_upserted: 0,
        details_created: 0,
        groups_skipped_no_students: 0,
        detail_ids: [],
      };
    }

    try {
      const academicYearId = await this.resolveCurrentAcademicYearId(now);
      const paymentType = await this.resolvePaymentType();

      if (!academicYearId || paymentType !== CREATE_STUDENT_PAYMENTS_REQUIRED_TYPE) {
        const skippedReason = !academicYearId
          ? 'no_current_academic_year'
          : 'payment_type_not_monthly';
        const result: CreateStudentPaymentsResult = {
          locked: true,
          dry_run: dryRun,
          billing_month: billingMonth,
          academic_year_id: academicYearId,
          payment_type: paymentType,
          skipped_reason: skippedReason,
          matched_groups: 0,
          headers_upserted: 0,
          details_created: 0,
          groups_skipped_no_students: 0,
          detail_ids: [],
        };
        this.logger.log({
          event: 'create_student_payments_skipped',
          ...result,
        }, 'CreateStudentPayments');
        return result;
      }

      const groups = await this.findEligibleGroups(academicYearId);
      const result: CreateStudentPaymentsResult = {
        locked: true,
        dry_run: dryRun,
        billing_month: billingMonth,
        academic_year_id: academicYearId,
        payment_type: paymentType,
        skipped_reason: null,
        matched_groups: groups.length,
        headers_upserted: 0,
        details_created: 0,
        groups_skipped_no_students: 0,
        detail_ids: [],
      };

      this.logger.log({
        event: 'create_student_payments_started',
        ...result,
        group_ids: groups.map((row) => row.group_id),
      }, 'CreateStudentPayments');

      for (const group of groups) {
        const outcome = await this.processGroup(group, billingMonth, paymentDate, dryRun);
        if (outcome.kind === 'created') {
          result.headers_upserted += outcome.headerUpserted ? 1 : 0;
          result.details_created += outcome.detailCount;
          result.detail_ids.push(...outcome.detailIds);
        } else if (outcome.kind === 'no_students') {
          result.groups_skipped_no_students += 1;
        }
      }

      this.logger.log({
        event: 'create_student_payments_completed',
        ...result,
      }, 'CreateStudentPayments');

      return result;
    } finally {
      await this.releaseLock();
    }
  }

  private async acquireLock(): Promise<boolean> {
    const rows = await this.source.query(
      'SELECT GET_LOCK(?, 0) AS acquired',
      [CREATE_STUDENT_PAYMENTS_LOCK_KEY],
    ) as Array<{ acquired: number | string | Buffer }>;
    return Number(rows[0]?.acquired) === 1;
  }

  private async releaseLock(): Promise<void> {
    await this.source.query(
      'SELECT RELEASE_LOCK(?) AS released',
      [CREATE_STUDENT_PAYMENTS_LOCK_KEY],
    );
  }

  /** Mirror Laravel getCurrentAcademicYear() using local clock date. */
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

  /** Mirror Laravel getPaymentType() — first payment_settings.name. */
  private async resolvePaymentType(): Promise<string | null> {
    const rows = await this.source.query(
      'SELECT name FROM payment_settings ORDER BY id ASC LIMIT 1',
    ) as Array<{ name: string | null }>;
    const name = rows[0]?.name;
    return name == null || name === '' ? null : String(name);
  }

  private async findEligibleGroups(academicYearId: string): Promise<CreateStudentPaymentsGroup[]> {
    const rows = await this.source.query(
      `SELECT
         g.id AS group_id,
         g.academic_year_id AS academic_year_id,
         g.payment_student AS payment_student
       FROM \`groups\` g
       WHERE g.deleted_at IS NULL
         AND g.academic_year_id = ?
         AND EXISTS (
           SELECT 1 FROM student_groups sg
           WHERE sg.group_id = g.id
             AND sg.academic_year_id = ?
         )`,
      [academicYearId, academicYearId],
    ) as RawGroup[];

    return rows.map((row) => ({
      group_id: String(row.group_id),
      academic_year_id: String(row.academic_year_id),
      payment_student: Number(row.payment_student ?? 0),
    }));
  }

  private async processGroup(
    group: CreateStudentPaymentsGroup,
    billingMonth: string,
    paymentDate: string,
    dryRun: boolean,
  ): Promise<
    | { kind: 'no_students' }
    | {
      kind: 'created';
      headerUpserted: boolean;
      detailCount: number;
      detailIds: string[];
    }
  > {
    const studentIds = await this.findStudentsNeedingPayment(
      group.group_id,
      group.academic_year_id,
      billingMonth,
    );
    if (studentIds.length === 0) {
      this.logger.log({
        event: 'create_student_payments_skipped_no_students',
        group_id: group.group_id,
        billing_month: billingMonth,
      }, 'CreateStudentPayments');
      return { kind: 'no_students' };
    }

    if (dryRun) {
      this.logger.log({
        event: 'create_student_payments_dry_run_would_create',
        group_id: group.group_id,
        billing_month: billingMonth,
        student_count: studentIds.length,
        amount: group.payment_student,
      }, 'CreateStudentPayments');
      return {
        kind: 'created',
        headerUpserted: true,
        detailCount: studentIds.length,
        detailIds: [],
      };
    }

    const { headerId, headerCreated } = await this.upsertHeader(
      group.group_id,
      group.academic_year_id,
      billingMonth,
    );

    const detailIds: string[] = [];
    for (const studentId of studentIds) {
      const insert = await this.source.query(
        `INSERT INTO student_transaction_details
          (student_transaction_id, student_id, amount, payment_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [headerId, studentId, group.payment_student, paymentDate],
      ) as { insertId: number };
      detailIds.push(String(insert.insertId));
    }

    this.logger.log({
      event: 'create_student_payments_created',
      group_id: group.group_id,
      billing_month: billingMonth,
      header_id: headerId,
      header_created: headerCreated,
      student_count: studentIds.length,
      amount: group.payment_student,
      detail_ids: detailIds,
    }, 'CreateStudentPayments');

    return {
      kind: 'created',
      headerUpserted: true,
      detailCount: detailIds.length,
      detailIds,
    };
  }

  /**
   * Students enrolled in the group/year who lack a detail for this billing month+group+year.
   * Mirrors Laravel whereNotIn subquery (raw join — soft-deleted details may still block).
   */
  private async findStudentsNeedingPayment(
    groupId: string,
    academicYearId: string,
    billingMonth: string,
  ): Promise<string[]> {
    const rows = await this.source.query(
      `SELECT s.id AS student_id
       FROM students s
       INNER JOIN student_groups sg
         ON sg.student_id = s.id
         AND sg.group_id = ?
         AND sg.academic_year_id = ?
       WHERE s.deleted_at IS NULL
         AND s.id NOT IN (
           SELECT std.student_id
           FROM student_transaction_details std
           INNER JOIN student_transactions st
             ON st.id = std.student_transaction_id
           WHERE st.group_id = ?
             AND st.billing_month = ?
             AND st.academic_year_id = ?
             AND std.student_id IS NOT NULL
         )`,
      [groupId, academicYearId, groupId, billingMonth, academicYearId],
    ) as Array<{ student_id: string | number }>;
    return rows.map((row) => String(row.student_id));
  }

  private async upsertHeader(
    groupId: string,
    academicYearId: string,
    billingMonth: string,
  ): Promise<{ headerId: string; headerCreated: boolean }> {
    const existing = await this.source.query(
      `SELECT id FROM student_transactions
       WHERE group_id = ?
         AND billing_month = ?
         AND academic_year_id = ?
         AND deleted_at IS NULL
       LIMIT 1`,
      [groupId, billingMonth, academicYearId],
    ) as Array<{ id: string | number }>;

    if (existing[0]) {
      await this.source.query(
        `UPDATE student_transactions
         SET updated_at = UTC_TIMESTAMP()
         WHERE id = ?`,
        [existing[0].id],
      );
      return { headerId: String(existing[0].id), headerCreated: false };
    }

    const insert = await this.source.query(
      `INSERT INTO student_transactions
        (billing_month, group_id, academic_year_id, created_at, updated_at)
       VALUES (?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [billingMonth, groupId, academicYearId],
    ) as { insertId: number };
    return { headerId: String(insert.insertId), headerCreated: true };
  }
}
