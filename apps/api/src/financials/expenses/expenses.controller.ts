import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  CreateExpenseDto,
  ExpenseIdParamDto,
  UpdateExpenseDto,
} from './dto/expense.dto';
import { ExpensesService } from './expenses.service';

@Controller('financials/expenses')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @AuthorizationCell('financials.expenses', 'view')
  list() {
    return this.expenses.list();
  }

  @Get(':id')
  @AuthorizationCell('financials.expenses', 'view')
  show(@Param() params: ExpenseIdParamDto) {
    return this.expenses.show(params.id);
  }

  @Post()
  @AuthorizationCell('financials.expenses', 'create')
  create(@Body() body: CreateExpenseDto) {
    return this.expenses.create(body);
  }

  @Put(':id')
  @AuthorizationCell('financials.expenses', 'update')
  update(@Param() params: ExpenseIdParamDto, @Body() body: UpdateExpenseDto) {
    return this.expenses.update(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('financials.expenses', 'delete')
  async remove(@Param() params: ExpenseIdParamDto): Promise<void> {
    await this.expenses.remove(params.id);
  }
}
