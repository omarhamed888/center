import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { StudentsGradesQueryDto } from './dto/students-grades.dto';
import { StudentsGradesService } from './students-grades.service';

@Controller('reports/students-grades')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudentsGradesController {
  constructor(private readonly studentsGrades: StudentsGradesService) {}

  @Get()
  @AuthorizationCell('reports.students-grades', 'view')
  list(@Query() query: StudentsGradesQueryDto) {
    return this.studentsGrades.list(query);
  }
}
