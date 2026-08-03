import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { TrackFinancialsQueryDto } from './dto/track-financials.dto';
import { TrackFinancialsService } from './track-financials.service';

@Controller('reports/track-financials')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class TrackFinancialsController {
  constructor(private readonly trackFinancials: TrackFinancialsService) {}

  @Get()
  @AuthorizationCell('reports.track-financials', 'view')
  list(@Query() query: TrackFinancialsQueryDto) {
    return this.trackFinancials.list(query);
  }
}
