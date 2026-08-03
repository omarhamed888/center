import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  HttpCode,
  NotFoundException,
  Post,
  Req,
  ServiceUnavailableException,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import type { AuthenticatedSession } from '../auth/auth.service';
import type { PrincipalType } from './domain/authorization.types';
import { AuthorizationCell } from './authorization-cell.decorator';
import { AuthorizationCellGuard } from './authorization-cell.guard';
import {
  AuthorizationMutationError,
  AuthorizationTransactionService,
} from './mutation/authorization-transaction.service';
import {
  ChangePrimaryJobTitleDto,
  RevokeAssignmentDto,
  SetRoleDecisionDto,
  SuspendPrincipalDto,
} from './dto/authorization-admin-mutation.dto';

type AuthorizationRequest = Request & { authSession?: AuthenticatedSession };
type ActorRef = { principalType: PrincipalType; principalId: string };

@Controller('authorization/commands')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class AuthorizationAdminMutationController {
  constructor(private readonly transactions: AuthorizationTransactionService) {}

  @Post('change-primary-job-title')
  @HttpCode(204)
  @AuthorizationCell('authorization.job_titles', 'assign')
  async changePrimaryJobTitle(@Body() body: ChangePrimaryJobTitleDto, @Req() request: AuthorizationRequest): Promise<void> {
    const actor = this.actor(request);
    await this.run(() => this.transactions.changePrimaryJobTitle({
      actor,
      subject: { principalType: body.subjectPrincipalType, principalId: body.subjectPrincipalId },
      newJobTitleId: body.newJobTitleId,
      expectedGlobalVersion: body.expectedGlobalVersion,
      expectedPrincipalVersion: body.expectedPrincipalVersion,
      reasonCode: body.reasonCode,
      ...this.optionalRequestId(body.requestId),
    }));
  }

  @Post('set-role-decision')
  @HttpCode(204)
  @AuthorizationCell('authorization.roles', 'update')
  async setRoleDecision(@Body() body: SetRoleDecisionDto, @Req() request: AuthorizationRequest): Promise<void> {
    const actor = this.actor(request);
    await this.run(() => this.transactions.setRoleDecision({
      actor,
      roleId: body.roleId,
      resourceActionId: body.resourceActionId,
      effect: body.effect,
      expectedGlobalVersion: body.expectedGlobalVersion,
      expectedRoleVersion: body.expectedRoleVersion,
      reasonCode: body.reasonCode,
      ...this.optionalRequestId(body.requestId),
    }));
  }

  @Post('suspend-principal')
  @HttpCode(204)
  @AuthorizationCell('authorization.principals', 'suspend')
  async suspendPrincipal(@Body() body: SuspendPrincipalDto, @Req() request: AuthorizationRequest): Promise<void> {
    const actor = this.actor(request);
    await this.run(() => this.transactions.suspendPrincipal({
      actor,
      subject: { principalType: body.subjectPrincipalType, principalId: body.subjectPrincipalId },
      expectedGlobalVersion: body.expectedGlobalVersion,
      expectedPrincipalVersion: body.expectedPrincipalVersion,
      reasonCode: body.reasonCode,
      ...this.optionalRequestId(body.requestId),
    }));
  }

  @Post('revoke-assignment')
  @HttpCode(204)
  @AuthorizationCell('authorization.assignments', 'revoke')
  async revokeAssignment(@Body() body: RevokeAssignmentDto, @Req() request: AuthorizationRequest): Promise<void> {
    const actor = this.actor(request);
    await this.run(() => this.transactions.revokeAssignment({
      actor,
      subject: { principalType: body.subjectPrincipalType, principalId: body.subjectPrincipalId },
      assignmentId: body.assignmentId,
      expectedGlobalVersion: body.expectedGlobalVersion,
      expectedPrincipalVersion: body.expectedPrincipalVersion,
      reasonCode: body.reasonCode,
      ...this.optionalRequestId(body.requestId),
    }));
  }

  private actor(request: AuthorizationRequest): ActorRef {
    const session = request.authSession;
    if (!session) throw new ServiceUnavailableException('Authorization service unavailable.');
    return { principalType: session.principalType, principalId: session.principalId };
  }

  private optionalRequestId(requestId: string | undefined): { requestId?: string } {
    return typeof requestId === 'string' ? { requestId } : {};
  }

  private async run(operation: () => Promise<void>): Promise<void> {
    try {
      await operation();
    } catch (error) {
      if (error instanceof AuthorizationMutationError) {
        switch (error.code) {
          case 'not_authorized':
          case 'scope_escalation':
          case 'protected_target':
          case 'self_lockout':
          case 'last_super_administrator':
            throw new ForbiddenException('Forbidden.');
          case 'version_conflict':
            throw new ConflictException('Conflict.');
          case 'not_found':
            throw new NotFoundException('Not found.');
          case 'invalid_target':
          case 'invalid_command':
          case 'fanout_limit':
            throw new BadRequestException('Bad request.');
          default:
            throw new ServiceUnavailableException('Authorization service unavailable.');
        }
      }
      throw new ServiceUnavailableException('Authorization service unavailable.');
    }
  }
}
