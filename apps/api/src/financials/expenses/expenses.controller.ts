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
  Query,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  CreateExpenseDto,
  CreateExpenseTypeOptionDto,
  ExpenseIdParamDto,
  UpdateExpenseDto,
} from './dto/expense.dto';
import { ExpensesService } from './expenses.service';
import { requiredOperationalAuditContext, type OperationalAuditRequest } from '../../operational-audit/operational-audit.context';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('financials/expenses')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @AuthorizationCell('financials.expenses', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.expenses.list(query);
  }

  @Get('options/types')
  @AuthorizationCell('financials.expenses', 'view')
  typeOptions() {
    return this.expenses.listExpenseTypeOptions();
  }

  @Post('options/types')
  @AuthorizationCell('financials.expenses', 'create')
  createTypeOption(@Body() body: CreateExpenseTypeOptionDto) {
    return this.expenses.createExpenseTypeOption(body.name);
  }

  @Get(':id')
  @AuthorizationCell('financials.expenses', 'view')
  show(@Param() params: ExpenseIdParamDto) {
    return this.expenses.show(params.id);
  }

  @Post()
  @AuthorizationCell('financials.expenses', 'create')
  create(@Req() request: Request, @Body() body: CreateExpenseDto) {
    return this.expenses.create(body, requiredOperationalAuditContext(request as OperationalAuditRequest));
  }

  @Put(':id')
  @AuthorizationCell('financials.expenses', 'update')
  update(@Req() request: Request, @Param() params: ExpenseIdParamDto, @Body() body: UpdateExpenseDto) {
    return this.expenses.update(
      params.id,
      body,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('financials.expenses', 'delete')
  async remove(@Req() request: Request, @Param() params: ExpenseIdParamDto): Promise<void> {
    await this.expenses.remove(
      params.id,
      requiredOperationalAuditContext(request as OperationalAuditRequest),
    );
  }
}
