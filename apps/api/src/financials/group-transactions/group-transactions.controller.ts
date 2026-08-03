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
  CreateGroupTransactionDto,
  GroupTransactionIdParamDto,
  UpdateGroupTransactionDto,
} from './dto/group-transaction.dto';
import { GroupTransactionsService } from './group-transactions.service';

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
  create(@Body() body: CreateGroupTransactionDto) {
    return this.groupTransactions.create(body);
  }

  @Put(':id')
  @AuthorizationCell('financials.group-transactions', 'update')
  update(@Param() params: GroupTransactionIdParamDto, @Body() body: UpdateGroupTransactionDto) {
    return this.groupTransactions.update(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('financials.group-transactions', 'delete')
  async remove(@Param() params: GroupTransactionIdParamDto): Promise<void> {
    await this.groupTransactions.remove(params.id);
  }
}
