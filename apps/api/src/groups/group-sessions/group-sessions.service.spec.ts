import { GroupSessionsService } from './group-sessions.service';

describe('GroupSessionsService helpers', () => {
  it('uses provided start_date and start_time', () => {
    const service = Object.create(GroupSessionsService.prototype) as GroupSessionsService;
    const now = new Date('2026-08-03T15:30:45');
    expect(service.composeSessionDate('2026-09-01', '10:15', now)).toBe('2026-09-01 10:15:00');
  });

  it('falls back to now when start_date and start_time are omitted', () => {
    const service = Object.create(GroupSessionsService.prototype) as GroupSessionsService;
    const now = new Date('2026-08-03T15:30:45');
    expect(service.composeSessionDate(undefined, undefined, now)).toBe('2026-08-03 15:30:45');
  });

  it('uses today with provided start_time only', () => {
    const service = Object.create(GroupSessionsService.prototype) as GroupSessionsService;
    const now = new Date('2026-08-03T15:30:45');
    expect(service.composeSessionDate(undefined, '08:00', now)).toBe('2026-08-03 08:00:00');
  });
});
