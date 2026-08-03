import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedSession } from '../auth/auth.service';
import type { OperationalAuditContext } from './operational-audit.service';

export type OperationalAuditRequest = Request & { authSession?: AuthenticatedSession };

export function requiredOperationalAuditContext(
  request: OperationalAuditRequest,
): OperationalAuditContext {
  const session = request.authSession;
  if (!session) throw new UnauthorizedException('Authentication required.');
  return {
    principalType: session.principalType,
    principalId: session.principalId,
    path: request.originalUrl || request.path || null,
    ipAddress: request.ip || null,
    userAgent: request.get('user-agent') || null,
  };
}
