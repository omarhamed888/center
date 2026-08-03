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
  Query,
} from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  CreateGroupScheduleDto,
  GroupScheduleParamsDto,
  UpdateGroupScheduleDto,
} from './dto/group-schedule.dto';
import { GroupSchedulesService } from './group-schedules.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('groups/group-schedules')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class GroupSchedulesController {
  constructor(private readonly groupSchedules: GroupSchedulesService) {}

  @Get()
  @AuthorizationCell('groups.group-schedules', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.groupSchedules.list(query);
  }

  @Get(':groupId/:subjectId')
  @AuthorizationCell('groups.group-schedules', 'view')
  show(@Param() params: GroupScheduleParamsDto) {
    return this.groupSchedules.show(params.groupId, params.subjectId);
  }

  @Post()
  @AuthorizationCell('groups.group-schedules', 'create')
  create(@Body() body: CreateGroupScheduleDto) {
    return this.groupSchedules.create(body);
  }

  @Put(':groupId/:subjectId')
  @AuthorizationCell('groups.group-schedules', 'update')
  update(@Param() params: GroupScheduleParamsDto, @Body() body: UpdateGroupScheduleDto) {
    return this.groupSchedules.update(params.groupId, params.subjectId, body);
  }

  @Delete(':groupId/:subjectId')
  @HttpCode(204)
  @AuthorizationCell('groups.group-schedules', 'delete')
  async remove(@Param() params: GroupScheduleParamsDto): Promise<void> {
    await this.groupSchedules.remove(params.groupId, params.subjectId);
  }
}
