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
  CreateGroupTransactionDto,
  GroupTransactionIdParamDto,
  UpdateGroupTransactionDto,
} from './dto/group-transaction.dto';
import { GroupTransactionsService } from './group-transactions.service';
import { requiredOperationalAuditContext, type OperationalAuditRequest } from '../../operational-audit/operational-audit.context';

@Controller('financials/group-transactions')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class GroupTransactionsController {
  constructor(private readonly groupTransactions: GroupTransactionsService) {}

  @Get()
  @AuthorizationCell('financials.group-transactions', 'view')
  list() {
    return this.groupTransactions.list();
  }

  @Get(':id')
  @AuthorizationCell('financials.group-transactions', 'view')
  show(@Param() params: GroupTransactionIdParamDto) {
    return this.groupTransactions.show(params.id);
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
