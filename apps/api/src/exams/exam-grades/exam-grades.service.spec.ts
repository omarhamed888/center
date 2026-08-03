import {
  buildExamGradesDownloadXlsx,
  buildExamGradesXlsxFixture,
  EXAM_GRADES_DOWNLOAD_FILENAME,
  EXAM_GRADES_XLSX_CONTENT_TYPE,
  parseExamGradesXlsx,
} from './exam-grades-xlsx';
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

describe('ExamGradesService.remove', () => {
  it('hard-deletes all grades for test_id with operational audit', async () => {
    const row = {
      id: '5',
      testId: '99',
      studentId: '1',
      academicYearId: '2',
      grade: '80',
      attend: true,
    };
    const manager = {
      find: jest.fn().mockResolvedValue([row]),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    const source = {
      transaction: jest.fn(async (fn: (m: typeof manager) => Promise<void>) => fn(manager)),
    };
    const operationalAudit = { append: jest.fn().mockResolvedValue(undefined) };
    const service = Object.create(ExamGradesService.prototype) as ExamGradesService;
    Object.assign(service, { source, operationalAudit });

    await service.remove('99', {
      principalType: 'admin',
      principalId: '1',
    });
    expect(manager.delete).toHaveBeenCalledWith(expect.anything(), { id: '5' });
    expect(operationalAudit.append).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({ event: 'deleted', auditableId: '5' }),
    );
  });
});

describe('Exam grades xlsx fixture parse', () => {
  it('parses a GradesExcel-shaped workbook buffer', async () => {
    const buffer = await buildExamGradesXlsxFixture([
      {
        test_id: 42,
        exam_name: 'Midterm',
        student_code: 'STU001',
        student_name: 'Alice',
        attend: 1,
        grade: 88.5,
      },
      {
        test_id: 42,
        exam_name: 'Midterm',
        student_code: 'STU002',
        student_name: 'Bob',
        attend: 0,
        grade: 10,
      },
    ]);

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.byteLength).toBeGreaterThan(100);

    const parsed = await parseExamGradesXlsx(buffer);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toEqual([
      {
        row: 2,
        student_code: 'STU001',
        grade: 88.5,
        attend: true,
        test_id: '42',
      },
      {
        row: 3,
        student_code: 'STU002',
        grade: 10,
        attend: false,
        test_id: '42',
      },
    ]);
  });

  it('reports missing required columns', async () => {
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Bad');
    sheet.addRow(['student_code', 'grade']);
    sheet.addRow(['STU001', 10]);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const parsed = await parseExamGradesXlsx(buffer);
    expect(parsed.rows).toEqual([]);
    expect(parsed.errors[0]?.error).toMatch(/Missing required column/);
  });

  it('builds StudentsGradesExport-shaped download fixture with attend=1 and empty grade', async () => {
    const buffer = await buildExamGradesDownloadXlsx({
      testId: 99,
      examName: 'Final',
      students: [
        { code: 'STU010', name: 'Zara' },
        { code: 'STU011', name: 'Amy' },
      ],
    });
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(EXAM_GRADES_DOWNLOAD_FILENAME).toBe('students_Grades.xlsx');
    expect(EXAM_GRADES_XLSX_CONTENT_TYPE).toContain('spreadsheetml');

    const parsed = await parseExamGradesXlsx(buffer);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toEqual([
      {
        row: 2,
        student_code: 'STU010',
        grade: null,
        attend: true,
        test_id: '99',
      },
      {
        row: 3,
        student_code: 'STU011',
        grade: null,
        attend: true,
        test_id: '99',
      },
    ]);
  });
});
