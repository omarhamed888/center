import { StudentsGradesService } from './students-grades.service';

describe('StudentsGradesService helpers', () => {
  const service = Object.create(StudentsGradesService.prototype) as StudentsGradesService;

  it('normalizes report filters with Livewire defaults', () => {
    expect(service.normalizeFilters({})).toEqual({
      academic_year_id: null,
      group_id: null,
      exam_id: null,
      month: null,
      student_ids: null,
      min_grade: null,
      max_grade: null,
      page: 1,
      per_page: 10,
    });
  });

  it('resolves enrollment grade bands and absent label', () => {
    expect(service.resolveGradeBand(null, [])).toEqual({
      grade_name: 'the student did not attend the exam',
      grade_color: '#ffffff',
    });
    expect(service.resolveGradeBand(45, [
      { min_value: 0, max_value: 49, grade_name: 'Fail', grade_color: '#f00' },
      { min_value: 50, max_value: 100, grade_name: 'Pass', grade_color: '#0f0' },
    ])).toEqual({ grade_name: 'Fail', grade_color: '#f00' });
    expect(service.resolveGradeBand(80, [
      { min_value: 0, max_value: 49, grade_name: 'Fail', grade_color: '#f00' },
      { min_value: 50, max_value: 100, grade_name: 'Pass', grade_color: '#0f0' },
    ])).toEqual({ grade_name: 'Pass', grade_color: '#0f0' });
  });

  it('parses student_ids like Livewire multi-select', () => {
    expect(service.parseStudentIds('all')).toBeNull();
    expect(service.parseStudentIds('1,2')).toEqual(['1', '2']);
  });
});
