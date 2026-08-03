import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DailyFollowUpEntity } from '../../groups/group-sessions/entities/daily-follow-up.entity';
import type { DailyFollowUpQueryDto } from './dto/daily-follow-up.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 10;

export type DailyFollowUpRow = {
  id: string;
  student_id: string | null;
  student_name: string | null;
  group_session_id: string | null;
  session_date: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  group_id: string | null;
  academic_year_id: string | null;
  homework_status_id: string | null;
  homework_status_name: string | null;
  student_behavior_id: string | null;
  student_behavior_name: string | null;
  daily_study_id: string | null;
  daily_study_name: string | null;
  note: string | null;
};

type FollowUpJoinRow = {
  follow_up_id: string;
  student_id: string | null;
  student_name: string | null;
  group_session_id: string | null;
  session_date: Date | string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  group_id: string | null;
  academic_year_id: string | null;
  homework_status_id: string | null;
  homework_status_name: string | null;
  student_behavior_id: string | null;
  student_behavior_name: string | null;
  daily_study_id: string | null;
  daily_study_name: string | null;
  note: string | null;
};

@Injectable()
export class DailyFollowUpReportService {
  constructor(
    @InjectRepository(DailyFollowUpEntity)
    private readonly followUps: Repository<DailyFollowUpEntity>,
  ) {}

  async list(query: DailyFollowUpQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);

      const qb = this.followUps
        .createQueryBuilder('follow_up')
        .innerJoin(
          'group_sessions',
          'session',
          'session.id = follow_up.group_session_id',
        )
        .innerJoin(
          'students',
          'student',
          'student.id = follow_up.student_id',
        )
        .leftJoin(
          'teachers',
          'teacher',
          'teacher.id = session.teacher_id',
        )
        .leftJoin(
          'subject_translations',
          'st',
          'st.subject_id = session.subject_id AND st.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'homework_status_translations',
          'hst',
          'hst.homework_status_id = follow_up.homework_status_id AND hst.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'student_behavior_translations',
          'sbt',
          'sbt.student_behavior_id = follow_up.student_behavior_id AND sbt.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'daily_study_translations',
          'dst',
          'dst.daily_study_id = follow_up.daily_study_id AND dst.locale = :locale',
          { locale: preferredLocale },
        )
        .select('follow_up.id', 'follow_up_id')
        .addSelect('follow_up.student_id', 'student_id')
        .addSelect('student.name', 'student_name')
        .addSelect('follow_up.group_session_id', 'group_session_id')
        .addSelect('session.session_date', 'session_date')
        .addSelect('session.teacher_id', 'teacher_id')
        .addSelect('teacher.name', 'teacher_name')
        .addSelect('session.subject_id', 'subject_id')
        .addSelect('st.name', 'subject_name')
        .addSelect('session.group_id', 'group_id')
        .addSelect('follow_up.academic_year_id', 'academic_year_id')
        .addSelect('follow_up.homework_status_id', 'homework_status_id')
        .addSelect('hst.name', 'homework_status_name')
        .addSelect('follow_up.student_behavior_id', 'student_behavior_id')
        .addSelect('sbt.name', 'student_behavior_name')
        .addSelect('follow_up.daily_study_id', 'daily_study_id')
        .addSelect('dst.name', 'daily_study_name')
        .addSelect('follow_up.note', 'note');

      this.applyFilters(qb, filters);
      qb.orderBy('student.name', 'ASC').addOrderBy('follow_up.id', 'ASC');

      const totalsQb = this.followUps
        .createQueryBuilder('follow_up')
        .innerJoin(
          'group_sessions',
          'session',
          'session.id = follow_up.group_session_id',
        )
        .innerJoin(
          'students',
          'student',
          'student.id = follow_up.student_id',
        )
        .select('COUNT(follow_up.id)', 'count');
      this.applyFilters(totalsQb, filters);

      const totalsRaw = (await totalsQb.getRawOne()) as { count: string | number } | undefined;
      const total = Number(totalsRaw?.count ?? 0);

      const rows = (await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany()) as FollowUpJoinRow[];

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
      throw new ServiceUnavailableException('Daily follow-up report unavailable.');
    }
  }

  normalizeFilters(query: DailyFollowUpQueryDto) {
    return {
      academic_year_id: query.academic_year_id ?? null,
      group_id: query.group_id ?? null,
      month: query.month ?? null,
      student_ids: this.parseStudentIds(query.student_ids),
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
    };
  }

  parseStudentIds(raw: string | undefined): string[] | null {
    if (raw == null || raw.trim() === '' || raw.trim() === 'all') return null;
    const ids = raw
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part !== '' && part !== 'all');
    if (ids.length === 0) return null;
    if (ids.some((id) => !/^[1-9][0-9]*$/.test(id))) {
      return [];
    }
    return [...new Set(ids)];
  }

  private applyFilters(
    qb: ReturnType<Repository<DailyFollowUpEntity>['createQueryBuilder']>,
    filters: ReturnType<DailyFollowUpReportService['normalizeFilters']>,
  ) {
    if (filters.academic_year_id) {
      qb.andWhere('follow_up.academic_year_id = :academicYearId', {
        academicYearId: filters.academic_year_id,
      });
    }
    if (filters.group_id) {
      qb.andWhere('session.group_id = :groupId', { groupId: filters.group_id });
    }
    if (filters.month) {
      const [year, month] = filters.month.split('-');
      qb.andWhere('YEAR(session.session_date) = :monthYear', { monthYear: Number(year) });
      qb.andWhere('MONTH(session.session_date) = :monthNum', { monthNum: Number(month) });
    }
    if (filters.student_ids !== null) {
      if (filters.student_ids.length === 0) {
        qb.andWhere('1 = 0');
      } else {
        qb.andWhere('follow_up.student_id IN (:...studentIds)', {
          studentIds: filters.student_ids,
        });
      }
    }
  }

  private mapRow(row: FollowUpJoinRow): DailyFollowUpRow {
    return {
      id: String(row.follow_up_id),
      student_id: row.student_id == null ? null : String(row.student_id),
      student_name: row.student_name ?? null,
      group_session_id: row.group_session_id == null ? null : String(row.group_session_id),
      session_date: this.formatSessionDate(row.session_date),
      teacher_id: row.teacher_id == null ? null : String(row.teacher_id),
      teacher_name: row.teacher_name ?? null,
      subject_id: row.subject_id == null ? null : String(row.subject_id),
      subject_name: row.subject_name ?? null,
      group_id: row.group_id == null ? null : String(row.group_id),
      academic_year_id: row.academic_year_id == null ? null : String(row.academic_year_id),
      homework_status_id: row.homework_status_id == null ? null : String(row.homework_status_id),
      homework_status_name: row.homework_status_name ?? null,
      student_behavior_id: row.student_behavior_id == null ? null : String(row.student_behavior_id),
      student_behavior_name: row.student_behavior_name ?? null,
      daily_study_id: row.daily_study_id == null ? null : String(row.daily_study_id),
      daily_study_name: row.daily_study_name ?? null,
      note: row.note ?? null,
    };
  }

  private formatSessionDate(value: Date | string | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') {
      return value.length >= 16 ? value.slice(0, 16).replace('T', ' ') : value;
    }
    const iso = value.toISOString();
    return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
  }
}
