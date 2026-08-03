import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { ClassroomEntity } from '../../settings/classrooms/entities/classroom.entity';
import { StudyClassEntity } from '../../settings/study-classes/entities/study-class.entity';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import type { CreateGroupDto, UpdateGroupDto } from './dto/group.dto';
import { GroupEntity } from './entities/group.entity';
import { GroupTeacherSubjectEntity } from './entities/group-teacher-subject.entity';
import { GroupTranslationEntity } from './entities/group-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';
import { loadLocaleNames } from '../../common/enrichment/locale-name-lookup';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class GroupsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(GroupTranslationEntity) private readonly translations: Repository<GroupTranslationEntity>,
    @InjectRepository(GroupTeacherSubjectEntity) private readonly teacherSubjects: Repository<GroupTeacherSubjectEntity>,
    @InjectRepository(AcademicYearEntity) private readonly academicYears: Repository<AcademicYearEntity>,
    @InjectRepository(StudyClassEntity) private readonly studyClasses: Repository<StudyClassEntity>,
    @InjectRepository(ClassroomEntity) private readonly classrooms: Repository<ClassroomEntity>,
    @InjectRepository(SubjectEntity) private readonly subjects: Repository<SubjectEntity>,
    @InjectRepository(TeacherEntity) private readonly teachers: Repository<TeacherEntity>,
    @InjectRepository(StudentGroupEntity) private readonly studentGroups: Repository<StudentGroupEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.groups.createQueryBuilder('grp')
        .leftJoinAndSelect('grp.translations', 'translation')
        .leftJoinAndSelect('grp.teacherSubjects', 'link')
        .orderBy('grp.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      const remainById = await this.loadRemainCounts(rows);
      const studyClassNames = await loadLocaleNames(
        this.source,
        'study_class',
        rows.map((row) => row.studyClassId),
        DEFAULT_LOCALE,
      );
      return rows.map((row) => this.map(
        row,
        DEFAULT_LOCALE,
        remainById.get(String(row.id)) ?? 0,
        studyClassNames,
      ));
    } catch {
      throw new ServiceUnavailableException('Groups service unavailable.');
    }
  }

  async show(id: string) {
    try {
      const group = await this.groups.findOne({
        where: { id },
        relations: { translations: true, teacherSubjects: true },
      });
      if (!group) throw new NotFoundException('Not found.');
      const remainById = await this.loadRemainCounts([group]);
      return this.mapWithStudyClassName(group, DEFAULT_LOCALE, remainById.get(id) ?? 0);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Groups service unavailable.');
    }
  }

  async create(body: CreateGroupDto) {
    try {
      await this.assertForeignKeys(body);
      return await this.source.transaction(async (manager) => {
        const group = await manager.save(GroupEntity, {
          academicYearId: body.academic_year_id,
          studyClassId: body.study_class_id,
          classroomId: body.classroom_id,
          paymentStudent: body.payment_student.toFixed(2),
          studentNumber: body.student_number,
          sessionNumber: 0,
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(GroupTranslationEntity, {
          groupId: String(group.id),
          locale: DEFAULT_LOCALE,
          name: body.name.trim(),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await this.syncTeacherSubjects(manager, String(group.id), body.academic_year_id, body.subject_ids, body.teacher_ids);
        const loaded = await manager.findOne(GroupEntity, {
          where: { id: group.id },
          relations: { translations: true, teacherSubjects: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Groups service unavailable.');
        return this.mapWithStudyClassName(loaded, DEFAULT_LOCALE, loaded.studentNumber);
      });
    } catch (error) {
      if (
        error instanceof BadRequestException
        || error instanceof ConflictException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Groups service unavailable.');
    }
  }

  async update(id: string, body: UpdateGroupDto) {
    const locale = body.locale?.trim() || DEFAULT_LOCALE;
    const trimmed = body.name.trim();
    try {
      const group = await this.groups.findOne({
        where: { id },
        relations: { translations: true, teacherSubjects: true },
      });
      if (!group) throw new NotFoundException('Not found.');
      await this.assertForeignKeys(body);
      // Mirror Laravel GroupRequest update: unique:group_translations ignore group_id
      const clash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.group_id <> :id', { id })
        .getOne();
      if (clash) throw new ConflictException('Name already exists.');

      return await this.source.transaction(async (manager) => {
        group.academicYearId = body.academic_year_id;
        group.studyClassId = body.study_class_id;
        group.classroomId = body.classroom_id;
        group.paymentStudent = body.payment_student.toFixed(2);
        group.studentNumber = body.student_number;
        group.updatedAt = new Date();
        await manager.save(GroupEntity, group);

        const translation = group.translations.find((item) => item.locale === locale);
        if (translation) {
          translation.name = trimmed;
          translation.updatedAt = new Date();
          await manager.save(GroupTranslationEntity, translation);
        } else {
          await manager.save(GroupTranslationEntity, {
            groupId: id,
            locale,
            name: trimmed,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }

        await manager.createQueryBuilder()
          .delete()
          .from(GroupTeacherSubjectEntity)
          .where('group_id = :groupId', { groupId: id })
          .andWhere('academic_year_id = :yearId', { yearId: body.academic_year_id })
          .execute();
        await this.syncTeacherSubjects(manager, id, body.academic_year_id, body.subject_ids, body.teacher_ids);

        const loaded = await manager.findOne(GroupEntity, {
          where: { id },
          relations: { translations: true, teacherSubjects: true },
        });
        if (!loaded) throw new NotFoundException('Not found.');
        const remainById = await this.loadRemainCounts([loaded], manager);
        return this.mapWithStudyClassName(loaded, locale, remainById.get(id) ?? 0);
      });
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof ConflictException
        || error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Groups service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const group = await this.groups.findOne({ where: { id } });
      if (!group) throw new NotFoundException('Not found.');
      await this.groups.softRemove(group);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Groups service unavailable.');
    }
  }

  /**
   * Repository `active()` exists even though GroupController lacks changeActive/route.
   * Nest exposes it for SoftDeletes + active parity with other Phase 7 slices.
   */
  async changeActive(id: string, value: string) {
    try {
      const group = await this.groups.findOne({ where: { id } });
      if (!group) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      group.active = value === 'true';
      group.updatedAt = new Date();
      await this.groups.save(group);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  /** Pair subject_ids[i] with teacher_ids[i]; skip when teacher missing (Laravel DBGroupsRepository). */
  pairSubjectTeachers(subjectIds: string[], teacherIds: string[]): Array<{ subjectId: string; teacherId: string }> {
    const pairs: Array<{ subjectId: string; teacherId: string }> = [];
    for (let index = 0; index < subjectIds.length; index += 1) {
      const teacherId = teacherIds[index];
      if (teacherId) pairs.push({ subjectId: subjectIds[index], teacherId });
    }
    return pairs;
  }

  private async assertForeignKeys(body: Pick<
    CreateGroupDto,
    'academic_year_id' | 'study_class_id' | 'classroom_id' | 'subject_ids' | 'teacher_ids'
  >) {
    if (!(await this.academicYears.findOne({ where: { id: body.academic_year_id } }))) {
      throw new BadRequestException('academic_year_id is invalid.');
    }
    if (!(await this.studyClasses.findOne({ where: { id: body.study_class_id } }))) {
      throw new BadRequestException('study_class_id is invalid.');
    }
    if (!(await this.classrooms.findOne({ where: { id: body.classroom_id } }))) {
      throw new BadRequestException('classroom_id is invalid.');
    }

    const subjectIds = [...new Set(body.subject_ids.map(String))];
    const subjects = await this.subjects.createQueryBuilder('subject')
      .where('subject.id IN (:...ids)', { ids: subjectIds })
      .getMany();
    if (subjects.length !== subjectIds.length) {
      throw new BadRequestException('subject_ids contains an invalid subject.');
    }

    const teacherIds = [...new Set(body.teacher_ids.map(String))];
    const teachers = await this.teachers.createQueryBuilder('teacher')
      .where('teacher.id IN (:...ids)', { ids: teacherIds })
      .getMany();
    if (teachers.length !== teacherIds.length) {
      throw new BadRequestException('teacher_ids contains an invalid teacher.');
    }
  }

  private async syncTeacherSubjects(
    manager: EntityManager,
    groupId: string,
    academicYearId: string,
    subjectIds: string[],
    teacherIds: string[],
  ) {
    const now = new Date();
    for (const pair of this.pairSubjectTeachers(subjectIds, teacherIds)) {
      await manager.save(GroupTeacherSubjectEntity, {
        groupId,
        subjectId: pair.subjectId,
        teacherId: pair.teacherId,
        academicYearId,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  private async loadRemainCounts(
    groups: GroupEntity[],
    manager?: EntityManager,
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    for (const group of groups) {
      const yearId = group.academicYearId == null ? null : String(group.academicYearId);
      let enrolled = 0;
      if (yearId) {
        const repo = manager
          ? manager.getRepository(StudentGroupEntity)
          : this.studentGroups;
        enrolled = await repo.createQueryBuilder('link')
          .where('link.group_id = :groupId', { groupId: String(group.id) })
          .andWhere('link.academic_year_id = :yearId', { yearId })
          .getCount();
      }
      map.set(String(group.id), group.studentNumber - enrolled);
    }
    return map;
  }

  private async mapWithStudyClassName(row: GroupEntity, preferredLocale: string, remain: number) {
    const studyClassNames = await loadLocaleNames(
      this.source,
      'study_class',
      [row.studyClassId],
      preferredLocale,
    );
    return this.map(row, preferredLocale, remain, studyClassNames);
  }

  private map(
    row: GroupEntity,
    preferredLocale: string,
    remain: number,
    studyClassNames: Map<string, string> = new Map(),
  ) {
    const translation = row.translations?.find((item) => item.locale === preferredLocale)
      ?? row.translations?.[0];
    const links = (row.teacherSubjects ?? []).filter((link) => {
      if (row.academicYearId == null) return true;
      return String(link.academicYearId) === String(row.academicYearId);
    });
    const studyClassId = row.studyClassId == null ? null : String(row.studyClassId);
    return {
      id: String(row.id),
      name: translation?.name ?? '',
      locale: translation?.locale ?? preferredLocale,
      academic_year_id: row.academicYearId == null ? null : String(row.academicYearId),
      study_class_id: studyClassId,
      study_class_name: studyClassId == null ? null : (studyClassNames.get(studyClassId) ?? null),
      classroom_id: row.classroomId == null ? null : String(row.classroomId),
      payment_student: Number(row.paymentStudent),
      student_number: row.studentNumber,
      session_number: row.sessionNumber,
      remain,
      subject_ids: links.map((link) => String(link.subjectId)).filter((id) => id !== 'null'),
      teacher_ids: links.map((link) => String(link.teacherId)).filter((id) => id !== 'null'),
      active: Boolean(row.active),
    };
  }
}
