import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FinanceEntity } from '../../financials/expenses/entities/finance.entity';
import type { CenterExpensesQueryDto } from './dto/center-expenses.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 10;

export type CenterExpensesRow = {
  id: string;
  expenses_type_id: string | null;
  expenses_type_name: string | null;
  value: number;
  note: string | null;
  finance_date: string | null;
};

type FinanceJoinRow = {
  finance_id: string;
  expenses_type_id: string | null;
  expenses_type_name: string | null;
  value: string | number | null;
  note: string | null;
  finance_date: string | Date | null;
};

@Injectable()
export class CenterExpensesService {
  constructor(
    @InjectRepository(FinanceEntity)
    private readonly finances: Repository<FinanceEntity>,
  ) {}

  async list(query: CenterExpensesQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);
      if (filters.from_date && filters.to_date && filters.to_date < filters.from_date) {
        throw new BadRequestException('The "To Date" must be a day after the "From Date".');
      }

      const qb = this.finances
        .createQueryBuilder('finance')
        .leftJoin(
          'expenses_type_translations',
          'ett',
          'ett.expenses_type_id = finance.expenses_type_id AND ett.locale = :locale',
          { locale: preferredLocale },
        )
        .select('finance.id', 'finance_id')
        .addSelect('finance.expenses_type_id', 'expenses_type_id')
        .addSelect('ett.name', 'expenses_type_name')
        .addSelect('finance.value', 'value')
        .addSelect('finance.note', 'note')
        .addSelect('finance.finance_date', 'finance_date');

      this.applyFilters(qb, filters);
      qb.orderBy('finance.finance_date', 'ASC').addOrderBy('finance.id', 'ASC');

      const totalsQb = this.finances
        .createQueryBuilder('finance')
        .select('COUNT(finance.id)', 'count')
        .addSelect('COALESCE(SUM(finance.value), 0)', 'total_value');
      this.applyFilters(totalsQb, filters);

      const totalsRaw = (await totalsQb.getRawOne()) as
        | { count: string | number; total_value: string | number | null }
        | undefined;
      const total = Number(totalsRaw?.count ?? 0);

      const rows = (await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany()) as FinanceJoinRow[];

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
          total_value: Number(totalsRaw?.total_value ?? 0),
        },
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Center expenses report unavailable.');
    }
  }

  normalizeFilters(query: CenterExpensesQueryDto) {
    const from = query.from_date ?? query.start_date ?? null;
    const to = query.to_date ?? query.end_date ?? null;
    return {
      from_date: from,
      to_date: to,
      expenses_type_id: query.expenses_type_id ?? null,
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
    };
  }

  private applyFilters(
    qb: ReturnType<Repository<FinanceEntity>['createQueryBuilder']>,
    filters: ReturnType<CenterExpensesService['normalizeFilters']>,
  ) {
    if (filters.from_date) {
      qb.andWhere('finance.finance_date >= :fromDate', { fromDate: filters.from_date });
    }
    if (filters.to_date) {
      qb.andWhere('finance.finance_date <= :toDate', { toDate: filters.to_date });
    }
    if (filters.expenses_type_id) {
      qb.andWhere('finance.expenses_type_id = :expensesTypeId', {
        expensesTypeId: filters.expenses_type_id,
      });
    }
  }

  private mapRow(row: FinanceJoinRow): CenterExpensesRow {
    return {
      id: String(row.finance_id),
      expenses_type_id: row.expenses_type_id == null ? null : String(row.expenses_type_id),
      expenses_type_name: row.expenses_type_name ?? null,
      value: Number(row.value ?? 0),
      note: row.note ?? null,
      finance_date: this.normalizeDate(row.finance_date),
    };
  }

  private normalizeDate(value: Date | string | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') return value.slice(0, 10);
    return value.toISOString().slice(0, 10);
  }
}
