import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { StudentEntity } from '../../identity/entities/student.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import { BehaviorEntity } from '../../settings/behaviors/entities/behavior.entity';
import { DailyStudyEntity } from '../../settings/daily-studies/entities/daily-study.entity';
import { HomeworkStatusEntity } from '../../settings/homework-statuses/entities/homework-status.entity';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import { GroupEntity } from '../groups/entities/group.entity';
import type {
  CreateGroupSessionDto,
  UpdateDailyFollowUpDto,
  UpdateGroupSessionDto,
  UpdateStudentAttendanceDto,
} from './dto/group-session.dto';
import { DailyFollowUpEntity } from './entities/daily-follow-up.entity';
import { GroupSessionEntity } from './entities/group-session.entity';
import { StudentAttendanceEntity } from './entities/student-attendance.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';
import { loadLocaleNames, loadTeacherNames } from '../../common/enrichment/locale-name-lookup';

/** Laravel create hardcodes default daily-follow-up FK ids to 1. */
const DEFAULT_HOMEWORK_STATUS_ID = '1';
const DEFAULT_STUDENT_BEHAVIOR_ID = '1';
const DEFAULT_DAILY_STUDY_ID = '1';
const DEFAULT_LOCALE = 'ar';
const positiveIntString = /^[1-9][0-9]*$/;

