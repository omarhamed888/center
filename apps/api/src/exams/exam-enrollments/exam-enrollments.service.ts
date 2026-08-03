import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { GroupTeacherSubjectEntity } from '../../groups/groups/entities/group-teacher-subject.entity';
import { GradeEntity } from '../../settings/grades/entities/grade.entity';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import {
  OPERATIONAL_AUDIT_TYPES,
  OperationalAuditService,
  type OperationalAuditContext,
} from '../../operational-audit/operational-audit.service';
import {
  PublicStorageService, type PublicStorageUpload, type ReadablePublicFile,
} from '../../storage/public-storage.service';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import {
  RealtimeNotificationsService,
  type PersistedStudentNotification,
} from '../../integrations/realtime-notifications/realtime-notifications.service';
import type {
  CreateExamEnrollmentDto,
  ExamEnrollmentGradeBandDto,
  UpdateExamEnrollmentDto,
} from './dto/exam-enrollment.dto';
import { ExamEnrollmentGradeEntity } from './entities/exam-enrollment-grade.entity';
import { ExamEnrollmentEntity } from './entities/exam-enrollment.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';
import { loadLocaleNames, loadTeacherNames } from '../../common/enrichment/locale-name-lookup';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class ExamEnrollmentsService {
  constructor(
    private readonly source: DataSource,
    private readonly operationalAudit: OperationalAuditService,
    private readonly publicStorage: PublicStorageService,
    private readonly realtimeNotifications: RealtimeNotificationsService,
    @InjectRepository(ExamEnrollmentEntity)
    private readonly enrollments: Repository<ExamEnrollmentEntity>,
    @InjectRepository(ExamEnrollmentGradeEntity)
    private readonly grades: Repository<ExamEnrollmentGradeEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(GroupTeacherSubjectEntity)
    private readonly teacherSubjects: Repository<GroupTeacherSubjectEntity>,
    @InjectRepository(SubjectEntity) private readonly subjects: Repository<SubjectEntity>,
    @InjectRepository(GradeEntity) private readonly gradeSettings: Repository<GradeEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      // Mirror Laravel RecordOrderScope on exam_enrollments.name ASC
      const rows = await this.enrollments.createQueryBuilder('exam')
        .leftJoinAndSelect('exam.grades', 'grade')
        .leftJoinAndSelect('grade.gradeSettings', 'gradeSettings')
        .leftJoinAndSelect('gradeSettings.translations', 'translation')
        .orderBy('exam.name', 'ASC')
        .addOrderBy('grade.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      const names = await this.loadDisplayNames(rows);
      return rows.map((row) => this.map(row, DEFAULT_LOCALE, names));
    } catch {
      throw new ServiceUnavailableException('Exam enrollments service unavailable.');
    }
  }

  async show(id: string) {
    try {
      const row = await this.enrollments.findOne({
        where: { id },
        relations: { grades: { gradeSettings: { translations: true } } },
      });
      if (!row) throw new NotFoundException('Not found.');
      const names = await this.loadDisplayNames([row]);
      return this.map(row, DEFAULT_LOCALE, names);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Exam enrollments service unavailable.');
    }
  }

  /** Compatibility metadata; binary bytes are served by GET :id/file. */
  async getImageDownloadMetadata(id: string) {
    try {
      const row = await this.enrollments.findOne({ where: { id } });
      if (!row) throw new NotFoundException('Not found.');
      return this.mapImageDownloadMetadata(row);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Exam enrollments service unavailable.');
    }
  }

  async getImageFile(id: string): Promise<ReadablePublicFile> {
    try {
      const row = await this.enrollments.findOne({ where: { id } });
      if (!row) throw new NotFoundException('Not found.');
      const imagePath = this.normalizeImage(row.image);
      if (!imagePath) throw new NotFoundException('File not found.');
      return await this.publicStorage.readExamFile(imagePath);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Exam enrollment file unavailable.');
    }
  }

  /** Pure helper for unit tests — basename of stored path string. */
  mapImageDownloadMetadata(row: Pick<ExamEnrollmentEntity, 'id' | 'image'>) {
    const imagePath = this.normalizeImage(row.image);
    const filename = imagePath ? imagePath.split(/[/\\]/).pop() || null : null;
    return {
      exam_enrollment_id: String(row.id),
      image_path: imagePath,
      filename,
      available: imagePath != null,
    };
  }

  async create(body: CreateExamEnrollmentDto, context: OperationalAuditContext) {
    this.assertDistinctGrades(body.grades);
    let notifications: PersistedStudentNotification[] = [];
    try {
      await this.assertGradeSettingsExist(body.grades);
      const resolved = await this.resolveEnrollmentFks(body.group_id, body.subject_id);
      const testDate = this.defaultTestDate(body.test_date);
      const created = await this.source.transaction(async (manager) => {
        const exam = await manager.save(ExamEnrollmentEntity, {
          name: body.name.trim(),
          image: null,
          testDate,
          groupId: body.group_id,
          academicYearId: resolved.academicYearId,
          teacherId: resolved.teacherId,
          subjectId: body.subject_id,
          finalGrade: body.final_grade,
          gradingType: body.grading_type,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await this.operationalAudit.append(manager, {
          context,
          event: 'created',
          auditableType: OPERATIONAL_AUDIT_TYPES.examEnrollment,
          auditableId: String(exam.id),
          newValues: this.auditValues(exam),
        });
        await this.replaceGrades(manager, String(exam.id), body.grades);
        if (this.isCurrentOrFutureDate(testDate)) {
          notifications = await this.appendEnrollmentNotifications(
            manager,
            body.group_id,
            resolved.academicYearId,
            `Exam "${exam.name}" is scheduled for ${testDate}.`,
          );
        }
        const loaded = await manager.findOne(ExamEnrollmentEntity, {
          where: { id: exam.id },
          relations: { grades: { gradeSettings: { translations: true } } },
        });
        if (!loaded) throw new ServiceUnavailableException('Exam enrollments service unavailable.');
        const names = await this.loadDisplayNames([loaded]);
        return this.map(loaded, DEFAULT_LOCALE, names);
      });
      await this.realtimeNotifications.broadcast(notifications);
      return created;
    } catch (error) {
      if (
        error instanceof BadRequestException
        || error instanceof NotFoundException
        || error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Exam enrollments service unavailable.');
    }
  }

  async update(id: string, body: UpdateExamEnrollmentDto, context: OperationalAuditContext) {
    this.assertDistinctGrades(body.grades);
    let notifications: PersistedStudentNotification[] = [];
    try {
      await this.assertGradeSettingsExist(body.grades);
      const resolved = await this.resolveEnrollmentFks(body.group_id, body.subject_id);
      const testDate = this.defaultTestDate(body.test_date);
      const result = await this.source.transaction(async (manager) => {
        const existing = await manager.findOne(ExamEnrollmentEntity, { where: { id } });
        if (!existing) throw new NotFoundException('Not found.');
        const previousDate = existing.testDate;
        const oldValues = this.auditValues(existing);
        existing.name = body.name.trim();
        existing.testDate = testDate;
        existing.groupId = body.group_id;
        existing.academicYearId = resolved.academicYearId;
        // Mirror intended create rule when group/subject change (Laravel update left teacher stale)
        existing.teacherId = resolved.teacherId;
        existing.subjectId = body.subject_id;
        existing.finalGrade = body.final_grade;
        existing.gradingType = body.grading_type;
        existing.updatedAt = new Date();
        const updated = await manager.save(ExamEnrollmentEntity, existing);
        await this.operationalAudit.append(manager, {
          context,
          event: 'updated',
          auditableType: OPERATIONAL_AUDIT_TYPES.examEnrollment,
          auditableId: String(updated.id),
          oldValues,
          newValues: this.auditValues(updated),
        });
        // Mirror controller: delete then recreate exam_enrollment_grades
        await manager.delete(ExamEnrollmentGradeEntity, { examEnrollmentsId: id });
        await this.replaceGrades(manager, id, body.grades);
        if (this.isCurrentOrFutureDate(testDate)) {
          const verb = this.isCurrentOrFutureDate(previousDate) ? 'was updated for' : 'is scheduled for';
          notifications = await this.appendEnrollmentNotifications(
            manager,
            body.group_id,
            resolved.academicYearId,
            `Exam "${updated.name}" ${verb} ${testDate}.`,
          );
        }
        const loaded = await manager.findOne(ExamEnrollmentEntity, {
          where: { id },
          relations: { grades: { gradeSettings: { translations: true } } },
        });
        if (!loaded) throw new NotFoundException('Not found.');
        const names = await this.loadDisplayNames([loaded]);
        return this.map(loaded, DEFAULT_LOCALE, names);
      });
      await this.realtimeNotifications.broadcast(notifications);
      return result;
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof BadRequestException
        || error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Exam enrollments service unavailable.');
    }
  }

  async uploadImage(id: string, file: PublicStorageUpload, context: OperationalAuditContext) {
    const stored = await this.publicStorage.storeExamFile(file);
    let oldPath: string | null = null;
    try {
      await this.source.transaction(async (manager) => {
        const existing = await manager.findOne(ExamEnrollmentEntity, { where: { id } });
        if (!existing) throw new NotFoundException('Not found.');
        oldPath = this.normalizeImage(existing.image);
        const oldValues = this.auditValues(existing);
        existing.image = stored.relativePath;
        existing.updatedAt = new Date();
        const updated = await manager.save(ExamEnrollmentEntity, existing);
        await this.operationalAudit.append(manager, {
          context,
          event: 'updated',
          auditableType: OPERATIONAL_AUDIT_TYPES.examEnrollment,
          auditableId: String(updated.id),
          oldValues,
          newValues: this.auditValues(updated),
        });
      });
    } catch (error) {
      await this.publicStorage.removeExamFileBestEffort(stored.relativePath);
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Exam enrollment file upload failed.');
    }
    if (oldPath && oldPath !== stored.relativePath) {
      await this.publicStorage.removeExamFileBestEffort(oldPath);
    }
    return this.show(id);
  }

  async removeImage(id: string, context: OperationalAuditContext): Promise<void> {
    let oldPath: string | null = null;
    try {
      await this.source.transaction(async (manager) => {
        const existing = await manager.findOne(ExamEnrollmentEntity, { where: { id } });
        if (!existing) throw new NotFoundException('Not found.');
        oldPath = this.normalizeImage(existing.image);
        if (!oldPath) return;
        const oldValues = this.auditValues(existing);
        existing.image = null;
        existing.updatedAt = new Date();
        const updated = await manager.save(ExamEnrollmentEntity, existing);
        await this.operationalAudit.append(manager, {
          context,
          event: 'updated',
          auditableType: OPERATIONAL_AUDIT_TYPES.examEnrollment,
          auditableId: String(updated.id),
          oldValues,
          newValues: this.auditValues(updated),
        });
      });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Exam enrollment file removal failed.');
    }
    await this.publicStorage.removeExamFileBestEffort(oldPath);
  }

  async remove(id: string, context: OperationalAuditContext) {
    let oldPath: string | null = null;
    try {
      await this.source.transaction(async (manager) => {
        const existing = await manager.findOne(ExamEnrollmentEntity, { where: { id } });
        if (!existing) throw new NotFoundException('Not found.');
        oldPath = this.normalizeImage(existing.image);
      // No SoftDeletes on exam_enrollments — hard delete; grades cascade via FK
        await manager.delete(ExamEnrollmentEntity, { id });
        await this.operationalAudit.append(manager, {
          context,
          event: 'deleted',
          auditableType: OPERATIONAL_AUDIT_TYPES.examEnrollment,
          auditableId: String(existing.id),
          oldValues: this.auditValues(existing),
        });
      });
      await this.publicStorage.removeExamFileBestEffort(oldPath);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Exam enrollments service unavailable.');
    }
  }

  /** Mirror ExamEnrollment model creating hook: null test_date → today Y-m-d. */
  defaultTestDate(value: string | null | undefined, now = new Date()): string {
    if (value !== null && value !== undefined && String(value).trim() !== '') {
      return String(value).trim();
    }
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  assertDistinctGrades(grades: ExamEnrollmentGradeBandDto[]) {
    const mins = grades.map((grade) => grade.min_value);
    const maxes = grades.map((grade) => grade.max_value);
    if (new Set(mins).size !== mins.length) {
      throw new BadRequestException('min_value values must be distinct.');
    }
    if (new Set(maxes).size !== maxes.length) {
      throw new BadRequestException('max_value values must be distinct.');
    }
  }

  private auditValues(exam: ExamEnrollmentEntity): Record<string, unknown> {
    return {
      name: exam.name,
      image: exam.image,
      test_date: exam.testDate,
      group_id: exam.groupId,
      academic_year_id: exam.academicYearId,
      teacher_id: exam.teacherId,
      subject_id: exam.subjectId,
      final_grade: Number(exam.finalGrade),
      grading_type: exam.gradingType,
    };
  }

  private isCurrentOrFutureDate(value: string | null | undefined, now = new Date()): boolean {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    return value >= this.defaultTestDate(null, now);
  }

  private async appendEnrollmentNotifications(
    manager: DataSource['manager'],
    groupId: string,
    academicYearId: string | null,
    message: string,
  ): Promise<PersistedStudentNotification[]> {
    if (!academicYearId) return [];
    const memberships = await manager.find(StudentGroupEntity, {
      where: { groupId, academicYearId },
    });
    const studentIds = [...new Set(
      memberships.map((membership) => membership.studentId)
        .filter((studentId): studentId is string => studentId !== null),
    )];
    return this.realtimeNotifications.append(
      manager,
      studentIds.map((studentId) => ({ studentId, message })),
    );
  }

  private async resolveEnrollmentFks(groupId: string, subjectId: string) {
    const group = await this.groups.findOne({ where: { id: groupId } });
    if (!group) throw new BadRequestException('group_id is invalid.');
    const subject = await this.subjects.findOne({ where: { id: subjectId } });
    if (!subject) throw new BadRequestException('subject_id is invalid.');
    // Mirror DBExamEnrollmentRepository::create — teacher from group_teacher_subjects when present
    const link = await this.teacherSubjects.findOne({
      where: { groupId, subjectId },
    });
    return {
      academicYearId: group.academicYearId,
      teacherId: link?.teacherId ?? null,
    };
  }

  private async assertGradeSettingsExist(grades: ExamEnrollmentGradeBandDto[]) {
    const ids = [...new Set(grades.map((grade) => grade.grade_settings_id))];
    const found = await this.gradeSettings.find({ where: { id: In(ids) } });
    if (found.length !== ids.length) {
      throw new BadRequestException('grade_settings_id is invalid.');
    }
  }

  private async replaceGrades(
    manager: DataSource['manager'],
    examId: string,
    grades: ExamEnrollmentGradeBandDto[],
  ) {
    for (const grade of grades) {
      await manager.save(ExamEnrollmentGradeEntity, {
        examEnrollmentsId: examId,
        gradeSettingsId: grade.grade_settings_id,
        minValue: Math.trunc(Number(grade.min_value)),
        maxValue: Math.trunc(Number(grade.max_value)),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  private normalizeImage(value: string | null | undefined): string | null {
    if (value === null || value === undefined) return null;
    const trimmed = String(value).trim();
    return trimmed === '' ? null : trimmed;
  }

  private async loadDisplayNames(rows: ExamEnrollmentEntity[]) {
    const [groupNames, subjectNames, teacherNames] = await Promise.all([
      loadLocaleNames(this.source, 'group', rows.map((row) => row.groupId), DEFAULT_LOCALE),
      loadLocaleNames(this.source, 'subject', rows.map((row) => row.subjectId), DEFAULT_LOCALE),
      loadTeacherNames(this.source, rows.map((row) => row.teacherId)),
    ]);
    return { groupNames, subjectNames, teacherNames };
  }

  private map(
    row: ExamEnrollmentEntity,
    preferredLocale = DEFAULT_LOCALE,
    names: {
      groupNames: Map<string, string>;
      subjectNames: Map<string, string>;
      teacherNames: Map<string, string>;
    } = { groupNames: new Map(), subjectNames: new Map(), teacherNames: new Map() },
  ) {
    const grades = [...(row.grades ?? [])].sort((left, right) => Number(right.id) - Number(left.id));
    const groupId = row.groupId === null ? null : String(row.groupId);
    const subjectId = row.subjectId === null ? null : String(row.subjectId);
    const teacherId = row.teacherId === null ? null : String(row.teacherId);
    return {
      id: String(row.id),
      name: row.name,
      image: row.image,
      test_date: row.testDate,
      group_id: groupId,
      academic_year_id: row.academicYearId === null ? null : String(row.academicYearId),
      teacher_id: teacherId,
      subject_id: subjectId,
      group_name: groupId == null ? null : (names.groupNames.get(groupId) ?? null),
      subject_name: subjectId == null ? null : (names.subjectNames.get(subjectId) ?? null),
      teacher_name: teacherId == null ? null : (names.teacherNames.get(teacherId) ?? null),
      final_grade: Number(row.finalGrade),
      grading_type: row.gradingType,
      locale: preferredLocale,
      grades: grades.map((grade) => this.mapGrade(grade, preferredLocale)),
    };
  }

  private mapGrade(grade: ExamEnrollmentGradeEntity, preferredLocale = DEFAULT_LOCALE) {
    const settings = grade.gradeSettings;
    const translation = settings?.translations?.find((item) => item.locale === preferredLocale)
      ?? settings?.translations?.[0];
    return {
      id: String(grade.id),
      grade_settings_id: String(grade.gradeSettingsId),
      grade_settings_name: translation?.name ?? '',
      grade_settings_color: settings?.color ?? '',
      min_value: Number(grade.minValue),
      max_value: Number(grade.maxValue),
      locale: translation?.locale ?? preferredLocale,
    };
  }
}
