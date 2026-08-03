import { DailyFollowUpReportService } from './daily-follow-up.service';

describe('DailyFollowUpReportService helpers', () => {
  const service = Object.create(DailyFollowUpReportService.prototype) as DailyFollowUpReportService;

  it('normalizes report filters with Livewire defaults', () => {
    expect(service.normalizeFilters({})).toEqual({
      academic_year_id: null,
      group_id: null,
      month: null,
      student_ids: null,
      page: 1,
      per_page: 10,
    });
    expect(service.normalizeFilters({
      academic_year_id: '12',
      group_id: '34',
      month: '2096-08',
      student_ids: '7,8',
      page: 2,
      per_page: 25,
    })).toEqual({
      academic_year_id: '12',
      group_id: '34',
      month: '2096-08',
      student_ids: ['7', '8'],
      page: 2,
      per_page: 25,
    });
  });

  it('parses student_ids like Livewire/export URL', () => {
    expect(service.parseStudentIds(undefined)).toBeNull();
    expect(service.parseStudentIds('all')).toBeNull();
    expect(service.parseStudentIds('1,2,all')).toEqual(['1', '2']);
    expect(service.parseStudentIds('bad')).toEqual([]);
  });
});
