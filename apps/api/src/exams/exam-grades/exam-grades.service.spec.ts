import { ExamGradesService } from './exam-grades.service';

describe('ExamGradesService helpers', () => {
  const service = Object.create(ExamGradesService.prototype) as ExamGradesService;

  it('defaults missing attend to true and keeps grade', () => {
    expect(service.applyScoreRules({ student_id: '1', grade: 80 }, 100)).toEqual({
      student_id: '1',
      grade: 80,
      attend: true,
    });
  });

  it('clears grade when attend is false (Livewire toggle + Excel import)', () => {
    expect(service.applyScoreRules({ student_id: '2', grade: 90, attend: false }, 100)).toEqual({
      student_id: '2',
      grade: null,
      attend: false,
    });
  });

  it('clamps grade to final_grade (Livewire checkMaxGrade)', () => {
    expect(service.applyScoreRules({ student_id: '3', grade: 120, attend: true }, 100)).toEqual({
      student_id: '3',
      grade: 100,
      attend: true,
    });
  });

  it('allows null grade when attending', () => {
    expect(service.applyScoreRules({ student_id: '4', grade: null, attend: true }, 50)).toEqual({
      student_id: '4',
      grade: null,
      attend: true,
    });
  });
});
