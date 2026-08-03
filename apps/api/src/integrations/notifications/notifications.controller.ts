import { Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedSession } from '../../auth/auth.service';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import { NotificationIdParamDto, NotificationsQueryDto } from './dto/notification.dto';
import { NotificationsService } from './notifications.service';

type AuthedRequest = { authSession?: AuthenticatedSession };

@Controller('integrations/notifications')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @AuthorizationCell('integrations.notifications', 'view')
  list(@Query() query: NotificationsQueryDto, @Req() req: AuthedRequest) {
    return this.notifications.list(this.requiredSession(req), query);
  }

  @Post(':id/mark-as-seen')
  @AuthorizationCell('integrations.notifications', 'update')
  markAsSeen(@Param() params: NotificationIdParamDto, @Req() req: AuthedRequest) {
    return this.notifications.markAsSeen(params.id, this.requiredSession(req));
  }

  private requiredSession(req: AuthedRequest): AuthenticatedSession {
    if (!req.authSession) throw new Error('Missing auth session.');
    return req.authSession;
  }
}
