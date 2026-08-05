import { Controller, Get, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { StatisticsReportService } from './statistics.service';

@Controller('reports/statistics')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StatisticsReportController {
  constructor(
    private readonly statistics: StatisticsReportService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('reports.track-financials', 'view')
  list() {
    return this.statistics.list();
  }

  @Get('pdf')
  @AuthorizationCell('reports.track-financials', 'view')
  async exportPdf(): Promise<StreamableFile> {
    const report = await this.statistics.list();
    this.pdf.assertRowCount(Math.min(report.meta.total, MAX_PDF_EXPORT_ROWS));
    const buffer = await this.pdf.create({
      title: 'Statistics Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'category', label: 'Category', weight: 2 },
          { key: 'count', label: 'Count', weight: 1, align: 'right' },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'statistics-report.pdf');
  }
}
