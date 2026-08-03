import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { SchedulesReportQueryDto } from './dto/schedules.dto';
import { SchedulesReportService } from './schedules.service';

@Controller('reports/schedules')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class SchedulesReportController {
  constructor(
    private readonly schedules: SchedulesReportService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('reports.schedules', 'view')
  list(@Query() query: SchedulesReportQueryDto) {
    return this.schedules.list(query);
  }

  @Get('pdf')
  @AuthorizationCell('reports.schedules', 'view')
  async exportPdf(@Query() query: SchedulesReportQueryDto): Promise<StreamableFile> {
    const report = await this.schedules.list({
      ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS,
    });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Schedules Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'group_name', label: 'Group', weight: 1.4 },
          { key: 'classroom_name', label: 'Classroom', weight: 1.2 },
          { key: 'subject_name', label: 'Subject', weight: 1.4 },
          { key: 'day', label: 'Day', weight: 0.8 },
          { key: 'start_time', label: 'From', weight: 0.8, align: 'center' },
          { key: 'end_time', label: 'To', weight: 0.8, align: 'center' },
        ],
        rows: report.data.map((row) => ({
          ...row,
          day: row.day_of_week == null ? '-' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][row.day_of_week] ?? row.day_of_week,
        })),
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'schedules-report.pdf');
  }
}
