import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StudentTransactionDetailEntity } from '../../financials/student-transactions/entities/student-transaction-detail.entity';
import type { StudentsPaymentsQueryDto } from './dto/students-payments.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 10;

/** Mirrors Laravel `YEAR_MONTHS` in AppConstants. */
export const YEAR_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export type StudentsPaymentsRow = {
  id: string;
  student_id: string | null;
  student_name: string | null;
  student_code: string | null;
  billing_month: string | null;
  billing_month_name: string | null;
  group_id: string | null;
  group_name: string;
  payment_date: string | null;
  payment_status_id: string | null;
  payment_status_name: string | null;
  payment_status_color: string | null;
  amount: number;
  discounted: number;
  paid: number;
  remain: number;
};

type DetailJoinRow = {
  detail_id: string;
  student_id: string | null;
  student_name: string | null;
  student_code: string | null;
  billing_month: string | null;
  group_id: string | null;
  group_name: string | null;
  payment_date: Date | string | null;
  payment_status_id: string | null;
  payment_status_name: string | null;
  payment_status_color: string | null;
  amount: number | string;
  discounted: number | string;
  paid: number | string;
  remain: number | string;
};

type TotalsRow = {
  count: string | number;
  amount: string | number | null;
  discounted: string | number | null;
  paid: string | number | null;
  remain: string | number | null;
};

@Injectable()
export class StudentsPaymentsService {
  constructor(
    @InjectRepository(StudentTransactionDetailEntity)
    private readonly details: Repository<StudentTransactionDetailEntity>,
  ) {}

  async list(query: StudentsPaymentsQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);
      if (filters.start_date && filters.end_date && filters.end_date < filters.start_date) {
        throw new BadRequestException('The "To Date" must be a day after the "From Date".');
      }

      const qb = this.details
        .createQueryBuilder('detail')
        .innerJoin('detail.transaction', 'header')
        .innerJoin(
          'students',
          'student',
          'student.id = detail.student_id AND student.deleted_at IS NULL',
        )
        .leftJoin(
          'groups',
          'grp',
          'grp.id = header.group_id AND grp.deleted_at IS NULL',
        )
        .leftJoin(
          'group_translations',
          'gt',
          'gt.group_id = grp.id AND gt.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'payment_statuses',
          'ps',
          'ps.id = detail.payment_status_id AND ps.deleted_at IS NULL',
        )
        .leftJoin(
          'payment_status_translations',
          'pst',
          'pst.payment_status_id = detail.payment_status_id AND pst.locale = :locale',
          { locale: preferredLocale },
        )
        .select('detail.id', 'detail_id')
        .addSelect('detail.student_id', 'student_id')
        .addSelect('student.name', 'student_name')
        .addSelect('student.code', 'student_code')
        .addSelect('header.billing_month', 'billing_month')
        .addSelect('header.group_id', 'group_id')
        .addSelect('gt.name', 'group_name')
        .addSelect('detail.payment_date', 'payment_date')
        .addSelect('detail.payment_status_id', 'payment_status_id')
        .addSelect('pst.name', 'payment_status_name')
        .addSelect('ps.color', 'payment_status_color')
        .addSelect('detail.amount', 'amount')
        .addSelect('detail.discounted', 'discounted')
        .addSelect('detail.paid', 'paid')
        .addSelect('detail.remain', 'remain');

      this.applyFilters(qb, filters);
      qb.orderBy('student.name', 'ASC').addOrderBy('detail.id', 'ASC');

      const totalsQb = this.details
        .createQueryBuilder('detail')
        .innerJoin('detail.transaction', 'header')
        .innerJoin(
          'students',
          'student',
          'student.id = detail.student_id AND student.deleted_at IS NULL',
        )
        .select('COUNT(detail.id)', 'count')
        .addSelect('COALESCE(SUM(detail.amount), 0)', 'amount')
        .addSelect('COALESCE(SUM(detail.discounted), 0)', 'discounted')
        .addSelect('COALESCE(SUM(detail.paid), 0)', 'paid')
        .addSelect('COALESCE(SUM(detail.remain), 0)', 'remain');
      this.applyFilters(totalsQb, filters);

      const totalsRaw = (await totalsQb.getRawOne()) as TotalsRow | undefined;
      const total = Number(totalsRaw?.count ?? 0);

      const rows = (await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany()) as DetailJoinRow[];

      const data = rows.map((row) => this.mapRow(row));

      return {
        filters,
        data,
        meta: {
          total,
          page: filters.page,
          per_page: filters.per_page,
          last_page: total === 0 ? 1 : Math.ceil(total / filters.per_page),
        },
        totals: {
          count: total,
          amount: Number(totalsRaw?.amount ?? 0),
          discounted: Number(totalsRaw?.discounted ?? 0),
          paid: Number(totalsRaw?.paid ?? 0),
          remain: Number(totalsRaw?.remain ?? 0),
        },
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Students payments report unavailable.');
    }
  }

  normalizeFilters(query: StudentsPaymentsQueryDto) {
    const status = query.payment_status_id?.trim() || 'all';
    return {
      start_date: query.start_date ?? null,
      end_date: query.end_date ?? null,
      academic_year_id: query.academic_year_id ?? null,
      group_id: query.group_id ?? null,
      payment_status_id: status === '' ? 'all' : status,
      name: query.name?.trim() ? query.name.trim() : null,
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
    };
  }

  billingMonthName(billingMonth: string | null | undefined): string | null {
    if (!billingMonth || billingMonth.length < 7) return null;
    const monthNumber = Number(billingMonth.slice(5, 7));
    if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) return null;
    return YEAR_MONTHS[monthNumber - 1] ?? null;
  }

  private applyFilters(
    qb: ReturnType<Repository<StudentTransactionDetailEntity>['createQueryBuilder']>,
    filters: ReturnType<StudentsPaymentsService['normalizeFilters']>,
  ) {
    if (filters.start_date && filters.end_date) {
      qb.andWhere('detail.payment_date BETWEEN :startAt AND :endAt', {
        startAt: `${filters.start_date} 00:00:00`,
        endAt: `${filters.end_date} 23:59:59`,
      });
    }
    if (filters.academic_year_id) {
      qb.andWhere('header.academic_year_id = :academicYearId', {
        academicYearId: filters.academic_year_id,
      });
    }
    if (filters.group_id) {
      qb.andWhere('header.group_id = :groupId', { groupId: filters.group_id });
    }
    if (filters.payment_status_id !== 'all') {
      qb.andWhere('detail.payment_status_id = :paymentStatusId', {
        paymentStatusId: filters.payment_status_id,
      });
    }
    if (filters.name) {
      qb.andWhere('(student.name LIKE :name OR student.code LIKE :name)', {
        name: `%${filters.name}%`,
      });
    }
  }

  private mapRow(row: DetailJoinRow): StudentsPaymentsRow {
    return {
      id: String(row.detail_id),
      student_id: row.student_id == null ? null : String(row.student_id),
      student_name: row.student_name ?? null,
      student_code: row.student_code ?? null,
      billing_month: row.billing_month ?? null,
      billing_month_name: this.billingMonthName(row.billing_month),
      group_id: row.group_id == null ? null : String(row.group_id),
      group_name: row.group_name ?? 'N/A',
      payment_date: this.normalizeDateTime(row.payment_date),
      payment_status_id: row.payment_status_id == null ? null : String(row.payment_status_id),
      payment_status_name: row.payment_status_name ?? null,
      payment_status_color: row.payment_status_color ?? null,
      amount: Number(row.amount),
      discounted: Number(row.discounted),
      paid: Number(row.paid),
      remain: Number(row.remain),
    };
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
