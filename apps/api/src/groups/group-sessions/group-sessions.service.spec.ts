import { BadRequestException } from '@nestjs/common';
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

  it('normalizes keyed daily-follow-up id maps', () => {
    const service = Object.create(GroupSessionsService.prototype) as GroupSessionsService;
    expect(service.normalizeIdMap('homework_status_ids', { '12': '3', '15': '1' })).toEqual({
      '12': '3',
      '15': '1',
    });
    expect(service.normalizeIdMap('homework_status_ids', { '12': '' })).toEqual({});
    expect(() => service.normalizeIdMap('homework_status_ids', { '12': '0' })).toThrow(BadRequestException);
    expect(() => service.normalizeIdMap('homework_status_ids', [] as unknown as Record<string, string>))
      .toThrow(BadRequestException);
  });

  it('normalizes notes map and rejects non-strings', () => {
    const service = Object.create(GroupSessionsService.prototype) as GroupSessionsService;
    expect(service.normalizeNotesMap({ '1': 'ok', '2': null })).toEqual({ '1': 'ok', '2': null });
    expect(service.normalizeNotesMap(undefined)).toEqual({});
    expect(() => service.normalizeNotesMap({ '1': 5 as unknown as string })).toThrow(BadRequestException);
  });
});
