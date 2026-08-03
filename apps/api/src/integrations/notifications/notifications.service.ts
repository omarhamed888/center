import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthenticatedSession } from '../../auth/auth.service';
import type { NotificationsQueryDto } from './dto/notification.dto';
import { NotificationEntity } from './entities/notification.entity';

export type NotificationRow = {
  id: string;
  student_id: string | null;
  message: string;
  seen: boolean;
  created_at: string | null;
};

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notifications: Repository<NotificationEntity>,
  ) {}

  /**
   * Blade header lists `auth()->user()->unseenNotifications` for the student guard.
   * Nest exposes that dataset over HTTP for Phase 8 frontend switch.
   */
  async list(session: AuthenticatedSession, query: NotificationsQueryDto = {}) {
    this.assertStudent(session);
    try {
      const filter = query.filter ?? 'unseen';
      const qb = this.notifications
        .createQueryBuilder('notification')
        .where('notification.student_id = :studentId', { studentId: session.principalId })
        .orderBy('notification.created_at', 'DESC')
        .addOrderBy('notification.id', 'DESC');

      if (filter === 'unseen') {
        qb.andWhere('notification.seen = 0');
      }

      const rows = await qb.getMany();
      const unreadQb = this.notifications
        .createQueryBuilder('notification')
        .where('notification.student_id = :studentId', { studentId: session.principalId })
        .andWhere('notification.seen = 0')
        .select('COUNT(notification.id)', 'count');
      const unreadRaw = (await unreadQb.getRawOne()) as { count: string | number } | undefined;

      return {
        data: rows.map((row) => this.mapRow(row)),
        totals: { unread_count: Number(unreadRaw?.count ?? 0) },
      };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new ServiceUnavailableException('Notifications unavailable.');
    }
  }

  /** Laravel `NotificationController::markAsSeen` — scoped to the authenticated student. */
  async markAsSeen(id: string, session: AuthenticatedSession) {
    this.assertStudent(session);
    try {
      const notification = await this.notifications.findOne({ where: { id } });
      if (!notification || notification.studentId !== session.principalId) {
        throw new NotFoundException('Notification not found.');
      }
      notification.seen = true;
      notification.updatedAt = new Date();
      await this.notifications.save(notification);
      return { success: true };
    } catch (error) {
      if (
        error instanceof ForbiddenException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Notifications unavailable.');
    }
  }

  private assertStudent(session: AuthenticatedSession) {
    if (session.principalType !== 'student') {
      throw new ForbiddenException('Forbidden.');
    }
  }

  private mapRow(row: NotificationEntity): NotificationRow {
    return {
      id: String(row.id),
      student_id: row.studentId == null ? null : String(row.studentId),
      message: row.message,
      seen: row.seen === true || (row.seen as unknown) === 1,
      created_at: this.formatTimestamp(row.createdAt),
    };
  }

  private formatTimestamp(value: Date | null): string | null {
    if (value == null) return null;
    return value.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }
}
