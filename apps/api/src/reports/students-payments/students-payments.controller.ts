import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { StudentsPaymentsQueryDto } from './dto/students-payments.dto';
import { StudentsPaymentsService } from './students-payments.service';

@Controller('reports/students-payments')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudentsPaymentsController {
  constructor(
    private readonly studentsPayments: StudentsPaymentsService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('reports.students-payments', 'view')
  list(@Query() query: StudentsPaymentsQueryDto) {
    return this.studentsPayments.list(query);
  }

  @Get('pdf')
  @AuthorizationCell('reports.students-payments', 'view')
  async exportPdf(@Query() query: StudentsPaymentsQueryDto): Promise<StreamableFile> {
    const report = await this.studentsPayments.list({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Students Payments Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'student_name', label: 'Student', weight: 1.4 },
          { key: 'student_code', label: 'Code', weight: 0.8 },
          { key: 'group_name', label: 'Group', weight: 1.1 },
          { key: 'billing_month_name', label: 'Month', weight: 0.8 },
          { key: 'payment_date', label: 'Paid at', weight: 1.1 },
          { key: 'payment_status_name', label: 'Status', weight: 0.9 },
          { key: 'amount', label: 'Amount', weight: 0.7, align: 'right' },
          { key: 'discounted', label: 'Discount', weight: 0.7, align: 'right' },
          { key: 'paid', label: 'Paid', weight: 0.7, align: 'right' },
          { key: 'remain', label: 'Remain', weight: 0.7, align: 'right' },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'students-payments-report.pdf');
  }
}
