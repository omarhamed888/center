import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
  Query,
} from '@nestjs/common';
import type { AuthenticatedSession } from '../../auth/auth.service';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  ChangeTeacherActiveDto,
  CreateTeacherDto,
  TeacherIdParamDto,
  UpdateTeacherDto,
} from './dto/teacher.dto';
import { TeachersService } from './teachers.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

type AuthedRequest = { authSession?: AuthenticatedSession };

@Controller('people/teachers')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class TeachersController {
  constructor(private readonly teachers: TeachersService) {}

  @Get()
  @AuthorizationCell('people.teachers', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.teachers.list(query);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('people.teachers', 'update')
  changeActive(@Body() body: ChangeTeacherActiveDto, @Req() req: AuthedRequest) {
    return this.teachers.changeActive(body.id, body.value, req.authSession);
  }

  @Get('options/roles')
  @AuthorizationCell('people.teachers', 'view')
  roleOptions() {
    return this.teachers.listRoleOptions();
  }

  @Get(':id')
  @AuthorizationCell('people.teachers', 'view')
  show(@Param() params: TeacherIdParamDto) {
    return this.teachers.show(params.id);
  }

  @Post()
  @AuthorizationCell('people.teachers', 'create')
  create(@Body() body: CreateTeacherDto) {
    return this.teachers.create(body);
  }

  @Put(':id')
  @AuthorizationCell('people.teachers', 'update')
  update(@Param() params: TeacherIdParamDto, @Body() body: UpdateTeacherDto) {
    return this.teachers.update(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('people.teachers', 'delete')
  async remove(@Param() params: TeacherIdParamDto, @Req() req: AuthedRequest): Promise<void> {
    await this.teachers.remove(params.id, req.authSession);
  }
}
