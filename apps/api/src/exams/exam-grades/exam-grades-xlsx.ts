import * as ExcelJS from 'exceljs';

export type ExamGradeImportRow = {
  row: number;
  student_code: string;
  grade: number | null;
  attend: boolean;
  test_id: string;
};

export type ExamGradeImportParseError = {
  row: number;
  error: string;
};

const REQUIRED_HEADERS = ['test_id', 'student_code', 'attend', 'grade'] as const;

/**
 * Parse GradesExcel / StudentsGradesExport-shaped xlsx (heading row + data rows).
 * Mirrors Maatwebsite WithHeadingRow keys: test_id, student_code, attend, grade.
 */
export async function parseExamGradesXlsx(buffer: Buffer): Promise<{
  rows: ExamGradeImportRow[];
  errors: ExamGradeImportParseError[];
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as never);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return { rows: [], errors: [{ row: 1, error: 'Worksheet is missing.' }] };
  }

  const headerRow = sheet.getRow(1);
  const headerMap = new Map<string, number>();
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const key = normalizeHeader(cellValueToString(cell.value));
    if (key) headerMap.set(key, colNumber);
  });

  for (const required of REQUIRED_HEADERS) {
    if (!headerMap.has(required)) {
      return {
        rows: [],
        errors: [{ row: 1, error: `Missing required column: ${required}.` }],
      };
    }
  }

  const rows: ExamGradeImportRow[] = [];
  const errors: ExamGradeImportParseError[] = [];

  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const studentCode = cellValueToString(row.getCell(headerMap.get('student_code')!).value).trim();
    const testIdRaw = cellValueToString(row.getCell(headerMap.get('test_id')!).value).trim();
    const attendRaw = row.getCell(headerMap.get('attend')!).value;
    const gradeRaw = row.getCell(headerMap.get('grade')!).value;

    if (!studentCode) {
      errors.push({ row: rowNumber, error: 'student_code is required.' });
      return;
    }
    if (!testIdRaw || !/^[1-9][0-9]*$/.test(testIdRaw)) {
      errors.push({ row: rowNumber, error: 'test_id is invalid.' });
      return;
    }

    let attend: boolean;
    if (attendRaw === null || attendRaw === undefined || attendRaw === '') {
      attend = true;
    } else if (typeof attendRaw === 'boolean') {
      attend = attendRaw;
    } else if (typeof attendRaw === 'number') {
      attend = attendRaw !== 0;
    } else {
      const text = String(attendRaw).trim().toLowerCase();
      if (text === '1' || text === 'true') attend = true;
      else if (text === '0' || text === 'false') attend = false;
      else {
        errors.push({ row: rowNumber, error: 'attend is invalid.' });
        return;
      }
    }

    let grade: number | null = null;
    if (gradeRaw !== null && gradeRaw !== undefined && gradeRaw !== '') {
      const numeric = typeof gradeRaw === 'number' ? gradeRaw : Number(String(gradeRaw).trim());
      if (Number.isNaN(numeric) || numeric < 0) {
        errors.push({ row: rowNumber, error: 'grade is invalid.' });
        return;
      }
      grade = numeric;
    }

    rows.push({
      row: rowNumber,
      student_code: studentCode,
      grade,
      attend,
      test_id: testIdRaw,
    });
  });

  return { rows, errors };
}

/** Build a minimal GradesExcel-compatible workbook buffer for unit/E2E fixtures. */
export async function buildExamGradesXlsxFixture(
  rows: Array<{
    test_id: string | number;
    exam_name?: string;
    student_code: string;
    student_name?: string;
    attend: number | boolean;
    grade: number | string | null;
  }>,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Grades');
  sheet.addRow(['test_id', 'exam_name', 'student_code', 'student_name', 'attend', 'grade']);
  for (const row of rows) {
    sheet.addRow([
      row.test_id,
      row.exam_name ?? '',
      row.student_code,
      row.student_name ?? '',
      typeof row.attend === 'boolean' ? (row.attend ? 1 : 0) : row.attend,
      row.grade === null ? '' : row.grade,
    ]);
  }
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Mirror Laravel StudentsGradesExport download shape.
 * Template rows default attend=1 and empty grade for fill-in / re-import.
 */
export async function buildExamGradesDownloadXlsx(input: {
  testId: string | number;
  examName: string;
  students: Array<{ code: string; name: string }>;
}): Promise<Buffer> {
  return buildExamGradesXlsxFixture(
    input.students.map((student) => ({
      test_id: input.testId,
      exam_name: input.examName,
      student_code: student.code,
      student_name: student.name,
      attend: 1,
      grade: '',
    })),
  );
}

export const EXAM_GRADES_DOWNLOAD_FILENAME = 'students_Grades.xlsx';
export const EXAM_GRADES_XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '_');
}

function cellValueToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object' && 'text' in value && typeof value.text === 'string') {
    return value.text;
  }
  if (typeof value === 'object' && 'result' in value) {
    const result = value.result;
    if (result === null || result === undefined) return '';
    return String(result);
  }
  return String(value);
}
