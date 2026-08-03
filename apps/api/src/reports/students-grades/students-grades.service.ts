import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExamEnrollmentGradeEntity } from '../../exams/exam-enrollments/entities/exam-enrollment-grade.entity';
import { ExamGradeEntity } from '../../exams/exam-grades/entities/exam-grade.entity';
import type { StudentsGradesQueryDto } from './dto/students-grades.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 10;

export type StudentsGradesRow = {
  id: string;
  student_id: string | null;
  student_name: string | null;
  student_code: string | null;
  test_id: string | null;
  exam_name: string | null;
  exam_date: string | null;
  group_id: string | null;
  group_name: string;
  subject_id: string | null;
  subject_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  attend: boolean;
  grade_value: number | null;
  grade_name: string | null;
  grade_color: string | null;
};

type GradeJoinRow = {
  grade_id: string;
  student_id: string | null;
  student_name: string | null;
  student_code: string | null;
  test_id: string | null;
  exam_name: string | null;
  exam_date: string | Date | null;
  group_id: string | null;
  group_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  attend: number | boolean | string;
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
export class StudentsGradesService {
  constructor(
    @InjectRepository(ExamGradeEntity)
    private readonly grades: Repository<ExamGradeEntity>,
    @InjectRepository(ExamEnrollmentGradeEntity)
    private readonly enrollmentGrades: Repository<ExamEnrollmentGradeEntity>,
  ) {}

  async list(query: StudentsGradesQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalizeFilters(query);

      // Livewire returns empty unless both academic year and group are selected.
      if (!filters.academic_year_id || !filters.group_id) {
        return this.emptyResponse(filters);
      }

      const qb = this.grades
        .createQueryBuilder('grade')
        .innerJoin(
          'exam_enrollments',
          'exam',
          'exam.id = grade.test_id',
        )
        .innerJoin(
          'students',
          'student',
          'student.id = grade.student_id AND student.deleted_at IS NULL',
        )
        .leftJoin(
          'groups',
          'grp',
          'grp.id = exam.group_id AND grp.deleted_at IS NULL',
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
          'st.subject_id = exam.subject_id AND st.locale = :locale',
          { locale: preferredLocale },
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
        .addSelect('exam.group_id', 'group_id')
        .addSelect('gt.name', 'group_name')
        .addSelect('exam.subject_id', 'subject_id')
        .addSelect('st.name', 'subject_name')
        .addSelect('exam.teacher_id', 'teacher_id')
        .addSelect('teacher.name', 'teacher_name')
        .addSelect('grade.attend', 'attend')
        .addSelect('grade.grade', 'grade_value');

      this.applyFilters(qb, filters);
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
      this.applyFilters(countQb, filters);
      const countRaw = (await countQb.getRawOne()) as { count: string | number } | undefined;
      const total = Number(countRaw?.count ?? 0);

      const rows = (await qb
        .offset((filters.page - 1) * filters.per_page)
        .limit(filters.per_page)
        .getRawMany()) as GradeJoinRow[];

      const bandsByExam = await this.loadBands(
        rows.map((row) => row.test_id).filter((id): id is string => id != null),
        preferredLocale,
      );

      const data = rows.map((row) => this.mapRow(row, bandsByExam));

      return {
        filters,
        data,
        meta: {
          total,
          page: filters.page,
          per_page: filters.per_page,
          last_page: total === 0 ? 1 : Math.ceil(total / filters.per_page),
        },
        totals: { count: total },
      };
    } catch {
      throw new ServiceUnavailableException('Students grades report unavailable.');
    }
  }

  normalizeFilters(query: StudentsGradesQueryDto) {
    return {
      academic_year_id: query.academic_year_id ?? null,
      group_id: query.group_id ?? null,
      exam_id: query.exam_id ?? null,
      month: query.month ?? null,
      student_ids: this.parseStudentIds(query.student_ids),
      min_grade: query.min_grade === undefined ? null : query.min_grade,
      max_grade: query.max_grade === undefined ? null : query.max_grade,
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

  private emptyResponse(filters: ReturnType<StudentsGradesService['normalizeFilters']>) {
    return {
      filters,
      data: [] as StudentsGradesRow[],
      meta: {
        total: 0,
        page: filters.page,
        per_page: filters.per_page,
        last_page: 1,
      },
      totals: { count: 0 },
    };
  }

  private applyFilters(
    qb: ReturnType<Repository<ExamGradeEntity>['createQueryBuilder']>,
    filters: ReturnType<StudentsGradesService['normalizeFilters']>,
  ) {
    qb.andWhere('exam.academic_year_id = :academicYearId', {
      academicYearId: filters.academic_year_id,
    });
    qb.andWhere('grade.academic_year_id = :academicYearId', {
      academicYearId: filters.academic_year_id,
    });
    qb.andWhere('exam.group_id = :groupId', { groupId: filters.group_id });

    if (filters.exam_id) {
      qb.andWhere('exam.id = :examId', { examId: filters.exam_id });
    }
    if (filters.month) {
      const [year, month] = filters.month.split('-');
      qb.andWhere('YEAR(exam.test_date) = :monthYear', { monthYear: Number(year) });
      qb.andWhere('MONTH(exam.test_date) = :monthNum', { monthNum: Number(month) });
    }
    if (filters.student_ids !== null) {
      if (filters.student_ids.length === 0) {
        qb.andWhere('1 = 0');
      } else {
        qb.andWhere('grade.student_id IN (:...studentIds)', {
          studentIds: filters.student_ids,
        });
      }
    }
    if (filters.min_grade !== null) {
      qb.andWhere('grade.grade >= :minGrade', { minGrade: filters.min_grade });
    }
    if (filters.max_grade !== null) {
      qb.andWhere('grade.grade <= :maxGrade', { maxGrade: filters.max_grade });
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

  private mapRow(
    row: GradeJoinRow,
    bandsByExam: Map<string, BandRow[]>,
  ): StudentsGradesRow {
    const attend = row.attend === true || row.attend === 1 || row.attend === '1';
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
      group_id: row.group_id == null ? null : String(row.group_id),
      group_name: row.group_name ?? 'Unknown Group',
      subject_id: row.subject_id == null ? null : String(row.subject_id),
      subject_name: row.subject_name ?? null,
      teacher_id: row.teacher_id == null ? null : String(row.teacher_id),
      teacher_name: row.teacher_name ?? null,
      attend,
      grade_value: gradeValue,
      grade_name: resolved.grade_name,
      grade_color: resolved.grade_color,
    };
  }

  private normalizeDate(value: Date | string | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') return value.slice(0, 10);
    return value.toISOString().slice(0, 10);
  }
}
