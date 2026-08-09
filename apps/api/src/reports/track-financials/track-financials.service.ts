import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { FinanceEntity } from '../../financials/expenses/entities/finance.entity';
import { StudentTransactionDetailEntity } from '../../financials/student-transactions/entities/student-transaction-detail.entity';
import { TeacherTransactionDetailEntity } from '../../financials/teacher-transactions/entities/teacher-transaction-detail.entity';
import type { TrackFinancialsQueryDto } from './dto/track-financials.dto';
import { AuditEntity } from './entities/audit.entity';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 15;
const REPLACABLE_FIELDS = ['payment_status_id', 'expenses_type_id'] as const;
/** Defense-in-depth: never surface these keys even if legacy rows contain them. */
const SECRET_AUDIT_KEYS = new Set([
  'password',
  'mail_password',
  'api_key',
  'access_token',
  'token',
  'secret',
  'remember_token',
]);

export const TRACK_FINANCIALS_TYPE_LABELS: Record<string, string> = {
  'App\\Models\\StudentTransactionDetail': 'Student Transactions',
  'App\\Models\\TeacherTransactionDetail': 'Teacher Transactions',
  'App\\Models\\Finance': 'Finances',
};

const STUDENT_DETAIL_TYPE = 'App\\Models\\StudentTransactionDetail';
const TEACHER_DETAIL_TYPE = 'App\\Models\\TeacherTransactionDetail';
const FINANCE_TYPE = 'App\\Models\\Finance';
const ADMIN_MORPH = 'Modules\\AdminRoleAuthModule\\Models\\Admin';

type AuditValues = Record<string, unknown>;

export type TrackFinancialsAuditRow = {
  id: string;
  event: string;
  auditable_type: string;
  auditable_type_label: string;
  auditable_id: string;
  user_type: string | null;
  user_id: string | null;
  admin_name: string;
  custom_name: string;
  old_values: AuditValues;
  new_values: AuditValues;
  old_status: string;
  new_status: string;
  replacable_fields: string[];
  created_at: string | null;
  updated_at: string | null;
};

@Injectable()
export class TrackFinancialsService {
  constructor(
    @InjectRepository(AuditEntity) private readonly audits: Repository<AuditEntity>,
    @InjectRepository(AdminEntity) private readonly admins: Repository<AdminEntity>,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(TeacherEntity) private readonly teachers: Repository<TeacherEntity>,
    @InjectRepository(StudentTransactionDetailEntity)
    private readonly studentDetails: Repository<StudentTransactionDetailEntity>,
    @InjectRepository(TeacherTransactionDetailEntity)
    private readonly teacherDetails: Repository<TeacherTransactionDetailEntity>,
    @InjectRepository(FinanceEntity) private readonly finances: Repository<FinanceEntity>,
  ) {}

  async list(query: TrackFinancialsQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);
      if (!filters.start_date || !filters.end_date) {
        return this.emptyResponse(filters);
      }
      if (filters.end_date < filters.start_date) {
        throw new BadRequestException('The "To Date" must be a day after the "From Date".');
      }

      const qb = this.audits
        .createQueryBuilder('audit')
        .where('audit.created_at BETWEEN :startAt AND :endAt', {
          startAt: `${filters.start_date} 00:00:00`,
          endAt: `${filters.end_date} 23:59:59`,
        });

