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
  CreateGroupSessionDto,
  GroupSessionIdParamDto,
  UpdateDailyFollowUpDto,
  UpdateGroupSessionDto,
  UpdateStudentAttendanceDto,
} from './dto/group-session.dto';
import { GroupSessionsService } from './group-sessions.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('groups/group-sessions')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class GroupSessionsController {
  constructor(private readonly groupSessions: GroupSessionsService) {}

  @Get()
  @AuthorizationCell('groups.group-sessions', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.groupSessions.list(query);
  }

  @Get(':id/daily-follow-up')
  @AuthorizationCell('groups.group-sessions', 'attendance')
  dailyFollowUp(@Param() params: GroupSessionIdParamDto) {
    return this.groupSessions.getDailyFollowUp(params.id);
  }

  @Get(':id')
  @AuthorizationCell('groups.group-sessions', 'view')
  show(@Param() params: GroupSessionIdParamDto) {
    return this.groupSessions.show(params.id);
  }

  @Post()
  @AuthorizationCell('groups.group-sessions', 'create')
  create(@Body() body: CreateGroupSessionDto) {
    return this.groupSessions.create(body);
  }

  @Put(':id/attendance')
  @AuthorizationCell('groups.group-sessions', 'attendance')
  updateAttendance(
    @Param() params: GroupSessionIdParamDto,
    @Body() body: UpdateStudentAttendanceDto,
  ) {
    return this.groupSessions.updateAttendance(params.id, body);
  }

  @Put(':id/daily-follow-up')
  @AuthorizationCell('groups.group-sessions', 'attendance')
  updateDailyFollowUp(
    @Param() params: GroupSessionIdParamDto,
    @Body() body: UpdateDailyFollowUpDto,
  ) {
    return this.groupSessions.updateDailyFollowUp(params.id, body);
  }

  @Put(':id')
  @AuthorizationCell('groups.group-sessions', 'update')
  update(@Param() params: GroupSessionIdParamDto, @Body() body: UpdateGroupSessionDto) {
    return this.groupSessions.update(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('groups.group-sessions', 'delete')
  async remove(@Param() params: GroupSessionIdParamDto): Promise<void> {
    await this.groupSessions.remove(params.id);
  }
}
