import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { PaymentStatusesService } from './payment-statuses.service';
import {
  ChangePaymentStatusActiveDto,
  CreatePaymentStatusDto,
  PaymentStatusIdParamDto,
  UpdatePaymentStatusDto,
} from './dto/payment-status.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/payment-statuses')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class PaymentStatusesController {
  constructor(private readonly paymentStatuses: PaymentStatusesService) {}

  @Get()
  @AuthorizationCell('settings.payment-statuses', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.paymentStatuses.list(query);
  }

  @Post()
  @AuthorizationCell('settings.payment-statuses', 'create')
  create(@Body() body: CreatePaymentStatusDto) {
    return this.paymentStatuses.create(body.name, body.color);
  }

  @Put(':id')
  @AuthorizationCell('settings.payment-statuses', 'update')
  update(@Param() params: PaymentStatusIdParamDto, @Body() body: UpdatePaymentStatusDto) {
    return this.paymentStatuses.update(params.id, body.locale, body.name, body.color);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.payment-statuses', 'delete')
  async remove(@Param() params: PaymentStatusIdParamDto): Promise<void> {
    await this.paymentStatuses.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.payment-statuses', 'update')
  changeActive(@Body() body: ChangePaymentStatusActiveDto) {
    return this.paymentStatuses.changeActive(body.id, body.value);
  }
}