      if (filters.auditable_type !== 'all') {
        qb.andWhere('audit.auditable_type = :auditableType', {
          auditableType: filters.auditable_type,
        });
      }
      if (filters.event !== 'all') {
        qb.andWhere('audit.event = :event', { event: filters.event });
      }
      if (filters.academic_year_id) {
        qb.andWhere(
          `(
            (audit.auditable_type = :studentDetailType AND EXISTS (
              SELECT 1
              FROM student_transaction_details AS student_detail
              INNER JOIN student_transactions AS student_header
                ON student_header.id = student_detail.student_transaction_id
              WHERE student_detail.id = audit.auditable_id
                AND student_header.academic_year_id = :academicYearId
            ))
            OR
            (audit.auditable_type = :teacherDetailType AND EXISTS (
              SELECT 1
              FROM teacher_transaction_details AS teacher_detail
              INNER JOIN teacher_transactions AS teacher_header
                ON teacher_header.id = teacher_detail.teacher_transaction_id
              WHERE teacher_detail.id = audit.auditable_id
                AND teacher_header.academic_year_id = :academicYearId
            ))
          )`,
          {
            studentDetailType: STUDENT_DETAIL_TYPE,
            teacherDetailType: TEACHER_DETAIL_TYPE,
            academicYearId: filters.academic_year_id,
          },
        );
      }

      qb.orderBy('audit.id', filters.order_by);

      const total = await qb.getCount();
      const rows = await qb
        .skip((filters.page - 1) * filters.per_page)
        .take(filters.per_page)
        .getMany();

      const data = await Promise.all(
        rows.map((row) => this.mapAudit(row, preferredLocale)),
      );

