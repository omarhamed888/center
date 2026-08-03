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
  ChangeGroupActiveDto,
  CreateGroupDto,
  GroupIdParamDto,
  UpdateGroupDto,
} from './dto/group.dto';
import { GroupsService } from './groups.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('groups/groups')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  @AuthorizationCell('groups.groups', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.groups.list(query);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('groups.groups', 'update')
  changeActive(@Body() body: ChangeGroupActiveDto) {
    return this.groups.changeActive(body.id, body.value);
  }

  @Get(':id')
  @AuthorizationCell('groups.groups', 'view')
  show(@Param() params: GroupIdParamDto) {
    return this.groups.show(params.id);
  }

  @Post()
  @AuthorizationCell('groups.groups', 'create')
  create(@Body() body: CreateGroupDto) {
    return this.groups.create(body);
  }

  @Put(':id')
  @AuthorizationCell('groups.groups', 'update')
  update(@Param() params: GroupIdParamDto, @Body() body: UpdateGroupDto) {
    return this.groups.update(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('groups.groups', 'delete')
  async remove(@Param() params: GroupIdParamDto): Promise<void> {
    await this.groups.remove(params.id);
  }
}
