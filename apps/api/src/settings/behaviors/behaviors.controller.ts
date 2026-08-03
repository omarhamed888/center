import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { BehaviorsService } from './behaviors.service';
import {
  BehaviorIdParamDto,
  ChangeBehaviorActiveDto,
  CreateBehaviorDto,
  UpdateBehaviorDto,
} from './dto/behavior.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/behaviors')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class BehaviorsController {
  constructor(private readonly behaviors: BehaviorsService) {}

  @Get()
  @AuthorizationCell('settings.behaviors', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.behaviors.list(query);
  }

  @Post()
  @AuthorizationCell('settings.behaviors', 'create')
  create(@Body() body: CreateBehaviorDto) {
    return this.behaviors.create(body.name, body.color);
  }

  @Put(':id')
  @AuthorizationCell('settings.behaviors', 'update')
  update(@Param() params: BehaviorIdParamDto, @Body() body: UpdateBehaviorDto) {
    return this.behaviors.update(params.id, body.locale, body.name, body.color);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.behaviors', 'delete')
  async remove(@Param() params: BehaviorIdParamDto): Promise<void> {
    await this.behaviors.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.behaviors', 'update')
  changeActive(@Body() body: ChangeBehaviorActiveDto) {
    return this.behaviors.changeActive(body.id, body.value);
  }
}
