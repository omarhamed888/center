import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { DailyFollowUpQueryDto } from './dto/daily-follow-up.dto';
import { DailyFollowUpReportService } from './daily-follow-up.service';

@Controller('reports/daily-follow-up')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class DailyFollowUpReportController {
  constructor(private readonly dailyFollowUp: DailyFollowUpReportService) {}

  @Get()
  @AuthorizationCell('reports.daily-follow-up', 'view')
  list(@Query() query: DailyFollowUpQueryDto) {
    return this.dailyFollowUp.list(query);
  }
}
