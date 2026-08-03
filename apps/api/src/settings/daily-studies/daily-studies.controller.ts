import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { DailyStudiesService } from './daily-studies.service';
import {
  ChangeDailyStudyActiveDto,
  CreateDailyStudyDto,
  DailyStudyIdParamDto,
  UpdateDailyStudyDto,
} from './dto/daily-study.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/daily-studies')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class DailyStudiesController {
  constructor(private readonly dailyStudies: DailyStudiesService) {}

  @Get()
  @AuthorizationCell('settings.daily-studies', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.dailyStudies.list(query);
  }

  @Post()
  @AuthorizationCell('settings.daily-studies', 'create')
  create(@Body() body: CreateDailyStudyDto) {
    return this.dailyStudies.create(body.name, body.color);
  }

  @Put(':id')
  @AuthorizationCell('settings.daily-studies', 'update')
  update(@Param() params: DailyStudyIdParamDto, @Body() body: UpdateDailyStudyDto) {
    return this.dailyStudies.update(params.id, body.locale, body.name, body.color);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.daily-studies', 'delete')
  async remove(@Param() params: DailyStudyIdParamDto): Promise<void> {
    await this.dailyStudies.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.daily-studies', 'update')
  changeActive(@Body() body: ChangeDailyStudyActiveDto) {
    return this.dailyStudies.changeActive(body.id, body.value);
  }
}
