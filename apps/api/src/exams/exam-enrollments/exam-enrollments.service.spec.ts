import { BadRequestException } from '@nestjs/common';
import { ExamEnrollmentsService } from './exam-enrollments.service';

describe('ExamEnrollmentsService helpers', () => {
  it('defaults null/empty test_date to today Y-m-d', () => {
    const service = Object.create(ExamEnrollmentsService.prototype) as ExamEnrollmentsService;
    const now = new Date('2026-08-03T15:30:45');
    expect(service.defaultTestDate(null, now)).toBe('2026-08-03');
    expect(service.defaultTestDate(undefined, now)).toBe('2026-08-03');
    expect(service.defaultTestDate('', now)).toBe('2026-08-03');
    expect(service.defaultTestDate('2026-09-15', now)).toBe('2026-09-15');
  });

  it('rejects duplicate min_value or max_value bands', () => {
    const service = Object.create(ExamEnrollmentsService.prototype) as ExamEnrollmentsService;
    expect(() => service.assertDistinctGrades([
      { grade_settings_id: '1', min_value: 0, max_value: 50 },
      { grade_settings_id: '2', min_value: 0, max_value: 100 },
    ])).toThrow(BadRequestException);
    expect(() => service.assertDistinctGrades([
      { grade_settings_id: '1', min_value: 0, max_value: 50 },
      { grade_settings_id: '2', min_value: 51, max_value: 50 },
    ])).toThrow(BadRequestException);
    expect(() => service.assertDistinctGrades([
      { grade_settings_id: '1', min_value: 0, max_value: 50 },
      { grade_settings_id: '2', min_value: 51, max_value: 100 },
    ])).not.toThrow();
  });

  it('maps compatibility metadata for the dedicated binary file endpoint', () => {
    const service = Object.create(ExamEnrollmentsService.prototype) as ExamEnrollmentsService;
    expect(service.mapImageDownloadMetadata({ id: '12', image: 'exams/sample.pdf' })).toEqual({
      exam_enrollment_id: '12',
      image_path: 'exams/sample.pdf',
      filename: 'sample.pdf',
      available: true,
    });
    expect(service.mapImageDownloadMetadata({ id: '12', image: null })).toEqual({
      exam_enrollment_id: '12',
      image_path: null,
      filename: null,
      available: false,
    });
    expect(service.mapImageDownloadMetadata({ id: '12', image: '  ' })).toEqual({
      exam_enrollment_id: '12',
      image_path: null,
      filename: null,
      available: false,
    });
  });
});
