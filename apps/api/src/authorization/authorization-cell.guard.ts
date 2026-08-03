import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedSession } from '../auth/auth.service';
import { AUTHORIZATION_CELL_KEY, type AuthorizationCellRequirement } from './authorization-cell.decorator';
import { AuthorizationKernelService } from './authorization-kernel.service';

type AuthorizationRequest = {
  authSession?: AuthenticatedSession;
};

@Injectable()
export class AuthorizationCellGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly kernel: AuthorizationKernelService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride<AuthorizationCellRequirement | undefined>(
      AUTHORIZATION_CELL_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requirement) throw new ServiceUnavailableException('Authorization service unavailable.');

    const request = context.switchToHttp().getRequest<AuthorizationRequest>();
    const session = request.authSession;
    if (!session) throw new ServiceUnavailableException('Authorization service unavailable.');

    try {
      const decision = await this.kernel.resolve(
        session.principalType,
        session.principalId,
        requirement.resourceKey,
        requirement.actionKey,
      );
      if (decision.reason === 'invalid_input') {
        throw new ServiceUnavailableException('Authorization service unavailable.');
      }
      if (!decision.allowed) throw new ForbiddenException('Forbidden.');
      return true;
    } catch (error) {
      if (error instanceof ForbiddenException || error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }
}
