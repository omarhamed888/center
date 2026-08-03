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
  CreateTeacherTransactionDto,
  TeacherTransactionIdParamDto,
  UpdateTeacherTransactionDto,
} from './dto/teacher-transaction.dto';
import { TeacherTransactionsService } from './teacher-transactions.service';
import { requiredOperationalAuditContext, type OperationalAuditRequest } from '../../operational-audit/operational-audit.context';
import { PdfDocumentService } from '../../pdf/pdf-document.service';
import { pdfResponse } from '../../pdf/pdf-response';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('financials/teacher-transactions')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class TeacherTransactionsController {
  constructor(
    private readonly teacherTransactions: TeacherTransactionsService,
    private readonly pdf: PdfDocumentService,
  ) {}

  @Get()
  @AuthorizationCell('financials.teacher-transactions', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.teacherTransactions.list(query);
  }

  @Get(':id')
  @AuthorizationCell('financials.teacher-transactions', 'view')
  show(@Param() params: TeacherTransactionIdParamDto) {
    return this.teacherTransactions.show(params.id);
  }

  @Get(':id/pdf')
  @AuthorizationCell('financials.teacher-transactions', 'view')
  async print(@Param() params: TeacherTransactionIdParamDto): Promise<StreamableFile> {
    const transaction = await this.teacherTransactions.show(params.id);
    const buffer = await this.pdf.create({
      title: 'Teacher Transaction Receipt',
      metadata: {
        Transaction: transaction.id,
        Month: transaction.billing_month,
        'Academic year': transaction.academic_year_name,
      },
      sections: [{
        columns: [
          { key: 'teacher_id', label: 'Teacher ID', weight: 1 },
          { key: 'group_id', label: 'Group ID', weight: 0.9 },
          { key: 'subject_id', label: 'Subject ID', weight: 0.9 },
          { key: 'payment_type', label: 'Payment type', weight: 1 },
          { key: 'amount', label: 'Amount', weight: 0.8, align: 'right' },
          { key: 'discounted', label: 'Discount', weight: 0.8, align: 'right' },
          { key: 'bonus', label: 'Bonus', weight: 0.8, align: 'right' },
          { key: 'paid', label: 'Paid', weight: 0.8, align: 'right' },
          { key: 'total', label: 'Total', weight: 0.8, align: 'right' },
        ],
        rows: transaction.transactions,
        totals: {
          Amount: transaction.total_amount,
          Discount: transaction.total_discounted,
          Bonus: transaction.total_bonus,
          Paid: transaction.total_paid,
          Total: transaction.total_total,
        },
      }],
    });
    return pdfResponse(buffer, `teacher-transaction-${transaction.id}.pdf`);
  }

  @Post()
  @AuthorizationCell('financials.teacher-transactions', 'create')
  create(@Req() request: Request, @Body() body: CreateTeacherTransactionDto) {
    return this.teacherTransactions.create(
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Put(':id')
  @AuthorizationCell('financials.teacher-transactions', 'update')
  update(@Req() request: Request, @Param() params: TeacherTransactionIdParamDto, @Body() body: UpdateTeacherTransactionDto) {
    return this.teacherTransactions.update(
      params.id,
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('financials.teacher-transactions', 'delete')
  async remove(@Req() request: Request, @Param() params: TeacherTransactionIdParamDto): Promise<void> {
    await this.teacherTransactions.remove(
      params.id,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }
}
