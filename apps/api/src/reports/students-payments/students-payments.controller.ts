import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { StudentsPaymentsQueryDto } from './dto/students-payments.dto';
import { StudentsPaymentsService } from './students-payments.service';

@Controller('reports/students-payments')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudentsPaymentsController {
  constructor(private readonly studentsPayments: StudentsPaymentsService) {}

  @Get()
  @AuthorizationCell('reports.students-payments', 'view')
  list(@Query() query: StudentsPaymentsQueryDto) {
    return this.studentsPayments.list(query);
  }
}
