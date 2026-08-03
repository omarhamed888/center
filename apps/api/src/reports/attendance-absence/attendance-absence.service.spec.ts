import { AttendanceAbsenceService } from './attendance-absence.service';

describe('AttendanceAbsenceService helpers', () => {
  const service = Object.create(AttendanceAbsenceService.prototype) as AttendanceAbsenceService;

  it('normalizes report filters with Livewire defaults', () => {
    expect(service.normalizeFilters({})).toEqual({
      academic_year_id: null,
      group_id: null,
      session_id: null,
      month: null,
      student_ids: null,
      attendance_status: 'all',
      page: 1,
      per_page: 10,
    });
    expect(service.normalizeFilters({
      academic_year_id: '12',
      group_id: '34',
      session_id: '56',
      month: '2096-08',
      student_ids: '7,8',
      attendance_status: 'present',
      page: 2,
      per_page: 25,
    })).toEqual({
      academic_year_id: '12',
      group_id: '34',
      session_id: '56',
      month: '2096-08',
      student_ids: ['7', '8'],
      attendance_status: 'present',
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
