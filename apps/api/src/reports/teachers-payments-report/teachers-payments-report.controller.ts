import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { TeachersPaymentsReportQueryDto } from './dto/teachers-payments-report.dto';
import { TeachersPaymentsReportService } from './teachers-payments-report.service';

@Controller('reports/teachers-payments')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class TeachersPaymentsReportController {
  constructor(
    private readonly teachersPayments: TeachersPaymentsReportService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('financials.teacher-transactions', 'view')
  list(@Query() query: TeachersPaymentsReportQueryDto) {
    return this.teachersPayments.list(query);
  }

  @Get('pdf')
  @AuthorizationCell('financials.teacher-transactions', 'view')
  async exportPdf(@Query() query: TeachersPaymentsReportQueryDto): Promise<StreamableFile> {
    const report = await this.teachersPayments.list({
      ...query,
      page: 1,
      per_page: MAX_PDF_EXPORT_ROWS,
    });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Teachers Payments Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'teacher_name', label: 'Teacher', weight: 1.3 },
          { key: 'teacher_code', label: 'Code', weight: 0.7 },
          { key: 'group_name', label: 'Group', weight: 1.1 },
          { key: 'subject_name', label: 'Subject', weight: 1 },
          { key: 'billing_month', label: 'Month', weight: 0.8 },
          { key: 'payment_date', label: 'Paid at', weight: 1.1 },
          { key: 'payment_status_name', label: 'Status', weight: 0.9 },
          { key: 'amount', label: 'Amount', weight: 0.7, align: 'right' },
          { key: 'discounted', label: 'Discount', weight: 0.7, align: 'right' },
          { key: 'bonus', label: 'Bonus', weight: 0.7, align: 'right' },
          { key: 'paid', label: 'Paid', weight: 0.7, align: 'right' },
          { key: 'total', label: 'Total', weight: 0.7, align: 'right' },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'teachers-payments-report.pdf');
  }
}
