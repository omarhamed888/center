import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExamEnrollmentEntity } from '../exams/exam-enrollments/entities/exam-enrollment.entity';
import { ExamGradeEntity } from '../exams/exam-grades/entities/exam-grade.entity';
import { FinanceEntity } from '../financials/expenses/entities/finance.entity';
import { StudentTransactionDetailEntity } from '../financials/student-transactions/entities/student-transaction-detail.entity';
import { StudentAttendanceEntity } from '../groups/group-sessions/entities/student-attendance.entity';
import { StudentEntity } from '../identity/entities/student.entity';
import { StudentGroupEntity } from '../people/students/entities/student-group.entity';
import type { SheetsQueryDto } from './dto/sheets-query.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 200;

@Injectable()
export class SheetsService {
  constructor(
    @InjectRepository(FinanceEntity) private readonly finances: Repository<FinanceEntity>,
    @InjectRepository(ExamEnrollmentEntity)
    private readonly enrollments: Repository<ExamEnrollmentEntity>,
    @InjectRepository(StudentAttendanceEntity)
    private readonly attendances: Repository<StudentAttendanceEntity>,
    @InjectRepository(StudentEntity) private readonly studentRepo: Repository<StudentEntity>,
    @InjectRepository(StudentGroupEntity)
    private readonly studentGroups: Repository<StudentGroupEntity>,
    @InjectRepository(StudentTransactionDetailEntity)
    private readonly details: Repository<StudentTransactionDetailEntity>,
  ) {}

