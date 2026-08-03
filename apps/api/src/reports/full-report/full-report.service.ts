import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { ExamEnrollmentGradeEntity } from '../../exams/exam-enrollments/entities/exam-enrollment-grade.entity';
import { ExamGradeEntity } from '../../exams/exam-grades/entities/exam-grade.entity';
import { GroupSessionEntity } from '../../groups/group-sessions/entities/group-session.entity';
import type { FullReportQueryDto } from './dto/full-report.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 10;
const DEFAULT_GRADES_PER_PAGE = 10;

export type FullReportSessionRow = {
  student_id: string;
  student_name: string | null;
  student_code: string | null;
  group_session_id: string;
  session_date: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  attendance_id: string | null;
  attendance_active: boolean | null;
  daily_follow_up_id: string | null;
  homework_status_id: string | null;
  homework_status_name: string | null;
  student_behavior_id: string | null;
  student_behavior_name: string | null;
  daily_study_id: string | null;
  daily_study_name: string | null;
  note: string | null;
};

export type FullReportGradeRow = {
  id: string;
  student_id: string | null;
  student_name: string | null;
  student_code: string | null;
  test_id: string | null;
  exam_name: string | null;
  exam_date: string | null;
  subject_id: string | null;
  subject_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  grade_value: number | null;
  grade_name: string | null;
  grade_color: string | null;
};

type SessionJoinRow = {
  student_id: string;
  student_name: string | null;
  student_code: string | null;
  group_session_id: string;
  session_date: Date | string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  attendance_id: string | null;
  attendance_active: number | boolean | string | null;
  daily_follow_up_id: string | null;
  homework_status_id: string | null;
  homework_status_name: string | null;
  student_behavior_id: string | null;
  student_behavior_name: string | null;
  daily_study_id: string | null;
  daily_study_name: string | null;
  note: string | null;
};

type GradeJoinRow = {
  grade_id: string;
  student_id: string | null;
  student_name: string | null;
  student_code: string | null;
  test_id: string | null;
  exam_name: string | null;
  exam_date: Date | string | null;
  subject_id: string | null;
  subject_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  grade_value: string | number | null;
};

type BandRow = {
  exam_enrollments_id: string;
  min_value: number;
  max_value: number;
  grade_name: string | null;
  grade_color: string | null;
};

@Injectable()
export class FullReportService {
  constructor(
    @InjectRepository(GroupSessionEntity)
    private readonly sessions: Repository<GroupSessionEntity>,
    @InjectRepository(ExamGradeEntity)
    private readonly grades: Repository<ExamGradeEntity>,
    @InjectRepository(ExamEnrollmentGradeEntity)
    private readonly enrollmentGrades: Repository<ExamEnrollmentGradeEntity>,
  ) {}

  async list(query: FullReportQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);

      // Livewire returns empty paginators unless a group is selected.
      if (!filters.group_id) {
        return this.emptyResponse(filters);
      }

      const [sessionsBlock, gradesBlock] = await Promise.all([
        this.listSessions(filters, preferredLocale),
        this.listGrades(filters, preferredLocale),
      ]);

