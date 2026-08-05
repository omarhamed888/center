import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { AuthorizationCell } from '../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../pdf/pdf-document.service';
import { pdfResponse } from '../pdf/pdf-response';
import { SheetsQueryDto } from './dto/sheets-query.dto';
import { SheetsService } from './sheets.service';

@Controller('sheets')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class SheetsController {
  constructor(
    private readonly sheets: SheetsService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get('expenses')
  @AuthorizationCell('financials.expenses', 'view')
  expenses(@Query() query: SheetsQueryDto) {
    return this.sheets.expenses(query);
  }

  @Get('expenses/pdf')
  @AuthorizationCell('financials.expenses', 'view')
  async expensesPdf(@Query() query: SheetsQueryDto): Promise<StreamableFile> {
    const report = await this.sheets.expenses({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Expenses Sheet',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'finance_date', label: 'Date', weight: 1 },
          { key: 'expenses_type_name', label: 'Type', weight: 1.3 },
          { key: 'value', label: 'Value', weight: 0.8, align: 'right' },
          { key: 'note', label: 'Note', weight: 1.6 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'expenses-sheet.pdf');
  }

  @Get('exam-grades')
  @AuthorizationCell('exams.exam-grades', 'view')
  examGrades(@Query() query: SheetsQueryDto) {
    return this.sheets.examGrades(query);
  }

  @Get('exam-grades/pdf')
  @AuthorizationCell('exams.exam-grades', 'view')
  async examGradesPdf(@Query() query: SheetsQueryDto): Promise<StreamableFile> {
    const report = await this.sheets.examGrades({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Exam Grades Sheet',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'id', label: 'ID', weight: 0.6 },
          { key: 'name', label: 'Exam', weight: 1.4 },
          { key: 'test_date', label: 'Date', weight: 1 },
          { key: 'group_id', label: 'Group', weight: 0.8 },
          { key: 'final_grade', label: 'Final', weight: 0.7, align: 'right' },
          { key: 'student_grade_count', label: 'Scores', weight: 0.7, align: 'right' },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'exam-grades-sheet.pdf');
  }

  @Get('attendance')
  @AuthorizationCell('reports.attendance-absence', 'view')
  attendance(@Query() query: SheetsQueryDto) {
    return this.sheets.attendance(query);
  }

  @Get('attendance/pdf')
  @AuthorizationCell('reports.attendance-absence', 'view')
  async attendancePdf(@Query() query: SheetsQueryDto): Promise<StreamableFile> {
    const report = await this.sheets.attendance({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Attendance Sheet',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'student_code', label: 'Code', weight: 0.8 },
          { key: 'student_name', label: 'Student', weight: 1.3 },
          { key: 'attendance_status', label: 'Status', weight: 0.8 },
          { key: 'session_date', label: 'Date', weight: 1 },
          { key: 'group_id', label: 'Group', weight: 0.7 },
          { key: 'teacher_name', label: 'Teacher', weight: 1.1 },
          { key: 'subject_name', label: 'Subject', weight: 1.1 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'attendance-sheet.pdf');
  }

  @Get('students')
  @AuthorizationCell('people.students', 'view')
  students(@Query() query: SheetsQueryDto) {
    return this.sheets.listStudents(query, false);
  }

  @Get('students/pdf')
  @AuthorizationCell('people.students', 'view')
  async studentsPdf(@Query() query: SheetsQueryDto): Promise<StreamableFile> {
    const report = await this.sheets.listStudents(
      { ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS },
      false,
    );
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Students Sheet',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'id', label: 'ID', weight: 0.6 },
          { key: 'code', label: 'Code', weight: 1 },
          { key: 'name', label: 'Name', weight: 1.5 },
          { key: 'phone', label: 'Phone', weight: 1.1 },
          { key: 'active', label: 'Active', weight: 0.7 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'students-sheet.pdf');
  }

  @Get('students-codes')
  @AuthorizationCell('people.students', 'view')
  studentsCodes(@Query() query: SheetsQueryDto) {
    return this.sheets.listStudents(query, true);
  }

  @Get('students-codes/pdf')
  @AuthorizationCell('people.students', 'view')
  async studentsCodesPdf(@Query() query: SheetsQueryDto): Promise<StreamableFile> {
    const report = await this.sheets.listStudents(
      { ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS },
      true,
    );
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Student Codes Sheet',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'id', label: 'ID', weight: 0.6 },
          { key: 'code', label: 'Code', weight: 1.2 },
          { key: 'name', label: 'Name', weight: 1.5 },
          { key: 'phone', label: 'Phone', weight: 1.1 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'students-codes-sheet.pdf');
  }

  @Get('late-dues')
  @AuthorizationCell('financials.student-transactions', 'view')
  lateDues(@Query() query: SheetsQueryDto) {
    return this.sheets.lateDues(query);
  }

  @Get('late-dues/pdf')
  @AuthorizationCell('financials.student-transactions', 'view')
  async lateDuesPdf(@Query() query: SheetsQueryDto): Promise<StreamableFile> {
    const report = await this.sheets.lateDues({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Late Dues Sheet',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'student_code', label: 'Code', weight: 0.8 },
          { key: 'student_name', label: 'Student', weight: 1.3 },
          { key: 'group_name', label: 'Group', weight: 1.1 },
          { key: 'billing_month', label: 'Month', weight: 0.8 },
          { key: 'amount', label: 'Amount', weight: 0.7, align: 'right' },
          { key: 'paid', label: 'Paid', weight: 0.7, align: 'right' },
          { key: 'remain', label: 'Remain', weight: 0.7, align: 'right' },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'late-dues-sheet.pdf');
  }
}
