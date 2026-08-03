import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { StudentsGradesQueryDto } from './dto/students-grades.dto';
import { StudentsGradesService } from './students-grades.service';

@Controller('reports/students-grades')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudentsGradesController {
  constructor(
    private readonly studentsGrades: StudentsGradesService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('reports.students-grades', 'view')
  list(@Query() query: StudentsGradesQueryDto) {
    return this.studentsGrades.list(query);
  }

  @Get('pdf')
  @AuthorizationCell('reports.students-grades', 'view')
  async exportPdf(@Query() query: StudentsGradesQueryDto): Promise<StreamableFile> {
    const report = await this.studentsGrades.list({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Students Grades Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'student_name', label: 'Student', weight: 1.4 },
          { key: 'student_code', label: 'Code', weight: 0.8 },
          { key: 'group_name', label: 'Group', weight: 1.1 },
          { key: 'exam_name', label: 'Exam', weight: 1.2 },
          { key: 'exam_date', label: 'Date', weight: 0.8 },
          { key: 'subject_name', label: 'Subject', weight: 1.1 },
          { key: 'teacher_name', label: 'Teacher', weight: 1.1 },
          { key: 'grade_value', label: 'Grade', weight: 0.7, align: 'center' },
          { key: 'grade_name', label: 'Rating', weight: 0.9 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'students-grades-report.pdf');
  }
}
