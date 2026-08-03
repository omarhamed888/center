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
  CreateStudentGroupDto,
  StudentGroupIdParamDto,
  UpdateStudentGroupDto,
} from './dto/student-group.dto';
import { StudentGroupsService } from './student-groups.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('groups/student-groups')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudentGroupsController {
  constructor(private readonly studentGroups: StudentGroupsService) {}

  @Get()
  @AuthorizationCell('groups.student-groups', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.studentGroups.list(query);
  }

  @Get(':id')
  @AuthorizationCell('groups.student-groups', 'view')
  show(@Param() params: StudentGroupIdParamDto) {
    return this.studentGroups.show(params.id);
  }

  @Post()
  @AuthorizationCell('groups.student-groups', 'create')
  create(@Body() body: CreateStudentGroupDto) {
    return this.studentGroups.create(body);
  }

  @Put(':id')
  @AuthorizationCell('groups.student-groups', 'update')
  update(@Param() params: StudentGroupIdParamDto, @Body() body: UpdateStudentGroupDto) {
    return this.studentGroups.update(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('groups.student-groups', 'delete')
  async remove(@Param() params: StudentGroupIdParamDto): Promise<void> {
    await this.studentGroups.remove(params.id);
  }
}
