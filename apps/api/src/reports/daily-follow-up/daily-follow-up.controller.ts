import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { DailyFollowUpQueryDto } from './dto/daily-follow-up.dto';
import { DailyFollowUpReportService } from './daily-follow-up.service';

@Controller('reports/daily-follow-up')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class DailyFollowUpReportController {
  constructor(
    private readonly dailyFollowUp: DailyFollowUpReportService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('reports.daily-follow-up', 'view')
  list(@Query() query: DailyFollowUpQueryDto) {
    return this.dailyFollowUp.list(query);
  }

  @Get('pdf')
  @AuthorizationCell('reports.daily-follow-up', 'view')
  async exportPdf(@Query() query: DailyFollowUpQueryDto): Promise<StreamableFile> {
    const report = await this.dailyFollowUp.list({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Daily Follow-up Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'student_name', label: 'Student', weight: 1.3 },
          { key: 'session_date', label: 'Session', weight: 1 },
          { key: 'subject_name', label: 'Subject', weight: 1 },
          { key: 'teacher_name', label: 'Teacher', weight: 1 },
          { key: 'homework_status_name', label: 'Homework', weight: 1 },
          { key: 'student_behavior_name', label: 'Behavior', weight: 1 },
          { key: 'daily_study_name', label: 'Study', weight: 1 },
          { key: 'note', label: 'Note', weight: 1.5 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'daily-follow-up-report.pdf');
  }
}
