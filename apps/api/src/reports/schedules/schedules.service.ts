import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GroupScheduleEntity } from '../../groups/group-schedules/entities/group-schedule.entity';
import type { SchedulesReportQueryDto } from './dto/schedules.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 10;

export type SchedulesReportRow = {
  id: string;
  group_id: string | null;
  group_name: string | null;
  classroom_id: string | null;
  classroom_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  academic_year_id: string | null;
  day_of_week: number | null;
  start_time: string | null;
  end_time: string | null;
};

type ScheduleJoinRow = {
  schedule_id: string;
  group_id: string | null;
  group_name: string | null;
  classroom_id: string | null;
  classroom_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  academic_year_id: string | null;
  day_of_week: number | string | null;
  start_time: string | null;
  end_time: string | null;
};

@Injectable()
export class SchedulesReportService {
  constructor(
    @InjectRepository(GroupScheduleEntity)
    private readonly schedules: Repository<GroupScheduleEntity>,
  ) {}

  async list(query: SchedulesReportQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);

      const qb = this.schedules
        .createQueryBuilder('schedule')
        .innerJoin(
          'groups',
          'grp',
          'grp.id = schedule.group_id AND grp.deleted_at IS NULL',
        )
        .leftJoin(
          'group_translations',
          'gt',
          'gt.group_id = grp.id AND gt.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'classroom_translations',
          'ct',
          'ct.classroom_id = grp.classroom_id AND ct.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'subject_translations',
          'st',
          'st.subject_id = schedule.subject_id AND st.locale = :locale',
          { locale: preferredLocale },
        )
        .select('schedule.id', 'schedule_id')
        .addSelect('schedule.group_id', 'group_id')
        .addSelect('gt.name', 'group_name')
        .addSelect('grp.classroom_id', 'classroom_id')
        .addSelect('ct.name', 'classroom_name')
        .addSelect('schedule.subject_id', 'subject_id')
        .addSelect('st.name', 'subject_name')
        .addSelect('grp.academic_year_id', 'academic_year_id')
        .addSelect('schedule.day_of_week', 'day_of_week')
        .addSelect('schedule.start_time', 'start_time')
        .addSelect('schedule.end_time', 'end_time');

      this.applyFilters(qb, filters);
      qb.orderBy('schedule.day_of_week', 'ASC').addOrderBy('schedule.start_time', 'ASC');

      const totalsQb = this.schedules
        .createQueryBuilder('schedule')
        .innerJoin(
          'groups',
          'grp',
          'grp.id = schedule.group_id AND grp.deleted_at IS NULL',
        )
        .select('COUNT(schedule.id)', 'count');
      this.applyFilters(totalsQb, filters);

      const totalsRaw = (await totalsQb.getRawOne()) as { count: string | number } | undefined;
      const total = Number(totalsRaw?.count ?? 0);

      const rows = (await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany()) as ScheduleJoinRow[];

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
        },
      };
    } catch {
      throw new ServiceUnavailableException('Schedules report unavailable.');
    }
  }

  normalizeFilters(query: SchedulesReportQueryDto) {
    return {
      academic_year_id: query.academic_year_id ?? null,
      group_id: query.group_id ?? null,
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
    };
  }

  private applyFilters(
    qb: ReturnType<Repository<GroupScheduleEntity>['createQueryBuilder']>,
    filters: ReturnType<SchedulesReportService['normalizeFilters']>,
  ) {
    if (filters.academic_year_id) {
      qb.andWhere('grp.academic_year_id = :academicYearId', {
        academicYearId: filters.academic_year_id,
      });
    }
    if (filters.group_id) {
      qb.andWhere('schedule.group_id = :groupId', { groupId: filters.group_id });
    }
  }

  private mapRow(row: ScheduleJoinRow): SchedulesReportRow {
    return {
      id: String(row.schedule_id),
      group_id: row.group_id == null ? null : String(row.group_id),
      group_name: row.group_name ?? null,
      classroom_id: row.classroom_id == null ? null : String(row.classroom_id),
      classroom_name: row.classroom_name ?? null,
      subject_id: row.subject_id == null ? null : String(row.subject_id),
      subject_name: row.subject_name ?? null,
      academic_year_id: row.academic_year_id == null ? null : String(row.academic_year_id),
      day_of_week: row.day_of_week == null ? null : Number(row.day_of_week),
      start_time: row.start_time ?? null,
      end_time: row.end_time ?? null,
    };
  }
}
