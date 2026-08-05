import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { ClassroomEntity } from '../../settings/classrooms/entities/classroom.entity';
import { FinanceEntity } from '../../financials/expenses/entities/finance.entity';
import { ExamEnrollmentEntity } from '../../exams/exam-enrollments/entities/exam-enrollment.entity';
import { GroupSessionEntity } from '../../groups/group-sessions/entities/group-session.entity';

const DEFAULT_LOCALE = 'ar';

export type StatisticsRow = {
  category: string;
  count: number;
};

@Injectable()
export class StatisticsReportService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(TeacherEntity) private readonly teachers: Repository<TeacherEntity>,
    @InjectRepository(AdminEntity) private readonly admins: Repository<AdminEntity>,
    @InjectRepository(ClassroomEntity) private readonly classrooms: Repository<ClassroomEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(StudentGroupEntity)
    private readonly studentGroups: Repository<StudentGroupEntity>,
    @InjectRepository(GroupSessionEntity)
    private readonly sessions: Repository<GroupSessionEntity>,
    @InjectRepository(ExamEnrollmentEntity)
    private readonly enrollments: Repository<ExamEnrollmentEntity>,
    @InjectRepository(FinanceEntity) private readonly finances: Repository<FinanceEntity>,
  ) {}

  async list(preferredLocale = DEFAULT_LOCALE) {
    try {
      const academicYearId = await this.resolveCurrentAcademicYearId();

      const [
        activeStudents,
        activeTeachers,
        adminsCount,
        classroomsCount,
        groupsCount,
        sessionsCount,
        enrollmentsCount,
        expenseSumRaw,
      ] = await Promise.all([
        this.students.count({ where: { active: true } }),
        this.teachers.count({ where: { active: true } }),
        this.admins.count({ where: { active: true } }),
        this.classrooms.count(),
        this.groups.count(),
        this.sessions.count(),
        this.enrollments.count(),
        this.finances
          .createQueryBuilder('finance')
          .select('COALESCE(SUM(finance.value), 0)', 'total')
          .getRawOne<{ total: string | number }>(),
      ]);

      let studentsWithGroups = 0;
      let studentsWithoutGroups = 0;

      if (academicYearId) {
        const enrolledIds = await this.studentGroups
          .createQueryBuilder('sg')
          .innerJoin(
            'groups',
            'grp',
            'grp.id = sg.group_id AND grp.deleted_at IS NULL AND grp.academic_year_id = sg.academic_year_id',
          )
          .where('sg.academic_year_id = :yearId', { yearId: academicYearId })
          .select('DISTINCT sg.student_id', 'student_id')
          .getRawMany<{ student_id: string }>();

        const enrolledSet = new Set(
          enrolledIds.map((r) => String(r.student_id)).filter((id) => id && id !== 'null'),
        );
        studentsWithGroups = enrolledSet.size;

        const activeStudentRows = await this.students.find({
          where: { active: true },
          select: ['id'],
        });
        studentsWithoutGroups = activeStudentRows.filter((s) => !enrolledSet.has(String(s.id))).length;
      } else {
        studentsWithGroups = 0;
        studentsWithoutGroups = activeStudents;
      }

      const studyClassRows = academicYearId
        ? ((await this.source.query(
            `SELECT COALESCE(sct.name, CONCAT('Study class #', sc.id)) AS category,
                    COUNT(sg.id) AS count
             FROM study_classes sc
             INNER JOIN \`groups\` g
               ON g.study_class_id = sc.id
              AND g.deleted_at IS NULL
              AND g.academic_year_id = ?
             LEFT JOIN study_class_translations sct
               ON sct.study_class_id = sc.id AND sct.locale = ?
             LEFT JOIN student_groups sg
               ON sg.group_id = g.id AND sg.academic_year_id = ?
             WHERE sc.deleted_at IS NULL
             GROUP BY sc.id, sct.name
             ORDER BY sc.id ASC`,
            [academicYearId, preferredLocale, academicYearId],
          )) as Array<{ category: string; count: string | number }>)
        : [];

      const groupRows = academicYearId
        ? ((await this.source.query(
            `SELECT COALESCE(gt.name, CONCAT('Group #', g.id)) AS category,
                    COUNT(sg.id) AS count
             FROM \`groups\` g
             LEFT JOIN group_translations gt
               ON gt.group_id = g.id AND gt.locale = ?
             LEFT JOIN student_groups sg
               ON sg.group_id = g.id AND sg.academic_year_id = ?
             WHERE g.deleted_at IS NULL
               AND g.academic_year_id = ?
             GROUP BY g.id, gt.name
             ORDER BY g.id ASC`,
            [preferredLocale, academicYearId, academicYearId],
          )) as Array<{ category: string; count: string | number }>)
        : [];

      const data: StatisticsRow[] = [
        { category: 'Students', count: activeStudents },
        { category: 'Teachers', count: activeTeachers },
        { category: 'Admins', count: adminsCount },
        { category: 'Classrooms', count: classroomsCount },
        { category: 'Groups', count: groupsCount },
        { category: 'Sessions', count: sessionsCount },
        { category: 'Exam enrollments', count: enrollmentsCount },
        { category: 'Expense total', count: Number(expenseSumRaw?.total ?? 0) },
        { category: 'Students With Groups', count: studentsWithGroups },
        { category: 'Students Without Groups', count: studentsWithoutGroups },
        ...studyClassRows.map((row) => ({
          category: String(row.category),
          count: Number(row.count ?? 0),
        })),
        ...groupRows.map((row) => ({
          category: String(row.category),
          count: Number(row.count ?? 0),
        })),
      ];

      return {
        filters: { academic_year_id: academicYearId },
        data,
        meta: {
          total: data.length,
          page: 1,
          per_page: data.length || 1,
          last_page: 1,
        },
        totals: { count: data.length },
      };
    } catch {
      throw new ServiceUnavailableException('Statistics report unavailable.');
    }
  }

  private async resolveCurrentAcademicYearId(): Promise<string | null> {
    const rows = (await this.source.query(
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
