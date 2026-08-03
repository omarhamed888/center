import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { SubjectsService } from './subjects.service';
import {
  ChangeSubjectActiveDto,
  CreateSubjectDto,
  SubjectIdParamDto,
  UpdateSubjectDto,
} from './dto/subject.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/subjects')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class SubjectsController {
  constructor(private readonly subjects: SubjectsService) {}

  @Get()
  @AuthorizationCell('settings.subjects', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.subjects.list(query);
  }

  @Post()
  @AuthorizationCell('settings.subjects', 'create')
  create(@Body() body: CreateSubjectDto) {
    return this.subjects.create(body.name, body.department_id);
  }

  @Put(':id')
  @AuthorizationCell('settings.subjects', 'update')
  update(@Param() params: SubjectIdParamDto, @Body() body: UpdateSubjectDto) {
    return this.subjects.update(params.id, body.locale, body.name, body.department_id);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.subjects', 'delete')
  async remove(@Param() params: SubjectIdParamDto): Promise<void> {
    await this.subjects.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.subjects', 'update')
  changeActive(@Body() body: ChangeSubjectActiveDto) {
    return this.subjects.changeActive(body.id, body.value);
  }
}
