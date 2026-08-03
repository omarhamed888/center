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
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import { GroupEntity } from '../groups/entities/group.entity';
import type {
  CreateGroupSessionDto,
  UpdateGroupSessionDto,
  UpdateStudentAttendanceDto,
} from './dto/group-session.dto';
import { DailyFollowUpEntity } from './entities/daily-follow-up.entity';
import { GroupSessionEntity } from './entities/group-session.entity';
import { StudentAttendanceEntity } from './entities/student-attendance.entity';

/** Laravel create hardcodes default daily-follow-up FK ids to 1. */
const DEFAULT_HOMEWORK_STATUS_ID = '1';
const DEFAULT_STUDENT_BEHAVIOR_ID = '1';
const DEFAULT_DAILY_STUDY_ID = '1';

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
  ) {}

  async list() {
    try {
      // Mirror Laravel getAll: sessions whose group academic year matches session year.
      const rows = await this.sessions.createQueryBuilder('session')
        .innerJoin(
          GroupEntity,
          'grp',
          'grp.id = session.group_id AND grp.deleted_at IS NULL AND grp.academic_year_id = session.academic_year_id',
        )
        .orderBy('session.session_date', 'DESC')
        .addOrderBy('session.id', 'DESC')
        .getMany();
      const attendanceBySession = await this.loadAttendances(rows.map((row) => String(row.id)));
      return rows.map((row) => this.map(row, attendanceBySession.get(String(row.id)) ?? []));
    } catch {
      throw new ServiceUnavailableException('Group sessions service unavailable.');
    }
  }

  async show(id: string) {
    try {
      const session = await this.findScopedSession(id);
      if (!session) throw new NotFoundException('Not found.');
      const attendance = await this.loadAttendances([id]);
      return this.map(session, attendance.get(id) ?? []);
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
        return this.map(loaded, attendance.get(sessionId) ?? []);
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
      return this.map(session, attendance.get(id) ?? []);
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
      return this.map(session, attendance.get(id) ?? []);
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

  private map(session: GroupSessionEntity, attendance: StudentAttendanceEntity[]) {
    const countActive = attendance.filter((row) => Boolean(row.active)).length;
    return {
      id: String(session.id),
      group_id: String(session.groupId),
      teacher_id: String(session.teacherId),
      subject_id: String(session.subjectId),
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
