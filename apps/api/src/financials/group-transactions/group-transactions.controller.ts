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
  CreateGroupTransactionDto,
  GroupTransactionIdParamDto,
  UpdateGroupTransactionDto,
} from './dto/group-transaction.dto';
import { GroupTransactionsService } from './group-transactions.service';
import { requiredOperationalAuditContext, type OperationalAuditRequest } from '../../operational-audit/operational-audit.context';
import { PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('financials/group-transactions')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class GroupTransactionsController {
  constructor(
    private readonly groupTransactions: GroupTransactionsService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('financials.group-transactions', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.groupTransactions.list(query);
  }

  @Get(':id')
  @AuthorizationCell('financials.group-transactions', 'view')
  show(@Param() params: GroupTransactionIdParamDto) {
    return this.groupTransactions.show(params.id);
  }

  @Get(':id/pdf')
  @AuthorizationCell('financials.group-transactions', 'view')
  async print(@Param() params: GroupTransactionIdParamDto): Promise<StreamableFile> {
    const transaction = await this.groupTransactions.show(params.id);
    const buffer = await this.pdf.create({
      title: 'Group Transaction Receipt',
      metadata: {
        Transaction: transaction.id,
        Group: transaction.group_name,
        Month: transaction.billing_month,
        'Academic year': transaction.academic_year_name,
      },
      sections: [{
        columns: [
          { key: 'student_id', label: 'Student ID', weight: 1 },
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
    return pdfResponse(buffer, `group-transaction-${transaction.id}.pdf`);
  }

  @Post()
  @AuthorizationCell('financials.group-transactions', 'create')
  create(@Req() request: Request, @Body() body: CreateGroupTransactionDto) {
    return this.groupTransactions.create(
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Put(':id')
  @AuthorizationCell('financials.group-transactions', 'update')
  update(@Req() request: Request, @Param() params: GroupTransactionIdParamDto, @Body() body: UpdateGroupTransactionDto) {
    return this.groupTransactions.update(
      params.id,
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('financials.group-transactions', 'delete')
  async remove(@Req() request: Request, @Param() params: GroupTransactionIdParamDto): Promise<void> {
    await this.groupTransactions.remove(
      params.id,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }
}