@Injectable()
export class GroupSessionsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(GroupSessionEntity) private readonly sessions: Repository<GroupSessionEntity>,
    @InjectRepository(StudentAttendanceEntity)
    private readonly attendances: Repository<StudentAttendanceEntity>,
    @InjectRepository(DailyFollowUpEntity)
    private readonly dailyFollowUps: Repository<DailyFollowUpEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(SubjectEntity) private readonly subjects: Repository<SubjectEntity>,
    @InjectRepository(StudentGroupEntity) private readonly studentGroups: Repository<StudentGroupEntity>,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(HomeworkStatusEntity)
    private readonly homeworkStatuses: Repository<HomeworkStatusEntity>,
    @InjectRepository(BehaviorEntity) private readonly behaviors: Repository<BehaviorEntity>,
    @InjectRepository(DailyStudyEntity) private readonly dailyStudies: Repository<DailyStudyEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      // Mirror Laravel getAll: sessions whose group academic year matches session year.
      const rows = await this.sessions.createQueryBuilder('session')
        .innerJoin(
          GroupEntity,
          'grp',
          'grp.id = session.group_id AND grp.deleted_at IS NULL AND grp.academic_year_id = session.academic_year_id',
        )
        .orderBy('session.session_date', 'DESC')
        .addOrderBy('session.id', 'DESC')
        // Use offset/limit (not skip/take) — take+join triggers a broken DISTINCT subquery on MySQL.
        .offset(page.skip)
        .limit(page.take)
        .getMany();
      const attendanceBySession = await this.loadAttendances(rows.map((row) => String(row.id)));
      const names = await this.loadDisplayNames(rows);
      return rows.map((row) => this.map(row, attendanceBySession.get(String(row.id)) ?? [], names));
    } catch {
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  async show(id: string) {
    try {
      const session = await this.findScopedSession(id);
      if (!session) throw new NotFoundException('Not found.');
      const attendance = await this.loadAttendances([id]);
      const names = await this.loadDisplayNames([session]);
      return this.map(session, attendance.get(id) ?? [], names);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  async create(body: CreateGroupSessionDto) {
    try {
      const group = await this.groups.findOne({ where: { id: body.group_id } });
      if (!group) throw new BadRequestException('group_id is invalid.');
      if (!(await this.subjects.findOne({ where: { id: body.subject_id } }))) {
        throw new BadRequestException('subject_id is invalid.');
      }

      const academicYearId = group.academicYearId == null ? null : String(group.academicYearId);
      if (!academicYearId) throw new BadRequestException('group_id is missing academic year.');

      const teacherId = await this.resolveTeacherId(body.group_id, body.subject_id);
      if (!teacherId) {
        throw new BadRequestException('No teacher is assigned for this group and subject in the current academic year.');
      }

      const sessionDate = this.composeSessionDate(body.start_date, body.start_time, new Date());
      const studentIds = await this.loadEnrolledStudentIds(body.group_id, academicYearId);

      return await this.source.transaction(async (manager) => {
        const now = new Date();
        const session = await manager.save(GroupSessionEntity, {
          groupId: body.group_id,
          teacherId,
          subjectId: body.subject_id,
          academicYearId,
          sessionDate,
          createdAt: now,
          updatedAt: now,
        });
        const sessionId = String(session.id);

        for (const studentId of studentIds) {
          await manager.save(StudentAttendanceEntity, {
            groupSessionId: sessionId,
            studentId,
            active: true,
            createdAt: now,
            updatedAt: now,
          });
          await manager.save(DailyFollowUpEntity, {
            groupSessionId: sessionId,
            studentId,
            homeworkStatusId: DEFAULT_HOMEWORK_STATUS_ID,
            studentBehaviorId: DEFAULT_STUDENT_BEHAVIOR_ID,
            dailyStudyId: DEFAULT_DAILY_STUDY_ID,
            academicYearId,
            note: null,
            createdAt: now,
            updatedAt: now,
          });
        }

        const loaded = await manager.findOne(GroupSessionEntity, { where: { id: sessionId } });
        if (!loaded) throw new ServiceUnavailableException('Group sessions service unavailable.');
        const attendance = await this.loadAttendances([sessionId], manager);
        const names = await this.loadDisplayNames([loaded]);
        return this.map(loaded, attendance.get(sessionId) ?? [], names);
      });
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  async update(id: string, body: UpdateGroupSessionDto) {
    try {
      const session = await this.findScopedSession(id);
      if (!session) throw new NotFoundException('Not found.');
      // Mirror Laravel update: group_id is validated but only session_date is persisted.
      if (!(await this.groups.findOne({ where: { id: body.group_id } }))) {
        throw new BadRequestException('group_id is invalid.');
      }

      session.sessionDate = this.composeSessionDate(body.start_date, body.start_time, new Date());
      session.updatedAt = new Date();
      await this.sessions.save(session);

      const attendance = await this.loadAttendances([id]);
      const names = await this.loadDisplayNames([session]);
      return this.map(session, attendance.get(id) ?? [], names);
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const session = await this.findScopedSession(id);
      if (!session) throw new NotFoundException('Not found.');
      // Hard delete — group_sessions has no SoftDeletes (cascades student_attendances).
      await this.sessions.delete(id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  async updateAttendance(id: string, body: UpdateStudentAttendanceDto) {
    try {
      const session = await this.findScopedSession(id);
      if (!session) throw new NotFoundException('Not found.');

      // Mirror Laravel: mutate only when student_id is set; empty whereIn/whereNotIn are no-ops.
      if (body.student_id !== undefined) {
        const uniqueIds = [...new Set(body.student_id.map(String))];
        if (uniqueIds.length > 0) {
          const found = await this.students.createQueryBuilder('student')
            .where('student.id IN (:...ids)', { ids: uniqueIds })
            .getMany();
          if (found.length !== uniqueIds.length) {
            throw new BadRequestException('student_id contains an invalid student.');
          }
          await this.attendances.createQueryBuilder()
            .update(StudentAttendanceEntity)
            .set({ active: true, updatedAt: new Date() })
            .where('group_session_id = :id', { id })
            .andWhere('student_id IN (:...ids)', { ids: uniqueIds })
            .execute();
          await this.attendances.createQueryBuilder()
            .update(StudentAttendanceEntity)
            .set({ active: false, updatedAt: new Date() })
            .where('group_session_id = :id', { id })
            .andWhere('student_id NOT IN (:...ids)', { ids: uniqueIds })
            .execute();
        }
      }

      const attendance = await this.loadAttendances([id]);
      const names = await this.loadDisplayNames([session]);
      return this.map(session, attendance.get(id) ?? [], names);
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  /** Mirror Laravel dailyFollowUp page: session students + follow-ups + active lookups. */
  async getDailyFollowUp(id: string) {
    try {
      const session = await this.findScopedSession(id);
      if (!session) throw new NotFoundException('Not found.');
      return await this.buildDailyFollowUpResponse(session);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  /** Mirror Laravel updateDailyFollowUp / DBGroupSessionRepository::updateDailyFollowUp. */
  async updateDailyFollowUp(id: string, body: UpdateDailyFollowUpDto) {
    try {
      const session = await this.findScopedSession(id);
      if (!session) throw new NotFoundException('Not found.');

      const studentIds = [...new Set(body.student_ids.map(String))];
      if (studentIds.length > 0) {
        const found = await this.students.createQueryBuilder('student')
          .where('student.id IN (:...ids)', { ids: studentIds })
          .getMany();
        if (found.length !== studentIds.length) {
          throw new BadRequestException('student_ids contains an invalid student.');
        }
      }

      const homeworkMap = this.normalizeIdMap('homework_status_ids', body.homework_status_ids);
      const behaviorMap = this.normalizeIdMap('student_behavior_ids', body.student_behavior_ids);
      const studyMap = this.normalizeIdMap('daily_study_ids', body.daily_study_ids);
      const notesMap = this.normalizeNotesMap(body.notes);

      await this.assertIdsExist('homework_statuses', Object.values(homeworkMap));
      await this.assertIdsExist('student_behaviors', Object.values(behaviorMap));
      await this.assertIdsExist('daily_studys', Object.values(studyMap));

      const academicYearId = session.academicYearId == null ? null : String(session.academicYearId);
      const now = new Date();

      await this.source.transaction(async (manager) => {
        const repo = manager.getRepository(DailyFollowUpEntity);
        for (const studentId of studentIds) {
          const existing = await repo.findOne({
            where: { groupSessionId: id, studentId },
          });
          const payload = {
            homeworkStatusId: homeworkMap[studentId] ?? null,
            studentBehaviorId: behaviorMap[studentId] ?? null,
            dailyStudyId: studyMap[studentId] ?? null,
            academicYearId,
            note: notesMap[studentId] ?? null,
            updatedAt: now,
          };
          if (existing) {
            Object.assign(existing, payload);
            await repo.save(existing);
          } else {
            await repo.save({
              groupSessionId: id,
              studentId,
              ...payload,
              createdAt: now,
            });
          }
        }
      });

      return await this.buildDailyFollowUpResponse(session);
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  /**
   * Mirror Laravel create/update date assembly:
   * start_date ?? today, start_time ? `${time}:00` : now time.
   * Returns a MySQL DATETIME string to avoid Node timezone shifts.
   */
  composeSessionDate(startDate: string | undefined, startTime: string | undefined, now: Date): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const date = startDate && startDate.length > 0 ? startDate : `${y}-${m}-${d}`;
    const time = startTime && startTime.length > 0 ? `${startTime}:00` : `${hh}:${mm}:${ss}`;
    return `${date} ${time}`;
  }

  /** Normalize keyed id maps; expose for unit coverage of Laravel request shape. */
  normalizeIdMap(label: string, map: Record<string, string>): Record<string, string> {
    if (map == null || typeof map !== 'object' || Array.isArray(map)) {
      throw new BadRequestException(`${label} must be an object.`);
    }
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(map)) {
      if (value == null || value === '') continue;
      const str = String(value);
      if (!positiveIntString.test(str)) {
        throw new BadRequestException(`${label} contains an invalid id.`);
      }
      out[String(key)] = str;
    }
    return out;
  }

  normalizeNotesMap(notes: Record<string, string | null> | undefined): Record<string, string | null> {
    if (notes == null) return {};
    if (typeof notes !== 'object' || Array.isArray(notes)) {
      throw new BadRequestException('notes must be an object.');
    }
    const out: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(notes)) {
      if (value == null) {
        out[String(key)] = null;
        continue;
      }
      if (typeof value !== 'string') {
        throw new BadRequestException('notes contains an invalid value.');
      }
      out[String(key)] = value;
    }
    return out;
  }

  private async buildDailyFollowUpResponse(session: GroupSessionEntity) {
    const sessionId = String(session.id);
    const attendance = await this.loadAttendances([sessionId]);
    const studentIds = (attendance.get(sessionId) ?? [])
      .map((row) => (row.studentId == null ? null : String(row.studentId)))
      .filter((id): id is string => id != null && id !== '');

    const students = studentIds.length === 0
      ? []
      : await this.students.find({
        where: { id: In(studentIds) },
        order: { name: 'ASC', id: 'ASC' },
      });

    const followUps = await this.dailyFollowUps.find({
      where: { groupSessionId: sessionId },
      order: { id: 'ASC' },
    });
    const followUpByStudent = new Map(
      followUps
        .filter((row) => row.studentId != null)
        .map((row) => [String(row.studentId), row]),
    );

    const [homeworkStatuses, studentBehaviors, dailyStudies] = await Promise.all([
      this.loadActiveHomeworkStatuses(),
      this.loadActiveBehaviors(),
      this.loadActiveDailyStudies(),
    ]);

    return {
      id: sessionId,
      group_id: String(session.groupId),
      teacher_id: String(session.teacherId),
      subject_id: String(session.subjectId),
      academic_year_id: session.academicYearId == null ? null : String(session.academicYearId),
      session_date: this.formatSessionDate(session.sessionDate),
      students: students.map((student) => {
        const followUp = followUpByStudent.get(String(student.id));
        return {
          id: String(student.id),
          name: student.name,
          daily_follow_up: followUp
            ? {
              id: String(followUp.id),
              homework_status_id: followUp.homeworkStatusId == null ? null : String(followUp.homeworkStatusId),
              student_behavior_id: followUp.studentBehaviorId == null ? null : String(followUp.studentBehaviorId),
              daily_study_id: followUp.dailyStudyId == null ? null : String(followUp.dailyStudyId),
              note: followUp.note,
            }
            : null,
        };
      }),
      homework_statuses: homeworkStatuses,
      student_behaviors: studentBehaviors,
      daily_studies: dailyStudies,
    };
  }

  private async assertIdsExist(table: 'homework_statuses' | 'student_behaviors' | 'daily_studys', ids: string[]) {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return;
    // Mirror Laravel exists:* (no soft-delete filter on the rule).
    const rows = await this.source.query(
      `SELECT id FROM ${table} WHERE id IN (${unique.map(() => '?').join(',')})`,
      unique,
    ) as Array<{ id: string | number }>;
    if (rows.length !== unique.length) {
      throw new BadRequestException(`${table} contains an invalid id.`);
    }
  }

  private async loadActiveHomeworkStatuses() {
    const rows = await this.homeworkStatuses.createQueryBuilder('status')
      .leftJoinAndSelect('status.translations', 'translation')
      .where('status.active = :active', { active: true })
      .orderBy('status.id', 'ASC')
      .getMany();
    return rows.map((row) => this.mapLookup(row.id, row.color, row.active, row.translations));
  }

  private async loadActiveBehaviors() {
    const rows = await this.behaviors.createQueryBuilder('behavior')
      .leftJoinAndSelect('behavior.translations', 'translation')
      .where('behavior.active = :active', { active: true })
      .orderBy('behavior.id', 'ASC')
      .getMany();
    return rows.map((row) => this.mapLookup(row.id, row.color, row.active, row.translations));
  }

  private async loadActiveDailyStudies() {
    const rows = await this.dailyStudies.createQueryBuilder('study')
      .leftJoinAndSelect('study.translations', 'translation')
      .where('study.active = :active', { active: true })
      .orderBy('study.id', 'ASC')
      .getMany();
    return rows.map((row) => this.mapLookup(row.id, row.color, row.active, row.translations));
  }

  private mapLookup(
    id: string,
    color: string,
    active: boolean,
    translations: Array<{ locale: string; name: string }>,
  ) {
    const translation = translations.find((item) => item.locale === DEFAULT_LOCALE) ?? translations[0];
    return {
      id: String(id),
      name: translation?.name ?? '',
      color,
      active: Boolean(active),
      locale: translation?.locale ?? DEFAULT_LOCALE,
    };
  }

  private async findScopedSession(id: string): Promise<GroupSessionEntity | null> {
    return this.sessions.createQueryBuilder('session')
      .innerJoin(
        GroupEntity,
        'grp',
        'grp.id = session.group_id AND grp.deleted_at IS NULL AND grp.academic_year_id = session.academic_year_id',
      )
      .where('session.id = :id', { id })
      .getOne();
  }

  private async resolveTeacherId(groupId: string, subjectId: string): Promise<string | null> {
    // Mirror Laravel: lookup uses getCurrentAcademicYear(), not the group's year field.
    const yearRows = await this.source.query(
      `SELECT id FROM academic_years
       WHERE deleted_at IS NULL
         AND start_date <= CURDATE()
         AND end_date >= CURDATE()
       ORDER BY id ASC
       LIMIT 1`,
    ) as Array<{ id: string | number }>;
    if (!Array.isArray(yearRows) || yearRows.length === 0) return null;
    const currentYearId = String(yearRows[0].id);

    const rows = await this.source.query(
      `SELECT teacher_id AS teacherId
       FROM group_teacher_subjects
       WHERE group_id = ?
         AND subject_id = ?
         AND academic_year_id = ?
       LIMIT 1`,
      [groupId, subjectId, currentYearId],
    ) as Array<{ teacherId: string | number | null }>;
    if (!rows[0]?.teacherId) return null;
    return String(rows[0].teacherId);
  }

  private async loadEnrolledStudentIds(groupId: string, academicYearId: string): Promise<string[]> {
    const links = await this.studentGroups.find({
      where: { groupId, academicYearId },
    });
    return links
      .map((link) => (link.studentId == null ? null : String(link.studentId)))
      .filter((id): id is string => id != null && id !== '');
  }

  private async loadAttendances(
    sessionIds: string[],
    manager?: EntityManager,
  ): Promise<Map<string, StudentAttendanceEntity[]>> {
    const map = new Map<string, StudentAttendanceEntity[]>();
    if (sessionIds.length === 0) return map;
    const repo = manager ? manager.getRepository(StudentAttendanceEntity) : this.attendances;
    const rows = await repo.find({
      where: { groupSessionId: In(sessionIds) },
      order: { id: 'ASC' },
    });
    for (const row of rows) {
      const key = String(row.groupSessionId);
      const bucket = map.get(key) ?? [];
      bucket.push(row);
      map.set(key, bucket);
    }
    return map;
  }

  private formatSessionDate(value: Date | string): string {
    if (typeof value === 'string') {
      const match = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/);
      if (match) return `${match[1]} ${match[2]}:${match[3]}`;
    }
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}`;
  }

  private async loadDisplayNames(sessions: GroupSessionEntity[]) {
    const [groupNames, subjectNames, teacherNames] = await Promise.all([
      loadLocaleNames(this.source, 'group', sessions.map((s) => s.groupId), DEFAULT_LOCALE),
      loadLocaleNames(this.source, 'subject', sessions.map((s) => s.subjectId), DEFAULT_LOCALE),
      loadTeacherNames(this.source, sessions.map((s) => s.teacherId)),
    ]);
    return { groupNames, subjectNames, teacherNames };
  }

  private map(
    session: GroupSessionEntity,
    attendance: StudentAttendanceEntity[],
    names: {
      groupNames: Map<string, string>;
      subjectNames: Map<string, string>;
      teacherNames: Map<string, string>;
    } = { groupNames: new Map(), subjectNames: new Map(), teacherNames: new Map() },
  ) {
    const countActive = attendance.filter((row) => Boolean(row.active)).length;
    const groupId = String(session.groupId);
    const teacherId = String(session.teacherId);
    const subjectId = String(session.subjectId);
    return {
      id: String(session.id),
      group_id: groupId,
      teacher_id: teacherId,
      subject_id: subjectId,
      group_name: names.groupNames.get(groupId) ?? null,
      teacher_name: names.teacherNames.get(teacherId) ?? null,
      subject_name: names.subjectNames.get(subjectId) ?? null,
      academic_year_id: session.academicYearId == null ? null : String(session.academicYearId),
      session_date: this.formatSessionDate(session.sessionDate),
      count_active: countActive,
      student_attendance: attendance.map((row) => ({
        id: String(row.id),
        student_id: String(row.studentId),
        active: Boolean(row.active),
      })),
    };
  }
}
