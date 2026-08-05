import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { AuthenticatedSession } from '../auth/auth.service';
import { StudentEntity } from '../identity/entities/student.entity';
import { TeacherEntity } from '../identity/entities/teacher.entity';
import { NotificationEntity } from '../integrations/notifications/entities/notification.entity';

export type PortalMeResponse = {
  principal: { type: 'admin' | 'teacher' | 'student'; id: string };
  profile: {
    id: string;
    name: string;
    code: string;
    user_name: string | null;
    phone: string | null;
    email: string | null;
    active: boolean;
  } | null;
};

/**
 * Session-scoped portal summaries (no new AuthorizationCells).
 * Ownership is enforced by principalType + principalId only.
 */
@Injectable()
export class PortalService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(TeacherEntity) private readonly teachers: Repository<TeacherEntity>,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(NotificationEntity)
    private readonly notifications: Repository<NotificationEntity>,
  ) {}

  async me(session: AuthenticatedSession): Promise<PortalMeResponse> {
    const principal = {
      type: session.principalType,
      id: session.principalId,
    };
    try {
      if (session.principalType === 'teacher') {
        const teacher = await this.teachers.findOne({ where: { id: session.principalId } });
        if (!teacher) throw new NotFoundException('Not found.');
        return {
          principal,
          profile: {
            id: String(teacher.id),
            name: teacher.name,
            code: teacher.code,
            user_name: teacher.userName,
            phone: teacher.phone,
            email: teacher.email,
            active: Boolean(teacher.active),
          },
        };
      }
      if (session.principalType === 'student') {
        const student = await this.students.findOne({ where: { id: session.principalId } });
        if (!student) throw new NotFoundException('Not found.');
        return {
          principal,
          profile: {
            id: String(student.id),
            name: student.name,
            code: student.code,
            user_name: student.userName,
            phone: student.phone,
            email: student.email,
            active: Boolean(student.active),
          },
        };
      }
      return { principal, profile: null };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Portal unavailable.');
    }
  }

  async teacherSummary(session: AuthenticatedSession) {
    this.assertPrincipal(session, 'teacher');
    try {
      const me = await this.me(session);
      const rows = await this.source.query(
        `SELECT
           gts.group_id AS groupId,
           gts.subject_id AS subjectId,
           gts.academic_year_id AS academicYearId,
           COALESCE(gt_ar.name, gt_any.name) AS groupName,
           COALESCE(st_ar.name, st_any.name) AS subjectName
         FROM group_teacher_subjects gts
         LEFT JOIN group_translations gt_ar
           ON gt_ar.group_id = gts.group_id AND gt_ar.locale = 'ar'
         LEFT JOIN group_translations gt_any
           ON gt_any.group_id = gts.group_id
         LEFT JOIN subject_translations st_ar
           ON st_ar.subject_id = gts.subject_id AND st_ar.locale = 'ar'
         LEFT JOIN subject_translations st_any
           ON st_any.subject_id = gts.subject_id
         WHERE gts.teacher_id = ?
         ORDER BY gts.id DESC
         LIMIT 50`,
        [session.principalId],
      ) as Array<{
        groupId: string | number | null;
        subjectId: string | number | null;
        academicYearId: string | number | null;
        groupName: string | null;
        subjectName: string | null;
      }>;

      return {
        profile: me.profile,
        groups: rows
          .filter((row) => row.groupId != null)
          .map((row) => ({
            group_id: String(row.groupId),
            group_name: row.groupName ?? `مجموعة #${row.groupId}`,
            subject_id: row.subjectId == null ? null : String(row.subjectId),
            subject_name: row.subjectName,
            academic_year_id: row.academicYearId == null ? null : String(row.academicYearId),
          })),
      };
    } catch (error) {
      if (error instanceof ForbiddenException || error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Portal unavailable.');
    }
  }

  async studentSummary(session: AuthenticatedSession) {
    this.assertPrincipal(session, 'student');
    try {
      const me = await this.me(session);
      const groups = await this.source.query(
        `SELECT
           sg.group_id AS groupId,
           sg.academic_year_id AS academicYearId,
           COALESCE(gt_ar.name, gt_any.name) AS groupName
         FROM student_groups sg
         LEFT JOIN group_translations gt_ar
           ON gt_ar.group_id = sg.group_id AND gt_ar.locale = 'ar'
         LEFT JOIN group_translations gt_any
           ON gt_any.group_id = sg.group_id
         WHERE sg.student_id = ?
         ORDER BY sg.id DESC
         LIMIT 50`,
        [session.principalId],
      ) as Array<{
        groupId: string | number | null;
        academicYearId: string | number | null;
        groupName: string | null;
      }>;

      const unreadRaw = (await this.notifications
        .createQueryBuilder('notification')
        .where('notification.student_id = :studentId', { studentId: session.principalId })
        .andWhere('notification.seen = 0')
        .select('COUNT(notification.id)', 'count')
        .getRawOne()) as { count: string | number } | undefined;

      const recent = await this.notifications
        .createQueryBuilder('notification')
        .where('notification.student_id = :studentId', { studentId: session.principalId })
        .orderBy('notification.created_at', 'DESC')
        .addOrderBy('notification.id', 'DESC')
        .take(10)
        .getMany();

      return {
        profile: me.profile,
        groups: groups
          .filter((row) => row.groupId != null)
          .map((row) => ({
            group_id: String(row.groupId),
            group_name: row.groupName ?? `مجموعة #${row.groupId}`,
            academic_year_id: row.academicYearId == null ? null : String(row.academicYearId),
          })),
        notifications: {
          unread_count: Number(unreadRaw?.count ?? 0),
          recent: recent.map((row) => ({
            id: String(row.id),
            message: row.message,
            seen: row.seen === true || (row.seen as unknown) === 1,
            created_at: row.createdAt ? row.createdAt.toISOString().replace(/\.\d{3}Z$/, 'Z') : null,
          })),
        },
      };
    } catch (error) {
      if (error instanceof ForbiddenException || error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Portal unavailable.');
    }
  }

  private assertPrincipal(session: AuthenticatedSession, type: 'teacher' | 'student') {
    if (session.principalType !== type) {
      throw new ForbiddenException('Forbidden.');
    }
  }
}
