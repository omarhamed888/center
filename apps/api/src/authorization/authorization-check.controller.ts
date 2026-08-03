import { Body, Controller, Post, Req, Res, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import type { AuthenticatedSession } from '../auth/auth.service';
import { AuthorizationKernelService } from './authorization-kernel.service';
import { AuthorizationCheckDto } from './dto/authorization-check.dto';

type AuthorizationRequest = Request & { authSession?: AuthenticatedSession };

@Controller('authorization')
export class AuthorizationCheckController {
  constructor(private readonly kernel: AuthorizationKernelService) {}

  @Post('check')
  @UseGuards(AuthSessionGuard)
  async check(
    @Body() dto: AuthorizationCheckDto,
    @Req() request: AuthorizationRequest,
    @Res() response: Response,
  ): Promise<Response> {
    const session = request.authSession;
    if (!session) throw new ServiceUnavailableException('Authorization service unavailable.');

    try {
      const decision = await this.kernel.resolve(
        session.principalType,
        session.principalId,
        dto.resourceKey,
        dto.actionKey,
      );
      if (decision.reason === 'invalid_input') {
        throw new ServiceUnavailableException('Authorization service unavailable.');
      }

      return response.status(decision.allowed ? 200 : 403).json({ allowed: decision.allowed });
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }
}
