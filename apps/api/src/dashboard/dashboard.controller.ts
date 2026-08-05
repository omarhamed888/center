import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { AuthorizationCell } from '../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../authorization/authorization-cell.guard';
import { DashboardCalendarQueryDto } from './dto/dashboard.dto';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('metrics')
  @AuthorizationCell('authorization.system', 'view')
  metrics() {
    return this.dashboard.metrics();
  }

  @Get('calendar-events')
  @AuthorizationCell('authorization.system', 'view')
  calendarEvents(@Query() query: DashboardCalendarQueryDto) {
    return this.dashboard.calendarEvents(query);
  }
}
