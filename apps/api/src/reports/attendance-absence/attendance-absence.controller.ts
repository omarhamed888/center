import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { AttendanceAbsenceQueryDto } from './dto/attendance-absence.dto';
import { AttendanceAbsenceService } from './attendance-absence.service';

@Controller('reports/attendance-absence')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class AttendanceAbsenceController {
  constructor(
    private readonly attendanceAbsence: AttendanceAbsenceService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('reports.attendance-absence', 'view')
  list(@Query() query: AttendanceAbsenceQueryDto) {
    return this.attendanceAbsence.list(query);
  }

  @Get('pdf')
  @AuthorizationCell('reports.attendance-absence', 'view')
  async exportPdf(@Query() query: AttendanceAbsenceQueryDto): Promise<StreamableFile> {
    const report = await this.attendanceAbsence.list({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Attendance and Absence Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'student_name', label: 'Student', weight: 1.5 },
          { key: 'session_date', label: 'Session', weight: 1.2 },
          { key: 'subject_name', label: 'Subject', weight: 1.2 },
          { key: 'teacher_name', label: 'Teacher', weight: 1.2 },
          { key: 'attendance_status', label: 'Status', weight: 0.8 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'attendance-report.pdf');
  }
}
