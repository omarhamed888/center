import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  StreamableFile,
  UseGuards,
  Query,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  CreateStudentTransactionDto,
  StudentTransactionDeleteParamsDto,
  StudentTransactionShowParamsDto,
  StudentTransactionUpdateParamsDto,
  UpdateStudentTransactionDto,
} from './dto/student-transaction.dto';
import { StudentTransactionsService } from './student-transactions.service';
import { requiredOperationalAuditContext, type OperationalAuditRequest } from '../../operational-audit/operational-audit.context';
import { PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('financials/student-transactions')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudentTransactionsController {
  constructor(
    private readonly studentTransactions: StudentTransactionsService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('financials.student-transactions', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.studentTransactions.list(query);
  }

  @Get(':groupId/:studentId/:academicYearId')
  @AuthorizationCell('financials.student-transactions', 'view')
  show(@Param() params: StudentTransactionShowParamsDto) {
    return this.studentTransactions.show(params.groupId, params.studentId, params.academicYearId);
  }

  @Get(':groupId/:studentId/:academicYearId/pdf')
  @AuthorizationCell('financials.student-transactions', 'view')
  async print(@Param() params: StudentTransactionShowParamsDto): Promise<StreamableFile> {
    const transaction = await this.studentTransactions.show(
      params.groupId, params.studentId, params.academicYearId,
    );
    const buffer = await this.pdf.create({
      title: 'Student Transaction Receipt',
      metadata: {
        'Student ID': transaction.student_id,
        'Group ID': transaction.group_id,
        'Academic year ID': transaction.academic_year_id,
      },
      sections: [{
        columns: [
          { key: 'billing_month', label: 'Month', weight: 1 },
          { key: 'payment_date', label: 'Payment date', weight: 1.3 },
          { key: 'payment_status_id', label: 'Status ID', weight: 0.9 },
          { key: 'amount', label: 'Amount', weight: 0.8, align: 'right' },
          { key: 'discounted', label: 'Discount', weight: 0.8, align: 'right' },
          { key: 'paid', label: 'Paid', weight: 0.8, align: 'right' },
          { key: 'remain', label: 'Remain', weight: 0.8, align: 'right' },
        ],
        rows: transaction.transactions,
        totals: {
          Amount: transaction.total_amount,
          Discount: transaction.total_discounted,
          Paid: transaction.total_paid,
          Remain: transaction.total_remain,
        },
      }],
    });
    return pdfResponse(
      buffer,
      `student-transaction-${transaction.student_id}-${transaction.group_id}.pdf`,
    );
  }

  @Post()
  @AuthorizationCell('financials.student-transactions', 'create')
  create(@Req() request: Request, @Body() body: CreateStudentTransactionDto) {
    return this.studentTransactions.create(
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Put(':groupId/:studentId')
  @AuthorizationCell('financials.student-transactions', 'update')
  update(@Req() request: Request, @Param() params: StudentTransactionUpdateParamsDto, @Body() body: UpdateStudentTransactionDto) {
    return this.studentTransactions.update(
      params.groupId,
      params.studentId,
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Delete(':groupId/:studentId/:academicYearId')
  @HttpCode(204)
  @AuthorizationCell('financials.student-transactions', 'delete')
  async remove(@Req() request: Request, @Param() params: StudentTransactionDeleteParamsDto): Promise<void> {
    await this.studentTransactions.remove(
      params.groupId,
      params.studentId,
      params.academicYearId,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }
}
