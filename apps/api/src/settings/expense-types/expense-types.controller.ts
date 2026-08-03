import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { ExpenseTypesService } from './expense-types.service';
import {
  ChangeExpenseTypeActiveDto,
  CreateExpenseTypeDto,
  ExpenseTypeIdParamDto,
  UpdateExpenseTypeDto,
} from './dto/expense-type.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/expense-types')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ExpenseTypesController {
  constructor(private readonly expenseTypes: ExpenseTypesService) {}

  @Get()
  @AuthorizationCell('settings.expense-types', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.expenseTypes.list(query);
  }

  @Post()
  @AuthorizationCell('settings.expense-types', 'create')
  create(@Body() body: CreateExpenseTypeDto) {
    return this.expenseTypes.create(body.name);
  }

  @Put(':id')
  @AuthorizationCell('settings.expense-types', 'update')
  update(@Param() params: ExpenseTypeIdParamDto, @Body() body: UpdateExpenseTypeDto) {
    return this.expenseTypes.update(params.id, body.locale, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.expense-types', 'delete')
  async remove(@Param() params: ExpenseTypeIdParamDto): Promise<void> {
    await this.expenseTypes.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.expense-types', 'update')
  changeActive(@Body() body: ChangeExpenseTypeActiveDto) {
    return this.expenseTypes.changeActive(body.id, body.value);
  }
}
