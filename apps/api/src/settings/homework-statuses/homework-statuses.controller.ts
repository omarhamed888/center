import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { HomeworkStatusesService } from './homework-statuses.service';
import {
  ChangeHomeworkStatusActiveDto,
  CreateHomeworkStatusDto,
  HomeworkStatusIdParamDto,
  UpdateHomeworkStatusDto,
} from './dto/homework-status.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/homework-statuses')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class HomeworkStatusesController {
  constructor(private readonly homeworkStatuses: HomeworkStatusesService) {}

  @Get()
  @AuthorizationCell('settings.homework-statuses', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.homeworkStatuses.list(query);
  }

  @Post()
  @AuthorizationCell('settings.homework-statuses', 'create')
  create(@Body() body: CreateHomeworkStatusDto) {
    return this.homeworkStatuses.create(body.name, body.color);
  }

  @Put(':id')
  @AuthorizationCell('settings.homework-statuses', 'update')
  update(@Param() params: HomeworkStatusIdParamDto, @Body() body: UpdateHomeworkStatusDto) {
    return this.homeworkStatuses.update(params.id, body.locale, body.name, body.color);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.homework-statuses', 'delete')
  async remove(@Param() params: HomeworkStatusIdParamDto): Promise<void> {
    await this.homeworkStatuses.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.homework-statuses', 'update')
  changeActive(@Body() body: ChangeHomeworkStatusActiveDto) {
    return this.homeworkStatuses.changeActive(body.id, body.value);
  }
}
