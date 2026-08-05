import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExamEnrollmentEntity } from '../../exams/exam-enrollments/entities/exam-enrollment.entity';
import { ExamGradeEntity } from '../../exams/exam-grades/entities/exam-grade.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import type { PeopleDirectoryQueryDto } from './dto/people-directory.dto';

const DEFAULT_LOCALE = 'ar';
const DEFAULT_PER_PAGE = 50;

@Injectable()
export class PeopleDirectoryReportsService {
  constructor(
    @InjectRepository(StudentEntity) private readonly studentRepo: Repository<StudentEntity>,
    @InjectRepository(TeacherEntity) private readonly teacherRepo: Repository<TeacherEntity>,
    @InjectRepository(StudentGroupEntity)
    private readonly studentGroups: Repository<StudentGroupEntity>,
    @InjectRepository(ExamEnrollmentEntity)
    private readonly enrollments: Repository<ExamEnrollmentEntity>,
  ) {}

  async listStudents(query: PeopleDirectoryQueryDto) {
    try {
      const filters = this.normalize(query);
      const qb = this.studentRepo
        .createQueryBuilder('student')
        .select('student.id', 'id')
        .addSelect('student.code', 'code')
        .addSelect('student.name', 'name')
        .addSelect('student.phone', 'phone')
        .addSelect('student.active', 'active')
        .orderBy('student.name', 'ASC');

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
        rows.map((row) => ({
          id: String(row.id),
          code: row.code,
          name: row.name,
          phone: row.phone,
          active: row.active === true || row.active === 1 || row.active === '1',
        })),
        total,
      );
    } catch {
      throw new ServiceUnavailableException('Students report unavailable.');
    }
  }

  async listTeachers(query: PeopleDirectoryQueryDto) {
    try {
      const filters = this.normalize(query);
      const qb = this.teacherRepo
        .createQueryBuilder('teacher')
        .select('teacher.id', 'id')
        .addSelect('teacher.code', 'code')
        .addSelect('teacher.name', 'name')
        .addSelect('teacher.phone', 'phone')
        .addSelect('teacher.active', 'active')
        .orderBy('teacher.name', 'ASC');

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
        rows.map((row) => ({
          id: String(row.id),
          code: row.code,
          name: row.name,
          phone: row.phone,
          active: row.active === true || row.active === 1 || row.active === '1',
        })),
        total,
      );
    } catch {
      throw new ServiceUnavailableException('Teachers report unavailable.');
    }
  }

  async studentsByGroupMembership(query: PeopleDirectoryQueryDto, withGroups: boolean) {
    try {
      const filters = this.normalize(query);
      let yearId = filters.academic_year_id;
      if (!yearId) {
        yearId = await this.resolveCurrentAcademicYearId();
      }

      const enrolledQb = this.studentGroups
        .createQueryBuilder('sg')
        .innerJoin(
          'groups',
          'grp',
          'grp.id = sg.group_id AND grp.deleted_at IS NULL AND grp.academic_year_id = sg.academic_year_id',
        )
        .select('DISTINCT sg.student_id', 'student_id');

      if (yearId) {
        enrolledQb.where('sg.academic_year_id = :yearId', { yearId });
      }

      const enrolled = await enrolledQb.getRawMany<{ student_id: string }>();
      const enrolledSet = new Set(
        enrolled.map((row) => String(row.student_id)).filter((id) => id && id !== 'null'),
      );

      const all = await this.studentRepo.find({
        select: ['id', 'code', 'name', 'phone', 'active'],
        order: { name: 'ASC' },
      });

      const matched = all
        .filter((student) =>
          withGroups ? enrolledSet.has(String(student.id)) : !enrolledSet.has(String(student.id)),
        )
        .map((student) => ({
          id: String(student.id),
          code: student.code,
          name: student.name,
          phone: student.phone,
          active: Boolean(student.active),
          has_group: withGroups,
        }));

      const total = matched.length;
      const start = (filters.page - 1) * filters.per_page;
      const pageRows = matched.slice(start, start + filters.per_page);

      return this.wrap({ ...filters, academic_year_id: yearId }, pageRows, total);
    } catch {
      throw new ServiceUnavailableException(
        withGroups
          ? 'Students with groups report unavailable.'
          : 'Students without groups report unavailable.',
      );
    }
  }

  async studentInAllGroups(query: PeopleDirectoryQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const filters = this.normalize(query);
      const qb = this.studentGroups
        .createQueryBuilder('sg')
        .leftJoin(
          'students',
          'student',
          'student.id = sg.student_id AND student.deleted_at IS NULL',
        )
        .leftJoin('groups', 'grp', 'grp.id = sg.group_id AND grp.deleted_at IS NULL')
        .leftJoin(
          'group_translations',
          'gt',
          'gt.group_id = sg.group_id AND gt.locale = :locale',
          { locale: preferredLocale },
        )
        .select('sg.id', 'id')
        .addSelect('sg.student_id', 'student_id')
        .addSelect('student.name', 'student_name')
        .addSelect('student.code', 'student_code')
        .addSelect('sg.group_id', 'group_id')
        .addSelect('gt.name', 'group_name')
        .addSelect('sg.academic_year_id', 'academic_year_id');

      if (filters.student_id) {
        qb.andWhere('sg.student_id = :studentId', { studentId: filters.student_id });
      }
      if (filters.academic_year_id) {
        qb.andWhere('sg.academic_year_id = :yearId', { yearId: filters.academic_year_id });
      }
      if (filters.group_id) {
        qb.andWhere('sg.group_id = :groupId', { groupId: filters.group_id });
      }
      qb.orderBy('student.name', 'ASC').addOrderBy('sg.id', 'ASC');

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
        })),
        total,
      );
    } catch {
      throw new ServiceUnavailableException('Student in all groups report unavailable.');
    }
  }

  async examGradesList(query: PeopleDirectoryQueryDto) {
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

      const all = await qb.getRawMany<{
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
      const total = all.length;
      const start = (filters.page - 1) * filters.per_page;
      const rows = all.slice(start, start + filters.per_page).map((row) => ({
        id: String(row.id),
        name: row.name,
        test_date: row.test_date,
        group_id: row.group_id == null ? null : String(row.group_id),
        academic_year_id: row.academic_year_id == null ? null : String(row.academic_year_id),
        subject_id: row.subject_id == null ? null : String(row.subject_id),
        teacher_id: row.teacher_id == null ? null : String(row.teacher_id),
        final_grade: Number(row.final_grade ?? 0),
        student_grade_count: Number(row.student_grade_count ?? 0),
      }));

      return this.wrap(filters, rows, total);
    } catch {
      throw new ServiceUnavailableException('Exam grades report unavailable.');
    }
  }

  private normalize(query: PeopleDirectoryQueryDto) {
    return {
      academic_year_id: query.academic_year_id ?? null,
      group_id: query.group_id ?? null,
      student_id: query.student_id ?? null,
      month: query.month ?? null,
      page: query.page ?? 1,
      per_page: query.per_page ?? DEFAULT_PER_PAGE,
    };
  }

  private wrap(
    filters: Record<string, unknown>,
    data: Record<string, unknown>[],
    total: number,
  ) {
    const page = Number(filters.page ?? 1);
    const perPage = Number(filters.per_page ?? DEFAULT_PER_PAGE);
    return {
      filters,
      data,
      meta: {
        total,
        page,
        per_page: perPage,
        last_page: total === 0 ? 1 : Math.ceil(total / perPage),
      },
      totals: { count: total },
    };
  }

  private async resolveCurrentAcademicYearId(): Promise<string | null> {
    const rows = (await this.studentRepo.manager.query(
      `SELECT id FROM academic_years
       WHERE deleted_at IS NULL
         AND start_date <= CURDATE()
         AND end_date >= CURDATE()
       ORDER BY id ASC
       LIMIT 1`,
    )) as Array<{ id: string | number }>;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return String(rows[0].id);
  }
}
