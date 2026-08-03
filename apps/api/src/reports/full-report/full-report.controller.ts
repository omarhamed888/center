import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { FullReportQueryDto } from './dto/full-report.dto';
import { FullReportService } from './full-report.service';

@Controller('reports/full-report')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class FullReportController {
  constructor(private readonly fullReport: FullReportService) {}

  @Get()
  @AuthorizationCell('reports.full-report', 'view')
  list(@Query() query: FullReportQueryDto) {
    return this.fullReport.list(query);
  }
}
