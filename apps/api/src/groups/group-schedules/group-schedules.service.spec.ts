import { GroupSchedulesService } from './group-schedules.service';

describe('GroupSchedulesService helpers', () => {
  it('detects overlapping time slots on the same day', () => {
    const service = Object.create(GroupSchedulesService.prototype) as GroupSchedulesService;
    expect(service.timeSlotsOverlap([
      { day_of_week: 1, start_time: '10:00', end_time: '12:00' },
      { day_of_week: 1, start_time: '11:00', end_time: '13:00' },
    ])).toBe(true);
  });

  it('allows non-overlapping slots on the same day', () => {
    const service = Object.create(GroupSchedulesService.prototype) as GroupSchedulesService;
    expect(service.timeSlotsOverlap([
      { day_of_week: 1, start_time: '10:00', end_time: '12:00' },
      { day_of_week: 1, start_time: '12:00', end_time: '14:00' },
    ])).toBe(false);
  });

  it('allows overlapping clock times on different days', () => {
    const service = Object.create(GroupSchedulesService.prototype) as GroupSchedulesService;
    expect(service.timeSlotsOverlap([
      { day_of_week: 1, start_time: '10:00', end_time: '12:00' },
      { day_of_week: 2, start_time: '10:00', end_time: '12:00' },
    ])).toBe(false);
  });
});