  async expenses(query: SheetsQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalize(query);
      this.assertDateRange(filters.from_date, filters.to_date);

      const qb = this.finances
        .createQueryBuilder('finance')
        .leftJoin(
          'expenses_type_translations',
          'ett',
          'ett.expenses_type_id = finance.expenses_type_id AND ett.locale = :locale',
          { locale: preferredLocale },
        )
        .select('finance.id', 'id')
        .addSelect('finance.expenses_type_id', 'expenses_type_id')
        .addSelect('ett.name', 'expenses_type_name')
        .addSelect('finance.value', 'value')
        .addSelect('finance.note', 'note')
        .addSelect('finance.finance_date', 'finance_date');

      if (filters.from_date) {
        qb.andWhere('finance.finance_date >= :fromDate', { fromDate: filters.from_date });
      }
      if (filters.to_date) {
        qb.andWhere('finance.finance_date <= :toDate', { toDate: filters.to_date });
      }
      qb.orderBy('finance.finance_date', 'ASC').addOrderBy('finance.id', 'ASC');

      const total = await qb.clone().getCount();
      const totalValueRow = await qb.clone()
        .select('COALESCE(SUM(finance.value), 0)', 'value_sum')
        .orderBy()
        .getRawOne<{ value_sum: string | number | null }>();
      const rows = await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany<{
          id: string;
          expenses_type_id: string | null;
          expenses_type_name: string | null;
          value: string | number | null;
          note: string | null;
          finance_date: string | Date | null;
        }>();

      return this.wrap(
        filters,
        rows.map((row) => ({
          id: String(row.id),
          expenses_type_id: row.expenses_type_id == null ? null : String(row.expenses_type_id),
          expenses_type_name: row.expenses_type_name ?? null,
          value: Number(row.value ?? 0),
          note: row.note ?? null,
          finance_date: this.asDate(row.finance_date),
        })),
        total,
        { value_sum: Number(totalValueRow?.value_sum ?? 0) },
      );
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Expenses sheet unavailable.');
    }
  }

  async examGrades(query: SheetsQueryDto) {
    try {
      const filters = this.normalize(query);
      const qb = this.enrollments
        .createQueryBuilder('exam')
        .innerJoin(ExamGradeEntity, 'grade', 'grade.test_id = exam.id')
        .select('exam.id', 'id')
        .addSelect('exam.name', 'name')
        .addSelect('exam.test_date', 'test_date')
        .addSelect('exam.group_id', 'group_id')
        .addSelect('exam.academic_year_id', 'academic_year_id')
        .addSelect('exam.subject_id', 'subject_id')
        .addSelect('exam.teacher_id', 'teacher_id')
        .addSelect('exam.final_grade', 'final_grade')
        .addSelect('COUNT(grade.id)', 'student_grade_count')
        .groupBy('exam.id')
        .addGroupBy('exam.name')
        .addGroupBy('exam.test_date')
        .addGroupBy('exam.group_id')
        .addGroupBy('exam.academic_year_id')
        .addGroupBy('exam.subject_id')
        .addGroupBy('exam.teacher_id')
        .addGroupBy('exam.final_grade');

      if (filters.group_id) {
        qb.andWhere('exam.group_id = :groupId', { groupId: filters.group_id });
      }
      if (filters.academic_year_id) {
        qb.andWhere('exam.academic_year_id = :yearId', { yearId: filters.academic_year_id });
      }
      qb.orderBy('exam.name', 'ASC');

      const totalRows = await qb.clone().getRawMany();
      const total = totalRows.length;
      const rows = await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany<{
          id: string;
          name: string;
          test_date: string | null;
          group_id: string | null;
          academic_year_id: string | null;
          subject_id: string | null;
          teacher_id: string | null;
          final_grade: string | number | null;
          student_grade_count: string | number;
        }>();

      return this.wrap(
        filters,
        rows.map((row) => ({
          id: String(row.id),
          name: row.name,
          test_date: row.test_date,
          group_id: row.group_id == null ? null : String(row.group_id),
          academic_year_id: row.academic_year_id == null ? null : String(row.academic_year_id),
          subject_id: row.subject_id == null ? null : String(row.subject_id),
          teacher_id: row.teacher_id == null ? null : String(row.teacher_id),
          final_grade: Number(row.final_grade ?? 0),
          student_grade_count: Number(row.student_grade_count ?? 0),
        })),
        total,
      );
    } catch {
      throw new ServiceUnavailableException('Exam grades sheet unavailable.');
    }
  }

  async attendance(query: SheetsQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalize(query);
      const qb = this.attendances
        .createQueryBuilder('attendance')
        .innerJoin('group_sessions', 'session', 'session.id = attendance.group_session_id')
        .innerJoin(
          'students',
          'student',
          'student.id = attendance.student_id AND student.deleted_at IS NULL',
        )
        .leftJoin(
          'teachers',
          'teacher',
          'teacher.id = session.teacher_id AND teacher.deleted_at IS NULL',
        )
        .leftJoin(
          'subject_translations',
          'st',
          'st.subject_id = session.subject_id AND st.locale = :locale',
          { locale: preferredLocale },
        )
        .select('attendance.id', 'id')
        .addSelect('attendance.student_id', 'student_id')
        .addSelect('student.name', 'student_name')
        .addSelect('student.code', 'student_code')
        .addSelect('attendance.active', 'active')
        .addSelect('session.session_date', 'session_date')
        .addSelect('session.group_id', 'group_id')
        .addSelect('session.academic_year_id', 'academic_year_id')
        .addSelect('teacher.name', 'teacher_name')
        .addSelect('st.name', 'subject_name');

      if (filters.academic_year_id) {
        qb.andWhere('session.academic_year_id = :yearId', { yearId: filters.academic_year_id });
      }
      if (filters.group_id) {
        qb.andWhere('session.group_id = :groupId', { groupId: filters.group_id });
      }
      if (filters.month) {
        const [year, month] = filters.month.split('-');
        qb.andWhere('YEAR(session.session_date) = :monthYear', { monthYear: Number(year) });
        qb.andWhere('MONTH(session.session_date) = :monthNum', { monthNum: Number(month) });
      }
      qb.orderBy('student.name', 'ASC').addOrderBy('attendance.id', 'ASC');

      const total = await qb.clone().getCount();
      const rows = await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany<{
          id: string;
          student_id: string;
          student_name: string | null;
          student_code: string | null;
          active: number | boolean | string;
          session_date: string | Date | null;
          group_id: string | null;
          academic_year_id: string | null;
          teacher_name: string | null;
          subject_name: string | null;
        }>();

      return this.wrap(
        filters,
        rows.map((row) => {
          const present = row.active === true || row.active === 1 || row.active === '1';
          return {
            id: String(row.id),
            student_id: String(row.student_id),
            student_name: row.student_name,
            student_code: row.student_code,
            attendance_status: present ? 'present' : 'absent',
            session_date: this.asDate(row.session_date),
            group_id: row.group_id == null ? null : String(row.group_id),
            academic_year_id: row.academic_year_id == null ? null : String(row.academic_year_id),
            teacher_name: row.teacher_name,
            subject_name: row.subject_name,
          };
        }),
        total,
      );
    } catch {
      throw new ServiceUnavailableException('Attendance sheet unavailable.');
    }
  }

  async listStudents(query: SheetsQueryDto, codesOnly = false) {
    try {
      const filters = this.normalize(query);
      const qb = this.studentRepo
        .createQueryBuilder('student')
        .select('student.id', 'id')
        .addSelect('student.code', 'code')
        .addSelect('student.name', 'name')
        .addSelect('student.phone', 'phone')
        .addSelect('student.active', 'active');

      if (filters.group_id || filters.academic_year_id) {
        qb.innerJoin(
          StudentGroupEntity,
          'sg',
          'sg.student_id = student.id' +
            (filters.group_id ? ' AND sg.group_id = :groupId' : '') +
            (filters.academic_year_id ? ' AND sg.academic_year_id = :yearId' : ''),
          {
            ...(filters.group_id ? { groupId: filters.group_id } : {}),
            ...(filters.academic_year_id ? { yearId: filters.academic_year_id } : {}),
          },
        );
        qb.distinct(true);
      }
      qb.orderBy('student.name', 'ASC');

      const total = await qb.clone().getCount();
      const rows = await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany<{
          id: string;
          code: string | null;
          name: string;
          phone: string | null;
          active: number | boolean | string;
        }>();

      return this.wrap(
        filters,
        rows.map((row) => {
          const base = {
            id: String(row.id),
            code: row.code,
            name: row.name,
            phone: row.phone,
          };
          if (codesOnly) return base;
          return { ...base, active: row.active === true || row.active === 1 || row.active === '1' };
        }),
        total,
      );
    } catch {
      throw new ServiceUnavailableException('Students sheet unavailable.');
    }
  }

  async lateDues(query: SheetsQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalize(query);
      const qb = this.details
        .createQueryBuilder('detail')
        .innerJoin('detail.transaction', 'header')
        .leftJoin(
          'students',
          'student',
          'student.id = detail.student_id AND student.deleted_at IS NULL',
        )
        .leftJoin(
          'group_translations',
          'gt',
          'gt.group_id = header.group_id AND gt.locale = :locale',
          { locale: preferredLocale },
        )
        .where('detail.remain > 0')
        .andWhere('detail.deleted_at IS NULL')
        .select('detail.id', 'id')
        .addSelect('detail.student_id', 'student_id')
        .addSelect('student.name', 'student_name')
        .addSelect('student.code', 'student_code')
        .addSelect('header.group_id', 'group_id')
        .addSelect('gt.name', 'group_name')
        .addSelect('header.academic_year_id', 'academic_year_id')
        .addSelect('header.billing_month', 'billing_month')
        .addSelect('detail.amount', 'amount')
        .addSelect('detail.paid', 'paid')
        .addSelect('detail.remain', 'remain')
        .addSelect('detail.payment_date', 'payment_date');

      if (filters.group_id) {
        qb.andWhere('header.group_id = :groupId', { groupId: filters.group_id });
      }
      if (filters.academic_year_id) {
        qb.andWhere('header.academic_year_id = :yearId', { yearId: filters.academic_year_id });
      }
      if (filters.month) {
        qb.andWhere('header.billing_month = :billingMonth', { billingMonth: filters.month });
      }
      qb.orderBy('student.name', 'ASC').addOrderBy('detail.id', 'ASC');

      const total = await qb.clone().getCount();
      const rows = await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany<{
          id: string;
          student_id: string | null;
          student_name: string | null;
          student_code: string | null;
          group_id: string | null;
          group_name: string | null;
          academic_year_id: string | null;
          billing_month: string | null;
          amount: string | number;
          paid: string | number;
          remain: string | number;
          payment_date: string | Date | null;
        }>();

      return this.wrap(
        filters,
        rows.map((row) => ({
          id: String(row.id),
          student_id: row.student_id == null ? null : String(row.student_id),
          student_name: row.student_name,
          student_code: row.student_code,
          group_id: row.group_id == null ? null : String(row.group_id),
          group_name: row.group_name,
          academic_year_id: row.academic_year_id == null ? null : String(row.academic_year_id),
          billing_month: row.billing_month,
          amount: Number(row.amount ?? 0),
          paid: Number(row.paid ?? 0),
          remain: Number(row.remain ?? 0),
          payment_date: this.asDate(row.payment_date),
        })),
        total,
        { remain_sum: rows.reduce((sum, row) => sum + Number(row.remain ?? 0), 0) },
      );
    } catch {
      throw new ServiceUnavailableException('Late dues sheet unavailable.');
    }
  }

  private normalize(query: SheetsQueryDto) {
    return {
      academic_year_id: query.academic_year_id ?? null,
      group_id: query.group_id ?? null,
      month: query.month ?? null,
      from_date: query.from_date ?? null,
      to_date: query.to_date ?? null,
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
    };
  }

  private assertDateRange(from: string | null, to: string | null) {
    if (from && to && to < from) {
      throw new BadRequestException('The "To Date" must be a day after the "From Date".');
    }
  }

  private wrap(
    filters: ReturnType<SheetsService['normalize']>,
    data: Record<string, unknown>[],
    total: number,
    extraTotals: Record<string, unknown> = {},
  ) {
    return {
      filters,
      data,
      meta: {
        total,
        page: filters.page,
        per_page: filters.per_page,
        last_page: total === 0 ? 1 : Math.ceil(total / filters.per_page),
      },
      totals: { count: total, ...extraTotals },
    };
  }

  private asDate(value: Date | string | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') return value.slice(0, 10);
    return value.toISOString().slice(0, 10);
  }
}
