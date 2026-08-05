import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { MAX_PDF_EXPORT_ROWS, PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { CenterExpensesQueryDto } from './dto/center-expenses.dto';
import { CenterExpensesService } from './center-expenses.service';

@Controller('reports/center-expenses')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class CenterExpensesController {
  constructor(
    private readonly centerExpenses: CenterExpensesService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('financials.expenses', 'view')
  list(@Query() query: CenterExpensesQueryDto) {
    return this.centerExpenses.list(query);
  }

  @Get('pdf')
  @AuthorizationCell('financials.expenses', 'view')
  async exportPdf(@Query() query: CenterExpensesQueryDto): Promise<StreamableFile> {
    const report = await this.centerExpenses.list({ ...query, page: 1, per_page: MAX_PDF_EXPORT_ROWS });
    this.pdf.assertRowCount(report.meta.total);
    const buffer = await this.pdf.create({
      title: 'Center Expenses Report',
      metadata: report.filters,
      sections: [{
        columns: [
          { key: 'finance_date', label: 'Date', weight: 1 },
          { key: 'expenses_type_name', label: 'Type', weight: 1.3 },
          { key: 'value', label: 'Value', weight: 0.8, align: 'right' },
          { key: 'note', label: 'Note', weight: 1.6 },
        ],
        rows: report.data,
        totals: report.totals,
      }],
    });
    return pdfResponse(buffer, 'center-expenses-report.pdf');
  }
}