      return {
        filters,
        types: TRACK_FINANCIALS_TYPE_LABELS,
        data,
        meta: {
          total,
          page: filters.page,
          per_page: filters.per_page,
          last_page: total === 0 ? 1 : Math.ceil(total / filters.per_page),
        },
        totals: { count: total },
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Track financials report unavailable.');
    }
  }

  normalizeFilters(query: TrackFinancialsQueryDto) {
    return {
      academic_year_id: query.academic_year_id ?? null,
      start_date: query.start_date ?? query.from_date ?? null,
      end_date: query.end_date ?? query.to_date ?? null,
      auditable_type: query.auditable_type ?? 'all',
      event: query.event ?? 'all',
      order_by: query.order_by ?? 'ASC',
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
    };
  }

  parseAuditValues(raw: string | null | undefined): AuditValues {
    if (raw == null || raw === '') return {};
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return this.stripSecretAuditKeys(parsed as AuditValues);
      }
      return {};
    } catch {
      return {};
    }
  }

  stripSecretAuditKeys(values: AuditValues): AuditValues {
    const cleaned: AuditValues = {};
    for (const [key, value] of Object.entries(values)) {
      if (SECRET_AUDIT_KEYS.has(key) || /password|secret|token|api_key/i.test(key)) {
        continue;
      }
      cleaned[key] = value;
    }
    return cleaned;
  }

  private emptyResponse(filters: ReturnType<TrackFinancialsService['normalizeFilters']>) {
    return {
      filters,
      types: TRACK_FINANCIALS_TYPE_LABELS,
      data: [] as TrackFinancialsAuditRow[],
      meta: {
        total: 0,
        page: filters.page,
        per_page: filters.per_page,
        last_page: 1,
      },
      totals: { count: 0 },
    };
  }

  private async mapAudit(
    audit: AuditEntity,
    preferredLocale: string,
  ): Promise<TrackFinancialsAuditRow> {
    const oldValues = this.parseAuditValues(audit.oldValues);
    const newValues = this.parseAuditValues(audit.newValues);
    const [adminName, customName, oldStatus, newStatus] = await Promise.all([
      this.resolveAdminName(audit.userType, audit.userId),
      this.resolveCustomName(audit.auditableType, audit.auditableId),
      this.resolveStatusLabel(audit.auditableType, oldValues, preferredLocale),
      this.resolveStatusLabel(audit.auditableType, newValues, preferredLocale),
    ]);

    return {
      id: String(audit.id),
      event: audit.event,
      auditable_type: audit.auditableType,
      auditable_type_label: TRACK_FINANCIALS_TYPE_LABELS[audit.auditableType] ?? audit.auditableType,
      auditable_id: String(audit.auditableId),
      user_type: audit.userType,
      user_id: audit.userId === null || audit.userId === undefined ? null : String(audit.userId),
      admin_name: adminName,
      custom_name: customName,
      old_values: oldValues,
      new_values: newValues,
      old_status: oldStatus,
      new_status: newStatus,
      replacable_fields: [...REPLACABLE_FIELDS],
      created_at: this.normalizeDateTime(audit.createdAt),
      updated_at: this.normalizeDateTime(audit.updatedAt),
    };
  }

  private async resolveAdminName(
    userType: string | null,
    userId: string | null | undefined,
  ): Promise<string> {
    if (!userType || userId == null) return '-';
    if (userType === ADMIN_MORPH || userType.endsWith('\\Admin') || userType === 'App\\Models\\Admin') {
      const admin = await this.admins
        .createQueryBuilder('admin')
        .withDeleted()
        .where('admin.id = :id', { id: userId })
        .getOne();
      return admin?.name ?? '-';
    }
    if (userType.includes('Teacher')) {
      const teacher = await this.teachers
        .createQueryBuilder('teacher')
        .withDeleted()
        .where('teacher.id = :id', { id: userId })
        .getOne();
      return teacher?.name ?? '-';
    }
    if (userType.includes('Student')) {
      const student = await this.students
        .createQueryBuilder('student')
        .withDeleted()
        .where('student.id = :id', { id: userId })
        .getOne();
      return student?.name ?? '-';
    }
    return '-';
  }

  private async resolveCustomName(
    auditableType: string,
    auditableId: string,
  ): Promise<string> {
    try {
      if (auditableType === STUDENT_DETAIL_TYPE) {
        const rows = await this.studentDetails.manager.query(
          `SELECT s.name AS name
           FROM student_transaction_details d
           LEFT JOIN students s ON s.id = d.student_id
           WHERE d.id = ?
           LIMIT 1`,
          [auditableId],
        ) as Array<{ name: string | null }>;
        return rows[0]?.name ?? '-';
      }
      if (auditableType === TEACHER_DETAIL_TYPE) {
        const rows = await this.teacherDetails.manager.query(
          `SELECT t.name AS name
           FROM teacher_transaction_details d
           LEFT JOIN teachers t ON t.id = d.teacher_id
           WHERE d.id = ?
           LIMIT 1`,
          [auditableId],
        ) as Array<{ name: string | null }>;
        return rows[0]?.name ?? '-';
      }
      if (auditableType === FINANCE_TYPE) {
        // Laravel still loads the finance row via findOrFail then returns '-'.
        await this.finances
          .createQueryBuilder('finance')
          .withDeleted()
          .where('finance.id = :id', { id: auditableId })
          .getOne();
        return '-';
      }
      return '-';
    } catch {
      return '-';
    }
  }

  private async resolveStatusLabel(
    auditableType: string,
    values: AuditValues,
    preferredLocale: string,
  ): Promise<string> {
    if (auditableType === FINANCE_TYPE) {
      const expensesTypeId = values.expenses_type_id;
      if (expensesTypeId == null || expensesTypeId === '') return '-';
      const rows = await this.finances.manager.query(
        `SELECT name FROM expenses_type_translations
         WHERE expenses_type_id = ? AND locale = ? LIMIT 1`,
        [String(expensesTypeId), preferredLocale],
      ) as Array<{ name: string }>;
      return rows[0]?.name ?? '-';
    }
    const paymentStatusId = values.payment_status_id;
    if (paymentStatusId == null || paymentStatusId === '') return '-';
    const rows = await this.finances.manager.query(
      `SELECT name FROM payment_status_translations
       WHERE payment_status_id = ? AND locale = ? LIMIT 1`,
      [String(paymentStatusId), preferredLocale],
    ) as Array<{ name: string }>;
    return rows[0]?.name ?? '-';
  }

  private normalizeDateTime(value: Date | string | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') {
      return value.length >= 19 ? value.slice(0, 19).replace('T', ' ') : value;
    }
    const iso = value.toISOString();
    return `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
  }
}
