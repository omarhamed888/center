import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { PeopleDirectoryQueryDto } from './dto/people-directory.dto';
import { PeopleDirectoryReportsService } from './people-directory.service';

@Controller()
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class PeopleDirectoryReportsController {
  constructor(
    private readonly directory: PeopleDirectoryReportsService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get('reports/students')
  @AuthorizationCell('people.students', 'view')
  students(@Query() query: PeopleDirectoryQueryDto) {
    return this.directory.listStudents(query);
  }

  @Get('reports/students/pdf')
  @AuthorizationCell('people.students', 'view')
  async studentsPdf(@Query() query: PeopleDirectoryQueryDto): Promise<StreamableFile> {
    const report = await this.directory.listStudents({
      ...query,
      page: 1,
      per_page: MAX_PDF_EXPORT_ROWS,
    });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Students Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'code', label: 'Code', weight: 0.8 },
          { key: 'name', label: 'Name', weight: 1.6 },
          { key: 'phone', label: 'Phone', weight: 1 },
          { key: 'active', label: 'Active', weight: 0.6 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'students-report.pdf');
  }

  @Get('reports/teachers')
  @AuthorizationCell('people.teachers', 'view')
  teachers(@Query() query: PeopleDirectoryQueryDto) {
    return this.directory.listTeachers(query);
  }

  @Get('reports/teachers/pdf')
  @AuthorizationCell('people.teachers', 'view')
  async teachersPdf(@Query() query: PeopleDirectoryQueryDto): Promise<StreamableFile> {
    const report = await this.directory.listTeachers({
      ...query,
      page: 1,
      per_page: MAX_PDF_EXPORT_ROWS,
    });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Teachers Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'code', label: 'Code', weight: 0.8 },
          { key: 'name', label: 'Name', weight: 1.6 },
          { key: 'phone', label: 'Phone', weight: 1 },
          { key: 'active', label: 'Active', weight: 0.6 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'teachers-report.pdf');
  }

  @Get('reports/students-with-groups')
  @AuthorizationCell('people.students', 'view')
  withGroups(@Query() query: PeopleDirectoryQueryDto) {
    return this.directory.studentsByGroupMembership(query, true);
  }

  @Get('reports/students-with-groups/pdf')
  @AuthorizationCell('people.students', 'view')
  async withGroupsPdf(@Query() query: PeopleDirectoryQueryDto): Promise<StreamableFile> {
    const report = await this.directory.studentsByGroupMembership(
      { ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS },
      true,
    );
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Students With Groups',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'code', label: 'Code', weight: 0.8 },
          { key: 'name', label: 'Name', weight: 1.6 },
          { key: 'phone', label: 'Phone', weight: 1 },
          { key: 'active', label: 'Active', weight: 0.6 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'students-with-groups-report.pdf');
  }

  @Get('reports/students-without-groups')
  @AuthorizationCell('people.students', 'view')
  withoutGroups(@Query() query: PeopleDirectoryQueryDto) {
    return this.directory.studentsByGroupMembership(query, false);
  }

  @Get('reports/students-without-groups/pdf')
  @AuthorizationCell('people.students', 'view')
  async withoutGroupsPdf(@Query() query: PeopleDirectoryQueryDto): Promise<StreamableFile> {
    const report = await this.directory.studentsByGroupMembership(
      { ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS },
      false,
    );
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Students Without Groups',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'code', label: 'Code', weight: 0.8 },
          { key: 'name', label: 'Name', weight: 1.6 },
          { key: 'phone', label: 'Phone', weight: 1 },
          { key: 'active', label: 'Active', weight: 0.6 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'students-without-groups-report.pdf');
  }

  @Get('reports/student-in-all-groups')
  @AuthorizationCell('groups.student-groups', 'view')
  studentInAllGroups(@Query() query: PeopleDirectoryQueryDto) {
    return this.directory.studentInAllGroups(query);
  }

  @Get('reports/student-in-all-groups/pdf')
  @AuthorizationCell('groups.student-groups', 'view')
  async studentInAllGroupsPdf(@Query() query: PeopleDirectoryQueryDto): Promise<StreamableFile> {
    const report = await this.directory.studentInAllGroups({
      ...query,
      page: 1,
      per_page: MAX_PDF_EXPORT_ROWS,
    });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Student In All Groups',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'student_code', label: 'Code', weight: 0.7 },
          { key: 'student_name', label: 'Student', weight: 1.4 },
          { key: 'group_name', label: 'Group', weight: 1.4 },
          { key: 'academic_year_id', label: 'Year', weight: 0.7 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'student-in-all-groups-report.pdf');
  }

  @Get('reports/exam-grades')
  @AuthorizationCell('exams.exam-grades', 'view')
  examGrades(@Query() query: PeopleDirectoryQueryDto) {
    return this.directory.examGradesList(query);
  }

  @Get('reports/exam-grades/pdf')
  @AuthorizationCell('exams.exam-grades', 'view')
  async examGradesPdf(@Query() query: PeopleDirectoryQueryDto): Promise<StreamableFile> {
    const report = await this.directory.examGradesList({
      ...query,
      page: 1,
      per_page: MAX_PDF_EXPORT_ROWS,
    });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Exam Grades Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'name', label: 'Exam', weight: 1.5 },
          { key: 'test_date', label: 'Date', weight: 0.9 },
          { key: 'group_id', label: 'Group', weight: 0.7 },
          { key: 'final_grade', label: 'Final', weight: 0.7, align: 'right' },
          { key: 'student_grade_count', label: 'Scores', weight: 0.7, align: 'right' },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'exam-grades-report.pdf');
  }
}