      return {
        filters,
        sessions: sessionsBlock,
        grades: gradesBlock,
      };
    } catch {
      throw new ServiceUnavailableException('Full report unavailable.');
    }
  }

  normalizeFilters(query: FullReportQueryDto) {
    return {
      academic_year_id: query.academic_year_id ?? null,
      group_id: query.group_id ?? null,
      month: query.month ?? null,
      student_ids: this.parseStudentIds(query.student_ids),
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
      grades_page: query.grades_page ?? 1,
      grades_per_page: query.grades_per_page ?? DEFAULT_GRADES_PER_PAGE,
    };
  }

  parseStudentIds(raw: string | undefined): string[] | null {
    if (raw == null || raw.trim() === '' || raw.trim() === 'all') return null;
    const ids = raw
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part !== '' && part !== 'all');
    if (ids.length === 0) return null;
    if (ids.some((id) => !/^[1-9][0-9]*$/.test(id))) return [];
    return [...new Set(ids)];
  }

  resolveGradeBand(
    gradeValue: number | null,
    bands: Array<{ min_value: number; max_value: number; grade_name: string | null; grade_color: string | null }>,
  ): { grade_name: string | null; grade_color: string | null } {
    if (gradeValue === null) {
      return { grade_name: 'the student did not attend the exam', grade_color: '#ffffff' };
    }
    for (const band of bands) {
      if (gradeValue >= band.min_value && gradeValue <= band.max_value) {
        return {
          grade_name: band.grade_name,
          grade_color: band.grade_color,
        };
      }
    }
    return { grade_name: null, grade_color: null };
  }

  private emptyResponse(filters: ReturnType<FullReportService['normalizeFilters']>) {
    return {
      filters,
      sessions: this.emptyPage(filters.page, filters.per_page),
      grades: this.emptyPage(filters.grades_page, filters.grades_per_page),
    };
  }

  private emptyPage(page: number, perPage: number) {
    return {
      data: [] as unknown[],
      meta: { total: 0, page, per_page: perPage, last_page: 1 },
      totals: { count: 0 },
    };
  }

  private async listSessions(
    filters: ReturnType<FullReportService['normalizeFilters']>,
    locale: string,
  ) {
    const qb = this.sessions
      .createQueryBuilder('session')
      .innerJoin(
        'students',
        'student',
        `student.deleted_at IS NULL AND EXISTS (
          SELECT 1 FROM student_groups sg
          WHERE sg.student_id = student.id
            AND sg.group_id = :groupId
            AND (${filters.academic_year_id ? 'sg.academic_year_id = :academicYearId' : '1 = 1'})
        )`,
        {
          groupId: filters.group_id,
          ...(filters.academic_year_id
            ? { academicYearId: filters.academic_year_id }
            : {}),
        },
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
        { locale },
      )
      .leftJoin(
        'student_attendances',
        'attendance',
        'attendance.group_session_id = session.id AND attendance.student_id = student.id',
      )
      .leftJoin(
        'daily_follow_ups',
        'follow_up',
        'follow_up.group_session_id = session.id AND follow_up.student_id = student.id',
      )
      .leftJoin(
        'homework_status_translations',
        'hst',
        'hst.homework_status_id = follow_up.homework_status_id AND hst.locale = :locale',
        { locale },
      )
      .leftJoin(
        'student_behavior_translations',
        'sbt',
        'sbt.student_behavior_id = follow_up.student_behavior_id AND sbt.locale = :locale',
        { locale },
      )
      .leftJoin(
        'daily_study_translations',
        'dst',
        'dst.daily_study_id = follow_up.daily_study_id AND dst.locale = :locale',
        { locale },
      )
      .select('student.id', 'student_id')
      .addSelect('student.name', 'student_name')
      .addSelect('student.code', 'student_code')
      .addSelect('session.id', 'group_session_id')
      .addSelect('session.session_date', 'session_date')
      .addSelect('session.teacher_id', 'teacher_id')
      .addSelect('teacher.name', 'teacher_name')
      .addSelect('session.subject_id', 'subject_id')
      .addSelect('st.name', 'subject_name')
      .addSelect('attendance.id', 'attendance_id')
      .addSelect('attendance.active', 'attendance_active')
      .addSelect('follow_up.id', 'daily_follow_up_id')
      .addSelect('follow_up.homework_status_id', 'homework_status_id')
      .addSelect('hst.name', 'homework_status_name')
      .addSelect('follow_up.student_behavior_id', 'student_behavior_id')
      .addSelect('sbt.name', 'student_behavior_name')
      .addSelect('follow_up.daily_study_id', 'daily_study_id')
      .addSelect('dst.name', 'daily_study_name')
      .addSelect('follow_up.note', 'note');

    this.applySessionFilters(qb, filters);
    qb.orderBy('student.name', 'ASC').addOrderBy('session.session_date', 'DESC');

    const countQb = this.sessions
      .createQueryBuilder('session')
      .innerJoin(
        'students',
        'student',
        `student.deleted_at IS NULL AND EXISTS (
          SELECT 1 FROM student_groups sg
          WHERE sg.student_id = student.id
            AND sg.group_id = :groupId
            AND (${filters.academic_year_id ? 'sg.academic_year_id = :academicYearId' : '1 = 1'})
        )`,
        {
          groupId: filters.group_id,
          ...(filters.academic_year_id
            ? { academicYearId: filters.academic_year_id }
            : {}),
        },
      )
      .select('COUNT(*)', 'count');
    this.applySessionFilters(countQb, filters);

    const countRaw = (await countQb.getRawOne()) as { count: string | number } | undefined;
    const total = Number(countRaw?.count ?? 0);

    const rows = (await qb
      .offset((filters.page - 1) * filters.per_page)
      .limit(filters.per_page)
      .getRawMany()) as SessionJoinRow[];

    return {
      data: rows.map((row) => this.mapSessionRow(row)),
      meta: {
        total,
        page: filters.page,
        per_page: filters.per_page,
        last_page: total === 0 ? 1 : Math.ceil(total / filters.per_page),
      },
      totals: { count: total },
    };
  }

  private async listGrades(
    filters: ReturnType<FullReportService['normalizeFilters']>,
    locale: string,
  ) {
    const qb = this.grades
      .createQueryBuilder('grade')
      .innerJoin('exam_enrollments', 'exam', 'exam.id = grade.test_id')
      .innerJoin(
        'students',
        'student',
        'student.id = grade.student_id AND student.deleted_at IS NULL',
      )
      .leftJoin(
        'subject_translations',
        'st',
        'st.subject_id = exam.subject_id AND st.locale = :locale',
        { locale },
      )
      .leftJoin(
        'teachers',
        'teacher',
        'teacher.id = exam.teacher_id AND teacher.deleted_at IS NULL',
      )
      .select('grade.id', 'grade_id')
      .addSelect('grade.student_id', 'student_id')
      .addSelect('student.name', 'student_name')
      .addSelect('student.code', 'student_code')
      .addSelect('grade.test_id', 'test_id')
      .addSelect('exam.name', 'exam_name')
      .addSelect('exam.test_date', 'exam_date')
      .addSelect('exam.subject_id', 'subject_id')
      .addSelect('st.name', 'subject_name')
      .addSelect('exam.teacher_id', 'teacher_id')
      .addSelect('teacher.name', 'teacher_name')
      .addSelect('grade.grade', 'grade_value');

    this.applyGradeFilters(qb, filters);
    qb.orderBy('student.name', 'ASC').addOrderBy('grade.id', 'ASC');

    const countQb = this.grades
      .createQueryBuilder('grade')
      .innerJoin('exam_enrollments', 'exam', 'exam.id = grade.test_id')
      .innerJoin(
        'students',
        'student',
        'student.id = grade.student_id AND student.deleted_at IS NULL',
      )
      .select('COUNT(grade.id)', 'count');
    this.applyGradeFilters(countQb, filters);

    const countRaw = (await countQb.getRawOne()) as { count: string | number } | undefined;
    const total = Number(countRaw?.count ?? 0);

    const rows = (await qb
      .offset((filters.grades_page - 1) * filters.grades_per_page)
      .limit(filters.grades_per_page)
      .getRawMany()) as GradeJoinRow[];

    const bandsByExam = await this.loadBands(
      rows.map((row) => row.test_id).filter((id): id is string => id != null),
      locale,
    );

    return {
      data: rows.map((row) => this.mapGradeRow(row, bandsByExam)),
      meta: {
        total,
        page: filters.grades_page,
        per_page: filters.grades_per_page,
        last_page: total === 0 ? 1 : Math.ceil(total / filters.grades_per_page),
      },
      totals: { count: total },
    };
  }

  private applySessionFilters(
    qb: SelectQueryBuilder<GroupSessionEntity>,
    filters: ReturnType<FullReportService['normalizeFilters']>,
  ) {
    qb.andWhere('session.group_id = :sessionGroupId', { sessionGroupId: filters.group_id });
    if (filters.academic_year_id) {
      qb.andWhere('session.academic_year_id = :sessionYearId', {
        sessionYearId: filters.academic_year_id,
      });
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
        qb.andWhere('student.id IN (:...studentIds)', { studentIds: filters.student_ids });
      }
    }
  }

  private applyGradeFilters(
    qb: SelectQueryBuilder<ExamGradeEntity>,
    filters: ReturnType<FullReportService['normalizeFilters']>,
  ) {
    qb.andWhere('exam.group_id = :examGroupId', { examGroupId: filters.group_id });
    if (filters.academic_year_id) {
      qb.andWhere('exam.academic_year_id = :examYearId', {
        examYearId: filters.academic_year_id,
      });
      qb.andWhere('grade.academic_year_id = :examYearId', {
        examYearId: filters.academic_year_id,
      });
    }
    if (filters.month) {
      const [year, month] = filters.month.split('-');
      qb.andWhere('YEAR(exam.test_date) = :gradeMonthYear', { gradeMonthYear: Number(year) });
      qb.andWhere('MONTH(exam.test_date) = :gradeMonthNum', { gradeMonthNum: Number(month) });
    }
    if (filters.student_ids !== null) {
      if (filters.student_ids.length === 0) {
        qb.andWhere('1 = 0');
      } else {
        qb.andWhere('grade.student_id IN (:...gradeStudentIds)', {
          gradeStudentIds: filters.student_ids,
        });
      }
    }
  }

  private async loadBands(testIds: string[], locale: string) {
    const unique = [...new Set(testIds.map(String))];
    const map = new Map<string, BandRow[]>();
    if (unique.length === 0) return map;

    const bands = await this.enrollmentGrades
      .createQueryBuilder('band')
      .leftJoin(
        'grade_settings',
        'gs',
        'gs.id = band.grade_settings_id AND gs.deleted_at IS NULL',
      )
      .leftJoin(
        'grade_setting_translations',
        'gst',
        'gst.grade_settings_id = gs.id AND gst.locale = :locale',
        { locale },
      )
      .where('band.exam_enrollments_id IN (:...ids)', { ids: unique })
      .select('band.exam_enrollments_id', 'exam_enrollments_id')
      .addSelect('band.min_value', 'min_value')
      .addSelect('band.max_value', 'max_value')
      .addSelect('gst.name', 'grade_name')
      .addSelect('gs.color', 'grade_color')
      .orderBy('band.min_value', 'ASC')
      .getRawMany<BandRow>();

    for (const band of bands) {
      const key = String(band.exam_enrollments_id);
      const list = map.get(key) ?? [];
      list.push({
        exam_enrollments_id: key,
        min_value: Number(band.min_value),
        max_value: Number(band.max_value),
        grade_name: band.grade_name ?? null,
        grade_color: band.grade_color ?? null,
      });
      map.set(key, list);
    }
    return map;
  }

  private mapSessionRow(row: SessionJoinRow): FullReportSessionRow {
    const active = row.attendance_active;
    return {
      student_id: String(row.student_id),
      student_name: row.student_name ?? null,
      student_code: row.student_code ?? null,
      group_session_id: String(row.group_session_id),
      session_date: this.formatDateTime(row.session_date),
      teacher_id: row.teacher_id == null ? null : String(row.teacher_id),
      teacher_name: row.teacher_name ?? null,
      subject_id: row.subject_id == null ? null : String(row.subject_id),
      subject_name: row.subject_name ?? null,
      attendance_id: row.attendance_id == null ? null : String(row.attendance_id),
      attendance_active: active == null ? null : active === true || active === 1 || active === '1',
      daily_follow_up_id: row.daily_follow_up_id == null ? null : String(row.daily_follow_up_id),
      homework_status_id: row.homework_status_id == null ? null : String(row.homework_status_id),
      homework_status_name: row.homework_status_name ?? null,
      student_behavior_id: row.student_behavior_id == null ? null : String(row.student_behavior_id),
      student_behavior_name: row.student_behavior_name ?? null,
      daily_study_id: row.daily_study_id == null ? null : String(row.daily_study_id),
      daily_study_name: row.daily_study_name ?? null,
      note: row.note ?? null,
    };
  }

  private mapGradeRow(
    row: GradeJoinRow,
    bandsByExam: Map<string, BandRow[]>,
  ): FullReportGradeRow {
    const gradeValue = row.grade_value == null || row.grade_value === ''
      ? null
      : Number(row.grade_value);
    const bands = row.test_id ? (bandsByExam.get(String(row.test_id)) ?? []) : [];
    const resolved = this.resolveGradeBand(gradeValue, bands);

    return {
      id: String(row.grade_id),
      student_id: row.student_id == null ? null : String(row.student_id),
      student_name: row.student_name ?? null,
      student_code: row.student_code ?? null,
      test_id: row.test_id == null ? null : String(row.test_id),
      exam_name: row.exam_name ?? null,
      exam_date: this.normalizeDate(row.exam_date),
      subject_id: row.subject_id == null ? null : String(row.subject_id),
      subject_name: row.subject_name ?? null,
      teacher_id: row.teacher_id == null ? null : String(row.teacher_id),
      teacher_name: row.teacher_name ?? null,
      grade_value: gradeValue,
      grade_name: resolved.grade_name,
      grade_color: resolved.grade_color,
    };
  }

  private formatDateTime(value: Date | string | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') {
      return value.length >= 16 ? value.slice(0, 16).replace('T', ' ') : value;
    }
    const iso = value.toISOString();
    return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
  }

  private normalizeDate(value: Date | string | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') return value.slice(0, 10);
    return value.toISOString().slice(0, 10);
  }
}
