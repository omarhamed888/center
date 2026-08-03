import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards, Query } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  CreateSubjectGradeDto,
  SubjectGradeIdParamDto,
  UpdateSubjectGradeDto,
} from './dto/subject-grade.dto';
import { SubjectGradesService } from './subject-grades.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

@Controller('settings/subject-grades')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class SubjectGradesController {
  constructor(private readonly subjectGrades: SubjectGradesService) {}

  @Get()
  @AuthorizationCell('settings.subject-grades', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.subjectGrades.list(query);
  }

  @Post()
  @AuthorizationCell('settings.subject-grades', 'create')
  create(@Body() body: CreateSubjectGradeDto) {
    return this.subjectGrades.create(body.subject_id, body.final_grade, body.grading_type, body.bands);
  }

  @Put(':id')
  @AuthorizationCell('settings.subject-grades', 'update')
  update(@Param() params: SubjectGradeIdParamDto, @Body() body: UpdateSubjectGradeDto) {
    return this.subjectGrades.update(
      params.id,
      body.subject_id,
      body.final_grade,
      body.grading_type,
      body.bands,
    );
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('settings.subject-grades', 'delete')
  async remove(@Param() params: SubjectGradeIdParamDto): Promise<void> {
    await this.subjectGrades.remove(params.id);
  }
}
