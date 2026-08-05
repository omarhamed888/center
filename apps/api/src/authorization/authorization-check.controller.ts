import { Body, Controller, HttpCode, Post, Req, Res, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import type { AuthenticatedSession } from '../auth/auth.service';
import { AuthorizationKernelService } from './authorization-kernel.service';
import { AuthorizationCheckCellsDto } from './dto/authorization-check-cells.dto';
import { AuthorizationCheckDto } from './dto/authorization-check.dto';

type AuthorizationRequest = Request & { authSession?: AuthenticatedSession };

@Controller('authorization')
export class AuthorizationCheckController {
  constructor(private readonly kernel: AuthorizationKernelService) {}

  /** Fixed Laravel-bridge cell check — do not broaden the DTO contract. */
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

  /**
   * Batch view-cell checks for admin nav gating.
   * Principal only from session; returns 200 with per-cell booleans (never invents cells).
   */
  @Post('check-cells')
  @HttpCode(200)
  @UseGuards(AuthSessionGuard)
  async checkCells(
    @Body() dto: AuthorizationCheckCellsDto,
    @Req() request: AuthorizationRequest,
  ): Promise<{ results: Array<{ resourceKey: string; actionKey: 'view'; allowed: boolean }> }> {
    const session = request.authSession;
    if (!session) throw new ServiceUnavailableException('Authorization service unavailable.');

    const seen = new Set<string>();
    const unique = dto.cells.filter((cell) => {
      const key = `${cell.resourceKey}:${cell.actionKey}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    try {
      const results = [];
      for (const cell of unique) {
        const decision = await this.kernel.resolve(
          session.principalType,
          session.principalId,
          cell.resourceKey,
          cell.actionKey,
        );
        results.push({
          resourceKey: cell.resourceKey,
          actionKey: 'view' as const,
          allowed: decision.reason === 'invalid_input' ? false : decision.allowed,
        });
      }
      return { results };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }
}
