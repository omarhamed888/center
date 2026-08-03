import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import {
  OPERATIONAL_AUDIT_TYPES,
  OperationalAuditService,
  type OperationalAuditContext,
} from '../../operational-audit/operational-audit.service';
import {
  RealtimeNotificationsService,
  type PersistedStudentNotification,
} from '../../integrations/realtime-notifications/realtime-notifications.service';
import { ExamEnrollmentEntity } from '../exam-enrollments/entities/exam-enrollment.entity';
import type { ExamGradeScoreDto, UpsertExamGradesDto } from './dto/exam-grade.dto';
import { ExamGradeEntity } from './entities/exam-grade.entity';
import {
  buildExamGradesDownloadXlsx,
  EXAM_GRADES_DOWNLOAD_FILENAME,
  EXAM_GRADES_XLSX_CONTENT_TYPE,
  parseExamGradesXlsx,
} from './exam-grades-xlsx';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

@Injectable()
export class ExamGradesService {
  constructor(
    private readonly source: DataSource,
    private readonly operationalAudit: OperationalAuditService,
    private readonly realtimeNotifications: RealtimeNotificationsService,
    @InjectRepository(ExamGradeEntity)
    private readonly grades: Repository<ExamGradeEntity>,
    @InjectRepository(ExamEnrollmentEntity)
    private readonly enrollments: Repository<ExamEnrollmentEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(StudentGroupEntity)
    private readonly studentGroups: Repository<StudentGroupEntity>,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(AcademicYearEntity)
    private readonly academicYears: Repository<AcademicYearEntity>,
  ) {}

  /** Mirror DBExamGradesRepository::getAll — enrollments that already have student grades. */
  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.enrollments.createQueryBuilder('exam')
        .innerJoin(ExamGradeEntity, 'grade', 'grade.test_id = exam.id')
        .select('exam.id', 'id')
        .addSelect('exam.name', 'name')
        .addSelect('exam.test_date', 'testDate')
        .addSelect('exam.group_id', 'groupId')
        .addSelect('exam.academic_year_id', 'academicYearId')
        .addSelect('exam.subject_id', 'subjectId')
        .addSelect('exam.teacher_id', 'teacherId')
        .addSelect('exam.final_grade', 'finalGrade')
        .addSelect('exam.grading_type', 'gradingType')
        .addSelect('COUNT(grade.id)', 'studentGradeCount')
        .groupBy('exam.id')
        .addGroupBy('exam.name')
        .addGroupBy('exam.test_date')
        .addGroupBy('exam.group_id')
        .addGroupBy('exam.academic_year_id')
        .addGroupBy('exam.subject_id')
        .addGroupBy('exam.teacher_id')
        .addGroupBy('exam.final_grade')
        .addGroupBy('exam.grading_type')
        .orderBy('exam.name', 'ASC')
        .skip(page.skip)
        .take(page.take)
        .getRawMany<{
          id: string;
          name: string;
          testDate: string | null;
          groupId: string | null;
          academicYearId: string | null;
          subjectId: string | null;
          teacherId: string | null;
          finalGrade: string;
          gradingType: 'percentage' | 'absolute';
          studentGradeCount: string;
        }>();

