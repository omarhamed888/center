import { ConfigService } from '@nestjs/config';
import { RealtimeNotificationsService } from './realtime-notifications.service';

describe('RealtimeNotificationsService', () => {
  it('persists bounded student inbox rows through the caller transaction', async () => {
    const config = { get: jest.fn((key: string) => ({
      NEST_REALTIME_NOTIFICATIONS_ENABLED: true,
      NEST_REALTIME_BROADCAST_DRIVER: 'log',
    })[key]) } as unknown as ConfigService;
    const manager = {
      save: jest.fn().mockResolvedValue({ id: '8' }),
    } as any;
    const service = new RealtimeNotificationsService(config);
    await expect(service.append(manager, [
      { studentId: '7', message: ' Exam updated ' },
      { studentId: '../8', message: 'invalid actor' },
    ])).resolves.toEqual([
      { notificationId: '8', studentId: '7', message: 'Exam updated' },
    ]);
    expect(manager.save).toHaveBeenCalledTimes(1);
  });

  it('signs and publishes the Echo-compatible private student event', async () => {
    const values: Record<string, unknown> = {
      NEST_REALTIME_NOTIFICATIONS_ENABLED: true,
      NEST_REALTIME_BROADCAST_DRIVER: 'pusher',
      PUSHER_APP_ID: 'app-1',
      PUSHER_APP_KEY: 'public-key',
      PUSHER_APP_SECRET: 'private-secret',
      PUSHER_APP_CLUSTER: 'eu',
      PUSHER_HOST: 'pusher.test',
      PUSHER_SCHEME: 'https',
      PUSHER_PORT: 443,
      NEST_REALTIME_BROADCAST_TIMEOUT_MS: 2000,
    };
    const config = {
      get: jest.fn((key: string) => values[key]),
      getOrThrow: jest.fn((key: string) => values[key]),
    } as unknown as ConfigService;
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, status: 200 } as Response);
    try {
      await new RealtimeNotificationsService(config).broadcast([
        { notificationId: '11', studentId: '7', message: 'Grade updated' },
      ]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, options] = fetchMock.mock.calls[0];
      expect(String(url)).toContain('https://pusher.test/apps/app-1/events?');
      expect(String(url)).toContain('auth_signature=');
      expect(String(options?.body)).toContain('private-student.7');
      expect(String(options?.body)).toContain('new.message');
      expect(String(options?.body)).not.toContain('private-secret');
    } finally {
      fetchMock.mockRestore();
    }
  });
});
