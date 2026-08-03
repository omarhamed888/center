import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { SchedulesReportQueryDto } from './dto/schedules.dto';
import { SchedulesReportService } from './schedules.service';

@Controller('reports/schedules')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class SchedulesReportController {
  constructor(private readonly schedules: SchedulesReportService) {}

  @Get()
  @AuthorizationCell('reports.schedules', 'view')
  list(@Query() query: SchedulesReportQueryDto) {
    return this.schedules.list(query);
  }
}
