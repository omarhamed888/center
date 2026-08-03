import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { StudyClassesService } from './study-classes.service';
import {
  ChangeStudyClassActiveDto,
  CreateStudyClassDto,
  StudyClassIdParamDto,
  UpdateStudyClassDto,
} from './dto/study-class.dto';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/study-classes')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudyClassesController {
  constructor(private readonly studyClasses: StudyClassesService) {}

  @Get()
  @AuthorizationCell('settings.study-classes', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.studyClasses.list(query);
  }

  @Post()
  @AuthorizationCell('settings.study-classes', 'create')
  create(@Body() body: CreateStudyClassDto) {
    return this.studyClasses.create(body.name);
  }

  @Put(':id')
  @AuthorizationCell('settings.study-classes', 'update')
  update(@Param() params: StudyClassIdParamDto, @Body() body: UpdateStudyClassDto) {
    return this.studyClasses.update(params.id, body.locale, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.study-classes', 'delete')
  async remove(@Param() params: StudyClassIdParamDto): Promise<void> {
    await this.studyClasses.remove(params.id);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('settings.study-classes', 'update')
  changeActive(@Body() body: ChangeStudyClassActiveDto) {
    return this.studyClasses.changeActive(body.id, body.value);
  }
}
