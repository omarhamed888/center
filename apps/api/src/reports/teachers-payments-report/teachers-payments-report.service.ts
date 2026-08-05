import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TeacherTransactionDetailEntity } from '../../financials/teacher-transactions/entities/teacher-transaction-detail.entity';
import type { TeachersPaymentsReportQueryDto } from './dto/teachers-payments-report.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 10;

export type TeachersPaymentsReportRow = {
  id: string;
  teacher_id: string | null;
  teacher_name: string | null;
  teacher_code: string | null;
  group_id: string | null;
  group_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  billing_month: string | null;
  academic_year_id: string | null;
  payment_date: string | null;
  payment_status_id: string | null;
  payment_status_name: string | null;
  payment_type: string | null;
  amount: number;
  discounted: number;
  bonus: number;
  paid: number;
  total: number;
};

type DetailJoinRow = {
  detail_id: string;
  teacher_id: string | null;
  teacher_name: string | null;
  teacher_code: string | null;
  group_id: string | null;
  group_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  billing_month: string | null;
  academic_year_id: string | null;
  payment_date: Date | string | null;
  payment_status_id: string | null;
  payment_status_name: string | null;
  payment_type: string | null;
  amount: number | string;
  discounted: number | string;
  bonus: number | string;
  paid: number | string;
  total: number | string;
};

@Injectable()
export class TeachersPaymentsReportService {
  constructor(
    @InjectRepository(TeacherTransactionDetailEntity)
    private readonly details: Repository<TeacherTransactionDetailEntity>,
  ) {}

  async list(query: TeachersPaymentsReportQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);
      if (filters.start_date && filters.end_date && filters.end_date < filters.start_date) {
        throw new BadRequestException('The "To Date" must be a day after the "From Date".');
      }

      const qb = this.details
        .createQueryBuilder('detail')
        .innerJoin('detail.transaction', 'header')
        .leftJoin(
          'teachers',
          'teacher',
          'teacher.id = detail.teacher_id AND teacher.deleted_at IS NULL',
        )
        .leftJoin(
          'groups',
          'grp',
          'grp.id = detail.group_id AND grp.deleted_at IS NULL',
        )
        .leftJoin(
          'group_translations',
          'gt',
          'gt.group_id = grp.id AND gt.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'subject_translations',
          'st',
          'st.subject_id = detail.subject_id AND st.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'payment_status_translations',
          'pst',
          'pst.payment_status_id = detail.payment_status_id AND pst.locale = :locale',
          { locale: preferredLocale },
        )
        .select('detail.id', 'detail_id')
        .addSelect('detail.teacher_id', 'teacher_id')
        .addSelect('teacher.name', 'teacher_name')
        .addSelect('teacher.code', 'teacher_code')
        .addSelect('detail.group_id', 'group_id')
        .addSelect('gt.name', 'group_name')
        .addSelect('detail.subject_id', 'subject_id')
        .addSelect('st.name', 'subject_name')
        .addSelect('header.billing_month', 'billing_month')
        .addSelect('header.academic_year_id', 'academic_year_id')
        .addSelect('detail.payment_date', 'payment_date')
        .addSelect('detail.payment_status_id', 'payment_status_id')
        .addSelect('pst.name', 'payment_status_name')
        .addSelect('detail.payment_type', 'payment_type')
        .addSelect('detail.amount', 'amount')
        .addSelect('detail.discounted', 'discounted')
        .addSelect('detail.bonus', 'bonus')
        .addSelect('detail.paid', 'paid')
        .addSelect('detail.total', 'total');

      this.applyFilters(qb, filters);
      qb.orderBy('detail.payment_date', 'DESC').addOrderBy('detail.id', 'DESC');

      const totalsQb = this.details
        .createQueryBuilder('detail')
        .innerJoin('detail.transaction', 'header')
        .leftJoin(
          'teachers',
          'teacher',
          'teacher.id = detail.teacher_id AND teacher.deleted_at IS NULL',
        )
        .select('COUNT(detail.id)', 'count')
        .addSelect('COALESCE(SUM(detail.amount), 0)', 'amount')
        .addSelect('COALESCE(SUM(detail.discounted), 0)', 'discounted')
        .addSelect('COALESCE(SUM(detail.bonus), 0)', 'bonus')
        .addSelect('COALESCE(SUM(detail.paid), 0)', 'paid')
        .addSelect('COALESCE(SUM(detail.total), 0)', 'total');
      this.applyFilters(totalsQb, filters);

      const totalsRaw = (await totalsQb.getRawOne()) as
        | Record<string, string | number | null>
        | undefined;
      const total = Number(totalsRaw?.count ?? 0);

      const rows = (await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany()) as DetailJoinRow[];

      return {
        filters,
        data: rows.map((row) => this.mapRow(row)),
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
          bonus: Number(totalsRaw?.bonus ?? 0),
          paid: Number(totalsRaw?.paid ?? 0),
          total: Number(totalsRaw?.total ?? 0),
        },
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Teachers payments report unavailable.');
    }
  }

  normalizeFilters(query: TeachersPaymentsReportQueryDto) {
    const status = query.payment_status_id?.trim() || 'all';
    return {
      start_date: query.start_date ?? null,
      end_date: query.end_date ?? null,
      academic_year_id: query.academic_year_id ?? null,
      billing_month: query.billing_month?.trim() ? query.billing_month.trim() : null,
      payment_status_id: status === '' ? 'all' : status,
      name: query.name?.trim() ? query.name.trim() : null,
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
    };
  }

  private applyFilters(
    qb: ReturnType<Repository<TeacherTransactionDetailEntity>['createQueryBuilder']>,
    filters: ReturnType<TeachersPaymentsReportService['normalizeFilters']>,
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
    if (filters.billing_month) {
      qb.andWhere('header.billing_month = :billingMonth', {
        billingMonth: filters.billing_month,
      });
    }
    if (filters.payment_status_id !== 'all') {
      qb.andWhere('detail.payment_status_id = :paymentStatusId', {
        paymentStatusId: filters.payment_status_id,
      });
    }
    if (filters.name) {
      qb.andWhere('(teacher.name LIKE :name OR teacher.code LIKE :name)', {
        name: `%${filters.name}%`,
      });
    }
  }

  private mapRow(row: DetailJoinRow): TeachersPaymentsReportRow {
    return {
      id: String(row.detail_id),
      teacher_id: row.teacher_id == null ? null : String(row.teacher_id),
      teacher_name: row.teacher_name ?? null,
      teacher_code: row.teacher_code ?? null,
      group_id: row.group_id == null ? null : String(row.group_id),
      group_name: row.group_name ?? null,
      subject_id: row.subject_id == null ? null : String(row.subject_id),
      subject_name: row.subject_name ?? null,
      billing_month: row.billing_month ?? null,
      academic_year_id: row.academic_year_id == null ? null : String(row.academic_year_id),
      payment_date: this.normalizeDateTime(row.payment_date),
      payment_status_id: row.payment_status_id == null ? null : String(row.payment_status_id),
      payment_status_name: row.payment_status_name ?? null,
      payment_type: row.payment_type ?? null,
      amount: Number(row.amount),
      discounted: Number(row.discounted),
      bonus: Number(row.bonus),
      paid: Number(row.paid),
      total: Number(row.total),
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
