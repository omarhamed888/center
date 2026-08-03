import { SchedulesReportService } from './schedules.service';

describe('SchedulesReportService helpers', () => {
  const service = Object.create(SchedulesReportService.prototype) as SchedulesReportService;

  it('normalizes report filters with Livewire defaults', () => {
    expect(service.normalizeFilters({})).toEqual({
      academic_year_id: null,
      group_id: null,
      page: 1,
      per_page: 10,
    });
    expect(service.normalizeFilters({
      academic_year_id: '12',
      group_id: '34',
      page: 2,
      per_page: 25,
    })).toEqual({
      academic_year_id: '12',
      group_id: '34',
      page: 2,
      per_page: 25,
    });
  });
});
