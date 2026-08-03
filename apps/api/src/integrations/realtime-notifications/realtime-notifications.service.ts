import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'crypto';
import type { EntityManager } from 'typeorm';
import { NotificationEntity } from '../notifications/entities/notification.entity';

export interface PendingStudentNotification {
  studentId: string;
  message: string;
}

export interface PersistedStudentNotification extends PendingStudentNotification {
  notificationId: string;
}

type BroadcastDriver = 'disabled' | 'log' | 'pusher';

@Injectable()
export class RealtimeNotificationsService {
  private readonly logger = new Logger(RealtimeNotificationsService.name);
  private readonly enabled: boolean;
  private readonly driver: BroadcastDriver;

  constructor(private readonly config: ConfigService) {
    this.enabled = config.get<boolean>('NEST_REALTIME_NOTIFICATIONS_ENABLED') === true;
    this.driver = config.get<BroadcastDriver>('NEST_REALTIME_BROADCAST_DRIVER') ?? 'disabled';
  }

  async append(
    manager: EntityManager,
    notifications: readonly PendingStudentNotification[],
  ): Promise<PersistedStudentNotification[]> {
    if (!this.enabled || notifications.length === 0) return [];
    const persisted: PersistedStudentNotification[] = [];
    for (const notification of notifications) {
      if (!/^[1-9][0-9]*$/.test(notification.studentId)) continue;
      const message = notification.message.trim().slice(0, 255);
      if (!message) continue;
      const row = await manager.save(NotificationEntity, {
        studentId: notification.studentId,
        message,
        seen: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      persisted.push({
        notificationId: String(row.id),
        studentId: notification.studentId,
        message,
      });
    }
    return persisted;
  }

  /** Broadcast only after the caller's database transaction commits. Inbox rows remain authoritative. */
  async broadcast(notifications: readonly PersistedStudentNotification[]): Promise<void> {
    if (!this.enabled || notifications.length === 0 || this.driver === 'disabled') return;
    if (this.driver === 'log') {
      this.logger.log(`Realtime notification events ready: ${notifications.length}`);
      return;
    }
    const results = await Promise.allSettled(notifications.map((notification) => this.sendPusher(notification)));
    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed > 0) {
      this.logger.warn(`Realtime broadcast failed for ${failed}/${results.length} persisted notifications.`);
    }
  }

  private async sendPusher(notification: PersistedStudentNotification): Promise<void> {
    const appId = this.config.getOrThrow<string>('PUSHER_APP_ID');
    const key = this.config.getOrThrow<string>('PUSHER_APP_KEY');
    const secret = this.config.getOrThrow<string>('PUSHER_APP_SECRET');
    const cluster = this.config.get<string>('PUSHER_APP_CLUSTER') || 'mt1';
    const host = this.config.get<string>('PUSHER_HOST') || `api-${cluster}.pusher.com`;
    const scheme = this.config.get<'http' | 'https'>('PUSHER_SCHEME') || 'https';
    const port = this.config.get<number>('PUSHER_PORT') ?? (scheme === 'https' ? 443 : 80);
    const timeoutMs = this.config.get<number>('NEST_REALTIME_BROADCAST_TIMEOUT_MS') ?? 2000;
    const path = `/apps/${encodeURIComponent(appId)}/events`;
    const body = JSON.stringify({
      name: 'new.message',
      channels: [`private-student.${notification.studentId}`],
      data: JSON.stringify({
        message: notification.message,
        studentId: notification.studentId,
        notification_id: notification.notificationId,
      }),
    });
    const timestamp = Math.floor(Date.now() / 1000);
    const params = new URLSearchParams({
      auth_key: key,
      auth_timestamp: String(timestamp),
      auth_version: '1.0',
      body_md5: createHash('md5').update(body).digest('hex'),
    });
    params.sort();
    const signature = createHmac('sha256', secret)
      .update(`POST\n${path}\n${params.toString()}`)
      .digest('hex');
    params.set('auth_signature', signature);
    const defaultPort = (scheme === 'https' && port === 443) || (scheme === 'http' && port === 80);
    const url = `${scheme}://${host}${defaultPort ? '' : `:${port}`}${path}?${params.toString()}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Pusher HTTP ${response.status}`);
  }
}
