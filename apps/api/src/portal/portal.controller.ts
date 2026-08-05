import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedSession } from '../auth/auth.service';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { PortalService } from './portal.service';

type AuthedRequest = { authSession?: AuthenticatedSession };

/** Thin self-scoped portal surfaces — AuthSessionGuard only (no new authz cells). */
@Controller('portal')
@UseGuards(AuthSessionGuard)
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  @Get('me')
  me(@Req() req: AuthedRequest) {
    return this.portal.me(this.requiredSession(req));
  }

  @Get('teacher/summary')
  teacherSummary(@Req() req: AuthedRequest) {
    return this.portal.teacherSummary(this.requiredSession(req));
  }

  @Get('student/summary')
  studentSummary(@Req() req: AuthedRequest) {
    return this.portal.studentSummary(this.requiredSession(req));
  }

  private requiredSession(req: AuthedRequest): AuthenticatedSession {
    if (!req.authSession) throw new Error('Missing auth session.');
    return req.authSession;
  }
}
