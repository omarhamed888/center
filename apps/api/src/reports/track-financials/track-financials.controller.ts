import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { TrackFinancialsQueryDto } from './dto/track-financials.dto';
import { TrackFinancialsService } from './track-financials.service';

@Controller('reports/track-financials')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class TrackFinancialsController {
  constructor(
    private readonly trackFinancials: TrackFinancialsService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('reports.track-financials', 'view')
  list(@Query() query: TrackFinancialsQueryDto) {
    return this.trackFinancials.list(query);
  }

  @Get('pdf')
  @AuthorizationCell('reports.track-financials', 'view')
  async exportPdf(@Query() query: TrackFinancialsQueryDto): Promise<StreamableFile> {
    const report = await this.trackFinancials.list({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Financial Activity Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'created_at', label: 'Date', weight: 1.1 },
          { key: 'event', label: 'Event', weight: 0.8 },
          { key: 'auditable_type_label', label: 'Type', weight: 1.2 },
          { key: 'custom_name', label: 'Record', weight: 1.2 },
          { key: 'admin_name', label: 'Actor', weight: 1.1 },
          { key: 'old_status', label: 'Old status', weight: 1 },
          { key: 'new_status', label: 'New status', weight: 1 },
          { key: 'old_values', label: 'Before', weight: 1.5 },
          { key: 'new_values', label: 'After', weight: 1.5 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'financial-activity-report.pdf');
  }
}
