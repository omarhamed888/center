import { ForbiddenException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

describe('NotificationsService helpers', () => {
  const service = Object.create(NotificationsService.prototype) as NotificationsService;

  it('rejects non-student principals', () => {
    expect(() =>
      (service as unknown as { assertStudent: (s: { principalType: string }) => void })
        .assertStudent({ principalType: 'admin' }),
    ).toThrow(ForbiddenException);
    expect(() =>
      (service as unknown as { assertStudent: (s: { principalType: string }) => void })
        .assertStudent({ principalType: 'student' }),
    ).not.toThrow();
  });
});