      return rows.map((row) => ({
        test_id: String(row.id),
        name: row.name,
        test_date: row.testDate,
        group_id: row.groupId === null || row.groupId === undefined ? null : String(row.groupId),
        academic_year_id: row.academicYearId === null || row.academicYearId === undefined
          ? null
          : String(row.academicYearId),
        subject_id: row.subjectId === null || row.subjectId === undefined ? null : String(row.subjectId),
        teacher_id: row.teacherId === null || row.teacherId === undefined ? null : String(row.teacherId),
        final_grade: Number(row.finalGrade),
        grading_type: row.gradingType,
        student_grade_count: Number(row.studentGradeCount),
      }));
    } catch {
      throw new ServiceUnavailableException('Exam grades service unavailable.');
    }
  }

  /**
   * Mirror ExamDetails / checkGrade — grades for an enrollment plus group roster context.
   * Rejects when the exam group no longer exists.
   */
  async show(testId: string) {
    try {
      const exam = await this.enrollments.findOne({ where: { id: testId } });
      if (!exam) throw new NotFoundException('Not found.');
      if (exam.groupId == null) {
        throw new BadRequestException('Cannot enter grades because the exam group no longer exists.');
      }
      const group = await this.groups.findOne({ where: { id: exam.groupId } });
      if (!group) {
        throw new BadRequestException('Cannot enter grades because the exam group no longer exists.');
      }

      const academicYearId = exam.academicYearId ?? group.academicYearId;
      if (group.academicYearId == null) {
        throw new BadRequestException('Cannot enter grades because the exam group no longer exists.');
      }
      const enrollments = await this.studentGroups.find({
        where: {
          groupId: exam.groupId,
          academicYearId: group.academicYearId,
        },
      });
      const rosterIds = [...new Set(
        enrollments
          .map((row) => (row.studentId == null ? null : String(row.studentId)))
          .filter((id): id is string => id != null && id !== ''),
      )];
      const rosterStudents = rosterIds.length === 0
        ? []
        : await this.students.find({
          where: { id: In(rosterIds) },
          order: { name: 'ASC', id: 'ASC' },
        });

      const existing = await this.grades.find({
        where: { testId },
        order: { id: 'DESC' },
      });
      const gradeByStudent = new Map(
        existing
          .filter((row) => row.studentId != null)
          .map((row) => [String(row.studentId), row]),
      );

      return {
        test_id: String(exam.id),
        name: exam.name,
        test_date: exam.testDate,
        group_id: String(exam.groupId),
        academic_year_id: academicYearId === null ? null : String(academicYearId),
        subject_id: exam.subjectId === null ? null : String(exam.subjectId),
        teacher_id: exam.teacherId === null ? null : String(exam.teacherId),
        final_grade: Number(exam.finalGrade),
        grading_type: exam.gradingType,
        students: rosterStudents.map((student) => {
          const saved = gradeByStudent.get(String(student.id));
          // Livewire defaults missing attend to true
          const attend = saved ? Boolean(saved.attend) : true;
          return {
            student_id: String(student.id),
            student_name: student.name,
            student_code: student.code,
            grade: saved ? this.mapGradeValue(saved.grade) : null,
            attend,
            exam_grade_id: saved ? String(saved.id) : null,
          };
        }),
        grades: existing.map((row) => this.mapRow(row)),
      };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Exam grades service unavailable.');
    }
  }

  /**
   * Upsert student scores for an enrollment.
   * Mirrors DBExamGradesRepository create/updateGrade + Livewire/Import calculation rules.
   */
  async upsert(testId: string, body: UpsertExamGradesDto, context: OperationalAuditContext) {
    const notifications: PersistedStudentNotification[] = [];
    try {
      const exam = await this.enrollments.findOne({ where: { id: testId } });
      if (!exam) throw new NotFoundException('Not found.');
      if (exam.groupId == null) {
        throw new BadRequestException('Cannot enter grades because the exam group no longer exists.');
      }
      const group = await this.groups.findOne({ where: { id: exam.groupId } });
      if (!group) {
        throw new BadRequestException('Cannot enter grades because the exam group no longer exists.');
      }

      const academicYearId = body.academic_year_id
        ?? (exam.academicYearId === null ? null : String(exam.academicYearId))
        ?? (group.academicYearId === null ? null : String(group.academicYearId));
      if (academicYearId == null) {
        throw new BadRequestException('academic_year_id is invalid.');
      }
      const year = await this.academicYears.findOne({ where: { id: academicYearId } });
      if (!year) throw new BadRequestException('academic_year_id is invalid.');

      const studentIds = [...new Set(body.scores.map((score) => score.student_id))];
      if (studentIds.length !== body.scores.length) {
        throw new BadRequestException('student_id values must be distinct.');
      }
      const students = await this.students.find({ where: { id: In(studentIds) } });
      if (students.length !== studentIds.length) {
        throw new BadRequestException('student_id is invalid.');
      }

      const finalGrade = Number(exam.finalGrade);
      const prepared = body.scores.map((score) => this.applyScoreRules(score, finalGrade));

      await this.source.transaction(async (manager) => {
        for (const score of prepared) {
          const existing = await manager.findOne(ExamGradeEntity, {
            where: { testId, studentId: score.student_id },
          });
          if (existing) {
            const oldValues = this.auditValues(existing);
            const oldGrade = this.formatNotificationGrade(existing.grade, existing.attend);
            existing.grade = score.grade === null ? null : String(score.grade);
            existing.attend = score.attend;
            existing.academicYearId = academicYearId;
            existing.updatedAt = new Date();
            const updated = await manager.save(ExamGradeEntity, existing);
            await this.operationalAudit.append(manager, {
              context,
              event: 'updated',
              auditableType: OPERATIONAL_AUDIT_TYPES.examGrade,
              auditableId: String(updated.id),
              oldValues,
              newValues: this.auditValues(updated),
            });
            notifications.push(...await this.realtimeNotifications.append(manager, [{
              studentId: score.student_id,
              message: `Your grade for "${exam.name}" changed from ${oldGrade} to ${this.formatNotificationGrade(updated.grade, updated.attend)}.`,
            }]));
          } else {
            const created = await manager.save(ExamGradeEntity, {
              testId,
              studentId: score.student_id,
              academicYearId,
              grade: score.grade === null ? null : String(score.grade),
              attend: score.attend,
              createdAt: new Date(),
              updatedAt: new Date(),
            });
            await this.operationalAudit.append(manager, {
              context,
              event: 'created',
              auditableType: OPERATIONAL_AUDIT_TYPES.examGrade,
              auditableId: String(created.id),
              newValues: this.auditValues(created),
            });
            notifications.push(...await this.realtimeNotifications.append(manager, [{
              studentId: score.student_id,
              message: `Your grade for "${exam.name}" is ${this.formatNotificationGrade(created.grade, created.attend)}.`,
            }]));
          }
        }
      });

      await this.realtimeNotifications.broadcast(notifications);
      return this.show(testId);
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof BadRequestException
        || error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Exam grades service unavailable.');
    }
  }

  /**
   * Mirror ExamEnrollmentController::downloadGradeExcel + StudentsGradesExport.
   * Returns xlsx buffer + filename/content-type for the HTTP download response.
   */
  async downloadExcel(testId: string): Promise<{
    buffer: Buffer;
    filename: string;
    contentType: string;
  }> {
    try {
      const exam = await this.enrollments.findOne({ where: { id: testId } });
      if (!exam) throw new NotFoundException('Not found.');
      if (exam.groupId == null) {
        throw new BadRequestException('Cannot download grades because the exam group no longer exists.');
      }
      const group = await this.groups.findOne({ where: { id: exam.groupId } });
      if (!group) {
        throw new BadRequestException('Cannot download grades because the exam group no longer exists.');
      }

      // Laravel downloadGradeExcel filters student_groups by group_id only (no academic year).
      const enrollments = await this.studentGroups.find({
        where: { groupId: exam.groupId },
      });
      const rosterIds = [...new Set(
        enrollments
          .map((row) => (row.studentId == null ? null : String(row.studentId)))
          .filter((id): id is string => id != null && id !== ''),
      )];
      const rosterStudents = rosterIds.length === 0
        ? []
        : await this.students.find({
          where: { id: In(rosterIds) },
          order: { name: 'ASC', id: 'ASC' },
        });

      const buffer = await buildExamGradesDownloadXlsx({
        testId: String(exam.id),
        examName: exam.name,
        students: rosterStudents.map((student) => ({
          code: student.code,
          name: student.name,
        })),
      });

      return {
        buffer,
        filename: EXAM_GRADES_DOWNLOAD_FILENAME,
        contentType: EXAM_GRADES_XLSX_CONTENT_TYPE,
      };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Exam grades service unavailable.');
    }
  }

  /**
   * Mirror ExamEnrollmentController::uploadExamGrades + ExamGradesImport.
   * Row errors accumulate (grade over final_grade skips row); validation-style
   * parse errors are returned alongside successful upserts.
   */
  async importFromExcel(buffer: Buffer, context: OperationalAuditContext) {
    try {
      const parsed = await parseExamGradesXlsx(buffer);
      const errors = [...parsed.errors];
      let imported = 0;

      return await this.source.transaction(async (manager) => {
        for (const row of parsed.rows) {
        const student = await this.students.findOne({ where: { code: row.student_code } });
        if (!student) {
          errors.push({ row: row.row, error: 'student_code is invalid.' });
          continue;
        }
        const exam = await this.enrollments.findOne({ where: { id: row.test_id } });
        if (!exam) {
          errors.push({ row: row.row, error: 'test_id is invalid.' });
          continue;
        }

        // ExamGradesImport: grade > final_grade → row error + skip (does not clamp)
        if (row.grade !== null && row.grade > Number(exam.finalGrade)) {
          errors.push({
            row: row.row,
            error: 'Grade exceeds the maximum allowed grade for this subject.',
          });
          continue;
        }

        const attend = row.attend;
        const grade = !attend ? null : row.grade;
        const academicYearId = exam.academicYearId === null ? null : String(exam.academicYearId);

        const existing = await manager.findOne(ExamGradeEntity, {
          where: { testId: row.test_id, studentId: String(student.id) },
        });
        if (existing) {
          const oldValues = this.auditValues(existing);
          existing.grade = grade === null ? null : String(grade);
          existing.attend = attend;
          existing.academicYearId = academicYearId;
          existing.updatedAt = new Date();
          const updated = await manager.save(ExamGradeEntity, existing);
          await this.operationalAudit.append(manager, {
            context,
            event: 'updated',
            auditableType: OPERATIONAL_AUDIT_TYPES.examGrade,
            auditableId: String(updated.id),
            oldValues,
            newValues: this.auditValues(updated),
          });
        } else {
          const created = await manager.save(ExamGradeEntity, {
            testId: row.test_id,
            studentId: String(student.id),
            academicYearId,
            grade: grade === null ? null : String(grade),
            attend,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          await this.operationalAudit.append(manager, {
            context,
            event: 'created',
            auditableType: OPERATIONAL_AUDIT_TYPES.examGrade,
            auditableId: String(created.id),
            newValues: this.auditValues(created),
          });
        }
        imported += 1;
        }

        return { imported, errors };
      });
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new ServiceUnavailableException('Exam grades service unavailable.');
    }
  }

  /** Mirror DBExamGradesRepository::delete('test_id', $id) — hard-delete all student grades for enrollment. */
  async remove(testId: string, context: OperationalAuditContext): Promise<void> {
    try {
      await this.source.transaction(async (manager) => {
        const rows = await manager.find(ExamGradeEntity, { where: { testId } });
        for (const row of rows) {
          await manager.delete(ExamGradeEntity, { id: row.id });
          await this.operationalAudit.append(manager, {
            context,
            event: 'deleted',
            auditableType: OPERATIONAL_AUDIT_TYPES.examGrade,
            auditableId: String(row.id),
            oldValues: this.auditValues(row),
          });
        }
      });
    } catch {
      throw new ServiceUnavailableException('Exam grades service unavailable.');
    }
  }

  /**
   * Livewire ExamDetails + ExamGradesImport rules:
   * - missing attend defaults to true
   * - attend false/0 clears grade to null
   * - grade above final_grade is clamped to final_grade
   */
  applyScoreRules(score: ExamGradeScoreDto, finalGrade: number): {
    student_id: string;
    grade: number | null;
    attend: boolean;
  } {
    const attend = score.attend === undefined ? true : Boolean(score.attend);
    if (!attend) {
      return { student_id: score.student_id, grade: null, attend: false };
    }
    if (score.grade === null || score.grade === undefined) {
      return { student_id: score.student_id, grade: null, attend: true };
    }
    let grade = Number(score.grade);
    if (Number.isNaN(grade) || grade < 0) {
      throw new BadRequestException('grade is invalid.');
    }
    if (grade > finalGrade) {
      grade = finalGrade;
    }
    return { student_id: score.student_id, grade, attend: true };
  }

  private mapRow(row: ExamGradeEntity) {
    return {
      id: String(row.id),
      test_id: row.testId === null ? null : String(row.testId),
      student_id: row.studentId === null ? null : String(row.studentId),
      academic_year_id: row.academicYearId === null ? null : String(row.academicYearId),
      grade: this.mapGradeValue(row.grade),
      attend: Boolean(row.attend),
    };
  }

  private auditValues(row: ExamGradeEntity): Record<string, unknown> {
    return {
      grade: row.grade === null ? null : Number(row.grade),
      attend: Boolean(row.attend),
      academic_year_id: row.academicYearId,
      deleted_at: null,
    };
  }

  private formatNotificationGrade(grade: string | null, attend: boolean): string {
    if (!attend) return 'absent';
    return grade === null || grade === '' ? 'not entered' : String(Number(grade));
  }

  private mapGradeValue(value: string | null): number | null {
    if (value === null || value === undefined || value === '') return null;
    return Number(value);
  }
}
