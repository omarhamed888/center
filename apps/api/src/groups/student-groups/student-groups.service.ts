import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { StudentEntity } from '../../identity/entities/student.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import type { CreateStudentGroupDto, UpdateStudentGroupDto } from './dto/student-group.dto';
import { GroupEntity } from '../groups/entities/group.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class StudentGroupsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(StudentGroupEntity) private readonly studentGroups: Repository<StudentGroupEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(AcademicYearEntity) private readonly academicYears: Repository<AcademicYearEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const yearId = await this.resolveCurrentAcademicYearId();
      if (!yearId) return [];

      // Mirror Laravel getAll: groups that have student_groups for the current academic year.
      const links = await this.studentGroups.find({ where: { academicYearId: yearId } });
      const groupIds = [...new Set(
        links
          .map((link) => (link.groupId == null ? null : String(link.groupId)))
          .filter((id): id is string => id != null && id !== ''),
      )];
      if (groupIds.length === 0) return [];

      const rows = await this.groups.createQueryBuilder('grp')
        .leftJoinAndSelect('grp.translations', 'translation')
        .where('grp.id IN (:...groupIds)', { groupIds })
        .orderBy('grp.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();

      const result = [];
      for (const group of rows) {
        const studentIds = await this.loadStudentIds(String(group.id), yearId);
        result.push(await this.mapGroup(group, yearId, studentIds));
      }
      return result;
    } catch {
      throw new ServiceUnavailableException('Student groups service unavailable.');
    }
  }

  async show(groupId: string) {
    try {
      const group = await this.groups.findOne({
        where: { id: groupId },
        relations: { translations: true },
      });
      if (!group) throw new NotFoundException('Not found.');
      const yearId = group.academicYearId == null ? null : String(group.academicYearId);
      if (!yearId) throw new NotFoundException('Not found.');
      const studentIds = await this.loadStudentIds(groupId, yearId);
      return this.mapGroup(group, yearId, studentIds, true);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Student groups service unavailable.');
    }
  }

  async create(body: CreateStudentGroupDto) {
    try {
      await this.assertForeignKeys(body.group_id, body.academic_year_id, body.student_ids);
      const group = await this.groups.findOne({
        where: { id: body.group_id },
        relations: { translations: true },
      });
      if (!group) throw new BadRequestException('group_id is invalid.');

      await this.assertCapacity(group, body.student_ids.length);
      await this.assertCreateUniqueness(body.group_id, body.academic_year_id, body.student_ids);
      await this.assertNoScheduleConflicts(body.student_ids, body.group_id);

      return await this.source.transaction(async (manager) => {
        const now = new Date();
        for (const studentId of body.student_ids) {
          await manager.save(StudentGroupEntity, {
            studentId,
            groupId: body.group_id,
            academicYearId: body.academic_year_id,
            createdAt: now,
            updatedAt: now,
          });
        }
        const studentIds = await this.loadStudentIds(body.group_id, body.academic_year_id, manager);
        return this.mapGroup(group, body.academic_year_id, studentIds, true);
      });
    } catch (error) {
      if (
        error instanceof BadRequestException
        || error instanceof ConflictException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Student groups service unavailable.');
    }
  }

  async update(groupId: string, body: UpdateStudentGroupDto) {
    try {
      await this.assertForeignKeys(groupId, body.academic_year_id, body.student_ids);
      const group = await this.groups.findOne({
        where: { id: groupId },
        relations: { translations: true },
      });
      if (!group) throw new NotFoundException('Not found.');

      const existing = await this.studentGroups.find({
        where: { groupId, academicYearId: body.academic_year_id },
      });
      const existingIds = existing
        .map((row) => (row.studentId == null ? null : String(row.studentId)))
        .filter((id): id is string => id != null);
      const toAdd = body.student_ids.filter((id) => !existingIds.includes(id));

      await this.assertCapacity(group, body.student_ids.length);
      await this.assertUpdateUniqueness(groupId, body.academic_year_id, toAdd);
      await this.assertNoScheduleConflicts(toAdd, groupId);

      return await this.source.transaction(async (manager) => {
        // Mirror Laravel DBStudentGroupsRepository::update — delete removed, create added.
        await manager.createQueryBuilder()
          .delete()
          .from(StudentGroupEntity)
          .where('group_id = :groupId', { groupId })
          .andWhere('academic_year_id = :yearId', { yearId: body.academic_year_id })
          .andWhere('student_id NOT IN (:...studentIds)', { studentIds: body.student_ids })
          .execute();

        const now = new Date();
        for (const studentId of toAdd) {
          await manager.save(StudentGroupEntity, {
            studentId,
            groupId,
            academicYearId: body.academic_year_id,
            createdAt: now,
            updatedAt: now,
          });
        }

        const studentIds = await this.loadStudentIds(groupId, body.academic_year_id, manager);
        return this.mapGroup(group, body.academic_year_id, studentIds, true);
      });
    } catch (error) {
      if (
        error instanceof BadRequestException
        || error instanceof ConflictException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Student groups service unavailable.');
    }
  }

  async remove(groupId: string) {
    try {
      const group = await this.groups.findOne({ where: { id: groupId } });
      if (!group) throw new NotFoundException('Not found.');
      const yearId = group.academicYearId == null ? null : String(group.academicYearId);
      if (!yearId) throw new NotFoundException('Not found.');
      // Hard delete — student_groups has no SoftDeletes.
      await this.studentGroups.createQueryBuilder()
        .delete()
        .from(StudentGroupEntity)
        .where('group_id = :groupId', { groupId })
        .andWhere('academic_year_id = :yearId', { yearId })
        .execute();
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Student groups service unavailable.');
    }
  }

  /** Exposed for unit tests — Livewire remain = student_number - selected count. */
  computeRemain(studentNumber: number, enrolledCount: number): number {
    return studentNumber - enrolledCount;
  }

  private async resolveCurrentAcademicYearId(): Promise<string | null> {
    // Mirror Laravel getCurrentAcademicYear() using MySQL CURDATE() (same DB clock).
    const rows = await this.source.query(
      `SELECT id FROM academic_years
       WHERE deleted_at IS NULL
         AND start_date <= CURDATE()
         AND end_date >= CURDATE()
       ORDER BY id ASC
       LIMIT 1`,
    ) as Array<{ id: string | number }>;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return String(rows[0].id);
  }

  private async assertForeignKeys(groupId: string, academicYearId: string, studentIds: string[]) {
    if (!(await this.academicYears.findOne({ where: { id: academicYearId } }))) {
      throw new BadRequestException('academic_year_id is invalid.');
    }
    if (!(await this.groups.findOne({ where: { id: groupId } }))) {
      throw new BadRequestException('group_id is invalid.');
    }
    const uniqueIds = [...new Set(studentIds.map(String))];
    const rows = await this.students.createQueryBuilder('student')
      .where('student.id IN (:...ids)', { ids: uniqueIds })
      .getMany();
    if (rows.length !== uniqueIds.length) {
      throw new BadRequestException('student_ids contains an invalid student.');
    }
  }

  private async assertCapacity(group: GroupEntity, finalCount: number) {
    if (group.studentNumber > 0 && finalCount > group.studentNumber) {
      throw new BadRequestException(
        'No more students can be added to this group. Maximum student limit reached.',
      );
    }
  }

  private async assertCreateUniqueness(groupId: string, academicYearId: string, studentIds: string[]) {
    // Mirror StudentGroupRequest unique(student_id)+group_id and DB unique(student_id, academic_year_id).
    const inGroup = await this.studentGroups.find({
      where: { groupId, studentId: In(studentIds) },
    });
    if (inGroup.length > 0) {
      throw new ConflictException('student_ids already enrolled in this group.');
    }
    const inYear = await this.studentGroups.find({
      where: { academicYearId, studentId: In(studentIds) },
    });
    if (inYear.length > 0) {
      throw new ConflictException('student_ids already enrolled for this academic year.');
    }
  }

  private async assertUpdateUniqueness(groupId: string, academicYearId: string, toAdd: string[]) {
    if (toAdd.length === 0) return;
    const inYear = await this.studentGroups.createQueryBuilder('link')
      .where('link.academic_year_id = :yearId', { yearId: academicYearId })
      .andWhere('link.student_id IN (:...ids)', { ids: toAdd })
      .andWhere('link.group_id <> :groupId', { groupId })
      .getMany();
    if (inYear.length > 0) {
      throw new ConflictException('student_ids already enrolled for this academic year.');
    }
  }

  private async assertNoScheduleConflicts(studentIds: string[], groupId: string) {
    for (const studentId of studentIds) {
      if (await this.hasScheduleConflict(this.source.manager, studentId, groupId)) {
        throw new ConflictException(
          'The student is already registered in a group with a conflicting schedule.',
        );
      }
    }
  }

  /**
   * Mirror Laravel UniqueStudentSchedule + students Nest assignGroups conflict SQL.
   */
  private async hasScheduleConflict(
    manager: EntityManager,
    studentId: string,
    groupId: string,
  ): Promise<boolean> {
    const rows = await manager.query(
      `SELECT 1 AS hit
       FROM group_schedules AS new_schedules
       WHERE new_schedules.group_id = ?
         AND EXISTS (
           SELECT 1
           FROM group_schedules AS existing_schedules
           INNER JOIN student_groups
             ON student_groups.group_id = existing_schedules.group_id
           INNER JOIN \`groups\` AS target_group
             ON target_group.id = ?
           WHERE student_groups.student_id = ?
             AND student_groups.academic_year_id = target_group.academic_year_id
             AND existing_schedules.day_of_week = new_schedules.day_of_week
             AND (
               (new_schedules.start_time BETWEEN existing_schedules.start_time AND existing_schedules.end_time)
               OR (new_schedules.end_time BETWEEN existing_schedules.start_time AND existing_schedules.end_time)
               OR (new_schedules.start_time <= existing_schedules.start_time AND new_schedules.end_time >= existing_schedules.end_time)
               OR (existing_schedules.start_time <= new_schedules.start_time AND existing_schedules.end_time >= new_schedules.end_time)
             )
         )
       LIMIT 1`,
      [groupId, groupId, studentId],
    ) as Array<{ hit: number }>;
    return rows.length > 0;
  }

  private async loadStudentIds(
    groupId: string,
    academicYearId: string,
    manager?: EntityManager,
  ): Promise<string[]> {
    const repo = manager ? manager.getRepository(StudentGroupEntity) : this.studentGroups;
    const links = await repo.find({
      where: { groupId, academicYearId },
      order: { id: 'DESC' },
    });
    return links
      .map((link) => (link.studentId == null ? null : String(link.studentId)))
      .filter((id): id is string => id != null);
  }

  private async mapGroup(
    group: GroupEntity,
    academicYearId: string,
    studentIds: string[],
    includeStudents = false,
  ) {
    const translation = group.translations?.find((item) => item.locale === DEFAULT_LOCALE)
      ?? group.translations?.[0];
    const remain = this.computeRemain(group.studentNumber, studentIds.length);
    const base = {
      id: String(group.id),
      name: translation?.name ?? '',
      academic_year_id: academicYearId,
      student_number: group.studentNumber,
      student_group_count: studentIds.length,
      remain,
      student_ids: studentIds,
    };
    if (!includeStudents) return base;

    const students = studentIds.length === 0
      ? []
      : await this.students.createQueryBuilder('student')
        .where('student.id IN (:...ids)', { ids: studentIds })
        .getMany();
    const byId = new Map(students.map((student) => [String(student.id), student]));
    return {
      ...base,
      students: studentIds.map((id) => {
        const student = byId.get(id);
        return {
          id,
          name: student?.name ?? '',
          code: student?.code ?? '',
        };
      }),
    };
  }
}
