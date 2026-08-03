import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { ClassroomsService } from './classrooms.service';
import {
  ChangeClassroomActiveDto,
  ClassroomIdParamDto,
  CreateClassroomDto,
  UpdateClassroomDto,
} from './dto/classroom.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/classrooms')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ClassroomsController {
  constructor(private readonly classrooms: ClassroomsService) {}

  @Get()
  @AuthorizationCell('settings.classrooms', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.classrooms.list(query);
  }

  @Post()
  @AuthorizationCell('settings.classrooms', 'create')
  create(@Body() body: CreateClassroomDto) {
    return this.classrooms.create(body.name);
  }

  @Put(':id')
  @AuthorizationCell('settings.classrooms', 'update')
  update(@Param() params: ClassroomIdParamDto, @Body() body: UpdateClassroomDto) {
    return this.classrooms.update(params.id, body.locale, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.classrooms', 'delete')
  async remove(@Param() params: ClassroomIdParamDto): Promise<void> {
    await this.classrooms.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.classrooms', 'update')
  changeActive(@Body() body: ChangeClassroomActiveDto) {
    return this.classrooms.changeActive(body.id, body.value);
  }
}
