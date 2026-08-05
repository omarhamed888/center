import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { FullReportQueryDto } from '../full-report/dto/full-report.dto';
import {
  FullReportService,
  type FullReportGradeRow,
  type FullReportSessionRow,
} from '../full-report/full-report.service';

const monthPattern = /^\d{4}-\d{2}$/;

/** Catalog alias: accepts singular student_id used by React filters. */
class MonthlyStudentQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  academic_year_id?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  group_id?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  student_id?: string;

  @IsOptional()
  @IsString()
  @Matches(monthPattern)
  month?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  student_ids?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  per_page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  grades_page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  grades_per_page?: number;
}

@Controller('reports/monthly-student')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class MonthlyStudentReportController {
  constructor(
    private readonly fullReport: FullReportService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('reports.full-report', 'view')
  list(@Query() query: MonthlyStudentQueryDto) {
    return this.fullReport.list(this.toFullQuery(query));
  }

  @Get('pdf')
  @AuthorizationCell('reports.full-report', 'view')
  async exportPdf(@Query() query: MonthlyStudentQueryDto): Promise<StreamableFile> {
    const report = await this.fullReport.list({
      ...this.toFullQuery(query),
      page: 1,
      per_page: MAX_PDF_EXPORT_ROWS,
      grades_page: 1,
      grades_per_page: MAX_PDF_EXPORT_ROWS,
    });
    this.pdf.assertRowCount(report.sessions.meta.total + report.grades.meta.total);
    const sessionRows = report.sessions.data as FullReportSessionRow[];
    const gradeRows = report.grades.data as FullReportGradeRow[];
    const buffer = await this.pdf.create({
      title: 'Monthly Student Report',
      metadata: report.filters,
      sections: [
        {
          title: 'Attendance and daily follow-up',
          columns: [
            { key: 'student_name', label: 'Student', weight: 1.5 },
            { key: 'student_code', label: 'Code', weight: 0.8 },
            { key: 'session_date', label: 'Session', weight: 1.1 },
            { key: 'subject_name', label: 'Subject', weight: 1.1 },
            { key: 'teacher_name', label: 'Teacher', weight: 1.1 },
            { key: 'attendance', label: 'Attendance', weight: 0.8 },
            { key: 'homework_status_name', label: 'Homework', weight: 1 },
            { key: 'student_behavior_name', label: 'Behavior', weight: 1 },
            { key: 'daily_study_name', label: 'Study', weight: 1 },
            { key: 'note', label: 'Note', weight: 1.3 },
          ],
          rows: sessionRows.map((row) => ({
            ...row,
            attendance:
              row.attendance_active == null ? '-' : row.attendance_active ? 'Present' : 'Absent',
          })),
          totals: report.sessions.totals,
        },
        {
          title: 'Exam grades',
          columns: [
            { key: 'student_name', label: 'Student', weight: 1.5 },
            { key: 'student_code', label: 'Code', weight: 0.8 },
            { key: 'exam_name', label: 'Exam', weight: 1.3 },
            { key: 'exam_date', label: 'Date', weight: 0.9 },
            { key: 'subject_name', label: 'Subject', weight: 1.1 },
            { key: 'teacher_name', label: 'Teacher', weight: 1.1 },
            { key: 'grade_value', label: 'Grade', weight: 0.7, align: 'center' },
            { key: 'grade_name', label: 'Rating', weight: 1 },
          ],
          rows: gradeRows,
          totals: report.grades.totals,
        },
      ],
    });
    return pdfResponse(buffer, 'monthly-student-report.pdf');
  }

  private toFullQuery(query: MonthlyStudentQueryDto): FullReportQueryDto {
    const studentIds = query.student_ids ?? (query.student_id ? query.student_id : undefined);
    return {
      academic_year_id: query.academic_year_id,
      group_id: query.group_id,
      month: query.month,
      student_ids: studentIds,
      page: query.page,
      per_page: query.per_page,
      grades_page: query.grades_page,
      grades_per_page: query.grades_per_page,
    };
  }
}
