import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import { GroupEntity } from '../groups/entities/group.entity';
import type { CreateGroupScheduleDto, TimeSlotDto, UpdateGroupScheduleDto } from './dto/group-schedule.dto';
import { GroupScheduleEntity } from './entities/group-schedule.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';
import {
  loadGroupFkSnapshots,
  loadLocaleNames,
  loadScheduleTeacherNames,
  type GroupFkSnapshot,
} from '../../common/enrichment/locale-name-lookup';

const WEEK_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const DEFAULT_LOCALE = 'ar';

type ScheduleNameBundle = {
  groupNames: Map<string, string>;
  subjectNames: Map<string, string>;
  studyClassNames: Map<string, string>;
  classroomNames: Map<string, string>;
  teacherNames: Map<string, string>;
  groupFks: Map<string, GroupFkSnapshot>;
};

@Injectable()
export class GroupSchedulesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(GroupScheduleEntity) private readonly schedules: Repository<GroupScheduleEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(SubjectEntity) private readonly subjects: Repository<SubjectEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      // Mirror Laravel getAll: one row per (group_id, subject_id) with whereHas('group').
      // Paginate after grouping — TypeORM skip/take + join distinct subquery fails closed on this shape.
      const rows = await this.schedules.createQueryBuilder('schedule')
        .innerJoin(GroupEntity, 'grp', 'grp.id = schedule.group_id AND grp.deleted_at IS NULL')
        .orderBy('schedule.group_id', 'ASC')
        .addOrderBy('schedule.subject_id', 'ASC')
        .addOrderBy('schedule.id', 'ASC')
        .getMany();

      const grouped = new Map<string, GroupScheduleEntity[]>();
      for (const row of rows) {
        if (row.subjectId == null) continue;
        const key = `${row.groupId}:${row.subjectId}`;
        const bucket = grouped.get(key) ?? [];
        bucket.push(row);
        grouped.set(key, bucket);
      }

      const pairs = [...grouped.keys()].map((key) => {
        const [groupId, subjectId] = key.split(':');
        return { groupId, subjectId };
      });
      const names = await this.loadNameBundle(pairs);
      const mapped = pairs.map(({ groupId, subjectId }) => {
        const slots = grouped.get(`${groupId}:${subjectId}`) ?? [];
        return this.map(groupId, subjectId, slots, names);
      });
      return mapped.slice(page.skip, page.skip + page.take);
    } catch {
      throw new ServiceUnavailableException('Group schedules service unavailable.');
    }
  }

  async show(groupId: string, subjectId: string) {
    try {
      const slots = await this.loadSlots(groupId, subjectId);
      if (slots.length === 0) throw new NotFoundException('Not found.');
      const group = await this.groups.findOne({ where: { id: groupId } });
      if (!group) throw new NotFoundException('Not found.');
      const names = await this.loadNameBundle([{ groupId, subjectId }]);
      return this.map(groupId, subjectId, slots, names);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group schedules service unavailable.');
    }
  }

  async create(body: CreateGroupScheduleDto) {
    try {
      await this.assertForeignKeys(body.group_id, body.subject_id);
      this.assertUniqueTimeSlots(body.time_slots);

      const existing = await this.loadSlots(body.group_id, body.subject_id);
      if (existing.length > 0) {
        throw new ConflictException('Schedule already exists for this group and subject.');
      }

      await this.assertNoScheduleConflicts(body.group_id, body.subject_id, body.time_slots, []);

      return await this.source.transaction(async (manager) => {
        await this.insertSlots(manager, body.group_id, body.subject_id, body.time_slots);
        const slots = await this.loadSlots(body.group_id, body.subject_id, manager);
        const names = await this.loadNameBundle([{ groupId: body.group_id, subjectId: body.subject_id }]);
        return this.map(body.group_id, body.subject_id, slots, names);
      });
    } catch (error) {
      if (
        error instanceof BadRequestException
        || error instanceof ConflictException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Group schedules service unavailable.');
    }
  }

  async update(groupId: string, subjectId: string, body: UpdateGroupScheduleDto) {
    try {
      if (body.group_id !== groupId || body.subject_id !== subjectId) {
        throw new BadRequestException('group_id and subject_id must match the path.');
      }
      await this.assertForeignKeys(groupId, subjectId);
      this.assertUniqueTimeSlots(body.time_slots);

      const existing = await this.loadSlots(groupId, subjectId);
      if (existing.length === 0) throw new NotFoundException('Not found.');

      // Exclude rows that will be replaced (Laravel update validates with schedule_id exclusions).
      const excludeIds = existing.map((row) => String(row.id));
      await this.assertNoScheduleConflicts(groupId, subjectId, body.time_slots, excludeIds);

      return await this.source.transaction(async (manager) => {
        // Mirror Laravel DBGroupScheduleRepository::update — delete then recreate.
        await manager.createQueryBuilder()
          .delete()
          .from(GroupScheduleEntity)
          .where('group_id = :groupId', { groupId })
          .andWhere('subject_id = :subjectId', { subjectId })
          .execute();
        await this.insertSlots(manager, groupId, subjectId, body.time_slots);
        const slots = await this.loadSlots(groupId, subjectId, manager);
        const names = await this.loadNameBundle([{ groupId, subjectId }]);
        return this.map(groupId, subjectId, slots, names);
      });
    } catch (error) {
      if (
        error instanceof BadRequestException
        || error instanceof ConflictException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Group schedules service unavailable.');
    }
  }

  async remove(groupId: string, subjectId: string) {
    try {
      const group = await this.groups.findOne({ where: { id: groupId } });
      if (!group) throw new NotFoundException('Not found.');
      const existing = await this.loadSlots(groupId, subjectId);
      if (existing.length === 0) throw new NotFoundException('Not found.');
      // Hard delete — group_schedules has no SoftDeletes.
      await this.schedules.createQueryBuilder()
        .delete()
        .from(GroupScheduleEntity)
        .where('group_id = :groupId', { groupId })
        .andWhere('subject_id = :subjectId', { subjectId })
        .execute();
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group schedules service unavailable.');
    }
  }

  /** Exposed for unit tests — mirrors Laravel UniqueTimeSlots overlap rule. */
  timeSlotsOverlap(slots: Array<{ day_of_week: number; start_time: string; end_time: string }>): boolean {
    const byDay = new Map<number, Array<{ start: string; end: string }>>();
    for (const slot of slots) {
      const daySlots = byDay.get(slot.day_of_week) ?? [];
      for (const existing of daySlots) {
        if (slot.start_time < existing.end && slot.end_time > existing.start) {
          return true;
        }
      }
      daySlots.push({ start: slot.start_time, end: slot.end_time });
      byDay.set(slot.day_of_week, daySlots);
    }
    return false;
  }

  private assertUniqueTimeSlots(slots: TimeSlotDto[]) {
    if (this.timeSlotsOverlap(slots)) {
      throw new BadRequestException('Time slots for the same day must not overlap.');
    }
  }

  private async assertForeignKeys(groupId: string, subjectId: string) {
    if (!(await this.groups.findOne({ where: { id: groupId } }))) {
      throw new BadRequestException('group_id is invalid.');
    }
    if (!(await this.subjects.findOne({ where: { id: subjectId } }))) {
      throw new BadRequestException('subject_id is invalid.');
    }
  }

  /**
   * Mirror Laravel UniqueGroupSchedule: classroom + teacher day/time overlaps
   * within the same academic year. Uses subject_id correctly (Laravel update
   * incorrectly passes time_slots as the constructor subjectId).
   */
  private async assertNoScheduleConflicts(
    groupId: string,
    subjectId: string,
    slots: TimeSlotDto[],
    excludeScheduleIds: string[],
  ) {
    const group = await this.groups.findOne({ where: { id: groupId } });
    if (!group) throw new BadRequestException('group_id is invalid.');
    const academicYearId = group.academicYearId == null ? null : String(group.academicYearId);
    const classroomId = group.classroomId == null ? null : String(group.classroomId);
    if (!academicYearId || !classroomId) {
      throw new BadRequestException('group_id is missing classroom or academic year.');
    }

    const teacherRows = await this.source.query(
      `SELECT teacher_id AS teacherId
       FROM group_teacher_subjects
       WHERE group_id = ?
         AND subject_id = ?
         AND academic_year_id = ?
       LIMIT 1`,
      [groupId, subjectId, academicYearId],
    ) as Array<{ teacherId: string | number | null }>;
    const teacherId = teacherRows[0]?.teacherId == null ? null : String(teacherRows[0].teacherId);

    for (const slot of slots) {
      const excludeIds = [
        ...excludeScheduleIds,
        ...(slot.schedule_id ? [slot.schedule_id] : []),
      ];
      const uniqueExclude = [...new Set(excludeIds)];

      const classroomConflict = await this.findClassroomConflict(
        classroomId,
        academicYearId,
        slot.day_of_week,
        this.toMysqlTime(slot.start_time),
        this.toMysqlTime(slot.end_time),
        uniqueExclude,
      );
      if (classroomConflict) {
        throw new ConflictException(
          `Classroom schedule conflict on ${WEEK_DAYS[slot.day_of_week]} ${slot.start_time}-${slot.end_time}.`,
        );
      }

      if (teacherId) {
        const teacherConflict = await this.findTeacherConflict(
          teacherId,
          academicYearId,
          slot.day_of_week,
          this.toMysqlTime(slot.start_time),
          this.toMysqlTime(slot.end_time),
          uniqueExclude,
        );
        if (teacherConflict) {
          throw new ConflictException(
            `Teacher schedule conflict on ${WEEK_DAYS[slot.day_of_week]} ${slot.start_time}-${slot.end_time}.`,
          );
        }
      }
    }
  }

  private async findClassroomConflict(
    classroomId: string,
    academicYearId: string,
    dayOfWeek: number,
    startTime: string,
    endTime: string,
    excludeIds: string[],
  ): Promise<boolean> {
    // Mirror UniqueGroupSchedule classroom overlap: start < end AND end > start.
    let sql = `SELECT group_schedules.id AS id
      FROM group_schedules
      INNER JOIN \`groups\` ON \`groups\`.id = group_schedules.group_id
      WHERE \`groups\`.classroom_id = ?
        AND \`groups\`.deleted_at IS NULL
        AND group_schedules.day_of_week = ?
        AND \`groups\`.academic_year_id = ?
        AND group_schedules.start_time < ?
        AND group_schedules.end_time > ?`;
    const params: Array<string | number> = [classroomId, dayOfWeek, academicYearId, endTime, startTime];
    if (excludeIds.length > 0) {
      sql += ` AND group_schedules.id NOT IN (${excludeIds.map(() => '?').join(',')})`;
      params.push(...excludeIds);
    }
    sql += ' LIMIT 1';
    const rows = await this.source.query(sql, params) as Array<{ id: string | number }>;
    return rows.length > 0;
  }

  private async findTeacherConflict(
    teacherId: string,
    academicYearId: string,
    dayOfWeek: number,
    startTime: string,
    endTime: string,
    excludeIds: string[],
  ): Promise<boolean> {
    let sql = `SELECT group_schedules.id AS id
      FROM group_schedules
      INNER JOIN group_teacher_subjects
        ON group_teacher_subjects.group_id = group_schedules.group_id
       AND group_teacher_subjects.subject_id = group_schedules.subject_id
      WHERE group_teacher_subjects.teacher_id = ?
        AND group_schedules.day_of_week = ?
        AND group_teacher_subjects.academic_year_id = ?
        AND group_schedules.start_time < ?
        AND group_schedules.end_time > ?`;
    const params: Array<string | number> = [teacherId, dayOfWeek, academicYearId, endTime, startTime];
    if (excludeIds.length > 0) {
      sql += ` AND group_schedules.id NOT IN (${excludeIds.map(() => '?').join(',')})`;
      params.push(...excludeIds);
    }
    sql += ' LIMIT 1';
    const rows = await this.source.query(sql, params) as Array<{ id: string | number }>;
    return rows.length > 0;
  }

  private async insertSlots(
    manager: EntityManager,
    groupId: string,
    subjectId: string,
    slots: TimeSlotDto[],
  ) {
    const now = new Date();
    for (const slot of slots) {
      await manager.save(GroupScheduleEntity, {
        groupId,
        subjectId,
        dayOfWeek: slot.day_of_week,
        startTime: this.toMysqlTime(slot.start_time),
        endTime: this.toMysqlTime(slot.end_time),
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  private async loadSlots(
    groupId: string,
    subjectId: string,
    manager?: EntityManager,
  ): Promise<GroupScheduleEntity[]> {
    const repo = manager ? manager.getRepository(GroupScheduleEntity) : this.schedules;
    return repo.find({
      where: { groupId, subjectId },
      order: { id: 'ASC' },
    });
  }

  private toMysqlTime(hm: string): string {
    return hm.length === 5 ? `${hm}:00` : hm;
  }

  private formatHm(value: string): string {
    // MySQL TIME may return HH:MM:SS or Date-like strings depending on driver.
    const match = String(value).match(/(\d{2}):(\d{2})/);
    if (!match) return value;
    return `${match[1]}:${match[2]}`;
  }

  private async loadNameBundle(
    pairs: Array<{ groupId: string; subjectId: string }>,
  ): Promise<ScheduleNameBundle> {
    const groupIds = pairs.map((p) => p.groupId);
    const subjectIds = pairs.map((p) => p.subjectId);
    const groupFks = await loadGroupFkSnapshots(this.source, groupIds);
    const [groupNames, subjectNames, studyClassNames, classroomNames, teacherNames] = await Promise.all([
      loadLocaleNames(this.source, 'group', groupIds, DEFAULT_LOCALE),
      loadLocaleNames(this.source, 'subject', subjectIds, DEFAULT_LOCALE),
      loadLocaleNames(
        this.source,
        'study_class',
        [...groupFks.values()].map((fk) => fk.studyClassId),
        DEFAULT_LOCALE,
      ),
      loadLocaleNames(
        this.source,
        'classroom',
        [...groupFks.values()].map((fk) => fk.classroomId),
        DEFAULT_LOCALE,
      ),
      loadScheduleTeacherNames(this.source, pairs),
    ]);
    return { groupNames, subjectNames, studyClassNames, classroomNames, teacherNames, groupFks };
  }

  private map(
    groupId: string,
    subjectId: string,
    slots: GroupScheduleEntity[],
    names: ScheduleNameBundle = {
      groupNames: new Map(),
      subjectNames: new Map(),
      studyClassNames: new Map(),
      classroomNames: new Map(),
      teacherNames: new Map(),
      groupFks: new Map(),
    },
  ) {
    const fks = names.groupFks.get(groupId);
    const studyClassId = fks?.studyClassId ?? null;
    const classroomId = fks?.classroomId ?? null;
    return {
      group_id: groupId,
      subject_id: subjectId,
      group_name: names.groupNames.get(groupId) ?? null,
      subject_name: names.subjectNames.get(subjectId) ?? null,
      teacher_name: names.teacherNames.get(`${groupId}:${subjectId}`) ?? null,
      study_class_name: studyClassId == null ? null : (names.studyClassNames.get(studyClassId) ?? null),
      classroom_name: classroomId == null ? null : (names.classroomNames.get(classroomId) ?? null),
      time_slots: slots.map((slot) => ({
        id: String(slot.id),
        day_of_week: slot.dayOfWeek,
        start_time: this.formatHm(slot.startTime),
        end_time: this.formatHm(slot.endTime),
      })),
    };
  }
}
