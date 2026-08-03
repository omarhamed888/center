import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StudentAttendanceEntity } from '../../groups/group-sessions/entities/student-attendance.entity';
import type { AttendanceAbsenceQueryDto } from './dto/attendance-absence.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 10;

export type AttendanceAbsenceRow = {
  id: string;
  student_id: string;
  student_name: string | null;
  active: boolean;
  attendance_status: 'present' | 'absent';
  group_session_id: string;
  session_date: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  group_id: string | null;
  academic_year_id: string | null;
};

type AttendanceJoinRow = {
  attendance_id: string;
  student_id: string;
  student_name: string | null;
  active: number | boolean | string;
  group_session_id: string;
  session_date: Date | string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  group_id: string | null;
  academic_year_id: string | null;
};

type TotalsRow = {
  count: string | number;
  present_count: string | number;
  absent_count: string | number;
};

@Injectable()
export class AttendanceAbsenceService {
  constructor(
    @InjectRepository(StudentAttendanceEntity)
    private readonly attendances: Repository<StudentAttendanceEntity>,
  ) {}

  async list(query: AttendanceAbsenceQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);

      const qb = this.attendances
        .createQueryBuilder('attendance')
        .innerJoin(
          'group_sessions',
          'session',
          'session.id = attendance.group_session_id',
        )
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
        .select('attendance.id', 'attendance_id')
        .addSelect('attendance.student_id', 'student_id')
        .addSelect('student.name', 'student_name')
        .addSelect('attendance.active', 'active')
        .addSelect('attendance.group_session_id', 'group_session_id')
        .addSelect('session.session_date', 'session_date')
        .addSelect('session.teacher_id', 'teacher_id')
        .addSelect('teacher.name', 'teacher_name')
        .addSelect('session.subject_id', 'subject_id')
        .addSelect('st.name', 'subject_name')
        .addSelect('session.group_id', 'group_id')
        .addSelect('session.academic_year_id', 'academic_year_id');

      this.applyFilters(qb, filters);
      qb.orderBy('student.name', 'ASC').addOrderBy('attendance.id', 'ASC');

      const totalsQb = this.attendances
        .createQueryBuilder('attendance')
        .innerJoin(
          'group_sessions',
          'session',
          'session.id = attendance.group_session_id',
        )
        .innerJoin(
          'students',
          'student',
          'student.id = attendance.student_id AND student.deleted_at IS NULL',
        )
        .select('COUNT(attendance.id)', 'count')
        .addSelect(
          'COALESCE(SUM(CASE WHEN attendance.active = 1 THEN 1 ELSE 0 END), 0)',
          'present_count',
        )
        .addSelect(
          'COALESCE(SUM(CASE WHEN attendance.active = 0 THEN 1 ELSE 0 END), 0)',
          'absent_count',
        );
      this.applyFilters(totalsQb, filters);

      const totalsRaw = (await totalsQb.getRawOne()) as TotalsRow | undefined;
      const total = Number(totalsRaw?.count ?? 0);

      const rows = (await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany()) as AttendanceJoinRow[];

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
          present_count: Number(totalsRaw?.present_count ?? 0),
          absent_count: Number(totalsRaw?.absent_count ?? 0),
        },
      };
    } catch {
      throw new ServiceUnavailableException('Attendance absence report unavailable.');
    }
  }

  normalizeFilters(query: AttendanceAbsenceQueryDto) {
    const status = query.attendance_status ?? 'all';
    const studentIds = this.parseStudentIds(query.student_ids);
    return {
      academic_year_id: query.academic_year_id ?? null,
      group_id: query.group_id ?? null,
      session_id: query.session_id ?? null,
      month: query.month ?? null,
      student_ids: studentIds,
      attendance_status: status,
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
    qb: ReturnType<Repository<StudentAttendanceEntity>['createQueryBuilder']>,
    filters: ReturnType<AttendanceAbsenceService['normalizeFilters']>,
  ) {
    if (filters.academic_year_id) {
      qb.andWhere('session.academic_year_id = :academicYearId', {
        academicYearId: filters.academic_year_id,
      });
    }
    if (filters.group_id) {
      qb.andWhere('session.group_id = :groupId', { groupId: filters.group_id });
    }
    if (filters.session_id) {
      qb.andWhere('session.id = :sessionId', { sessionId: filters.session_id });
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
        qb.andWhere('attendance.student_id IN (:...studentIds)', {
          studentIds: filters.student_ids,
        });
      }
    }
    if (filters.attendance_status === 'present') {
      qb.andWhere('attendance.active = 1');
    } else if (filters.attendance_status === 'absent') {
      qb.andWhere('attendance.active = 0');
    }
  }

  private mapRow(row: AttendanceJoinRow): AttendanceAbsenceRow {
    const active = row.active === true || row.active === 1 || row.active === '1';
    return {
      id: String(row.attendance_id),
      student_id: String(row.student_id),
      student_name: row.student_name ?? null,
      active,
      attendance_status: active ? 'present' : 'absent',
      group_session_id: String(row.group_session_id),
      session_date: this.normalizeDateTime(row.session_date),
      teacher_id: row.teacher_id == null ? null : String(row.teacher_id),
      teacher_name: row.teacher_name ?? null,
      subject_id: row.subject_id == null ? null : String(row.subject_id),
      subject_name: row.subject_name ?? null,
      group_id: row.group_id == null ? null : String(row.group_id),
      academic_year_id: row.academic_year_id == null ? null : String(row.academic_year_id),
    };
  }

  private normalizeDateTime(value: Date | string | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') {
      return value.length >= 16 ? value.slice(0, 16).replace('T', ' ') : value;
    }
    const iso = value.toISOString();
    return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
  }
}
