import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { ExamGradeTestIdParamDto, UpsertExamGradesDto } from './dto/exam-grade.dto';
import { ExamGradesService } from './exam-grades.service';

@Controller('exams/exam-grades')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class ExamGradesController {
  constructor(private readonly examGrades: ExamGradesService) {}

  @Get()
  @AuthorizationCell('exams.exam-grades', 'view')
  list() {
    return this.examGrades.list();
  }

  @Get(':testId')
  @AuthorizationCell('exams.exam-grades', 'view')
  show(@Param() params: ExamGradeTestIdParamDto) {
    return this.examGrades.show(params.testId);
  }

  @Put(':testId')
  @AuthorizationCell('exams.exam-grades', 'update')
  upsert(@Param() params: ExamGradeTestIdParamDto, @Body() body: UpsertExamGradesDto) {
    return this.examGrades.upsert(params.testId, body);
  }
}
