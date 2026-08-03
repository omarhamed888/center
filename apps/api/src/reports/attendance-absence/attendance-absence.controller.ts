import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { AttendanceAbsenceQueryDto } from './dto/attendance-absence.dto';
import { AttendanceAbsenceService } from './attendance-absence.service';

@Controller('reports/attendance-absence')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class AttendanceAbsenceController {
  constructor(private readonly attendanceAbsence: AttendanceAbsenceService) {}

  @Get()
  @AuthorizationCell('reports.attendance-absence', 'view')
  list(@Query() query: AttendanceAbsenceQueryDto) {
    return this.attendanceAbsence.list(query);
  }
}
