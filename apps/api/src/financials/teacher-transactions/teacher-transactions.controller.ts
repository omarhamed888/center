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
  UseGuards,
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

@Controller('financials/teacher-transactions')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class TeacherTransactionsController {
  constructor(private readonly teacherTransactions: TeacherTransactionsService) {}

  @Get()
  @AuthorizationCell('financials.teacher-transactions', 'view')
  list() {
    return this.teacherTransactions.list();
  }

  @Get(':id')
  @AuthorizationCell('financials.teacher-transactions', 'view')
  show(@Param() params: TeacherTransactionIdParamDto) {
    return this.teacherTransactions.show(params.id);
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
