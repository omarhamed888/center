import { ForbiddenException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import type { AuthService } from '../auth/auth.service';
import { AUTHORIZATION_CELL_KEY } from './authorization-cell.decorator';
import { AuthorizationCellGuard } from './authorization-cell.guard';
import type { AuthorizationKernelService } from './authorization-kernel.service';

/**
 * Phase 10 unauthorized / 403 matrix (unit, no DB).
 * Documents fail-closed AuthSessionGuard (401) + AuthorizationCellGuard (403/503)
 * for one representative cell per Nest surface family.
 */
const REPRESENTATIVE_CELLS = [
  { family: 'authorization', resourceKey: 'authorization.catalog', actionKey: 'view' },
  { family: 'settings', resourceKey: 'settings.departments', actionKey: 'view' },
  { family: 'people', resourceKey: 'people.teachers', actionKey: 'view' },
  { family: 'groups', resourceKey: 'groups.groups', actionKey: 'view' },
  { family: 'exams', resourceKey: 'exams.exam-enrollments', actionKey: 'view' },
  { family: 'financials', resourceKey: 'financials.student-transactions', actionKey: 'view' },
  { family: 'reports', resourceKey: 'reports.track-financials', actionKey: 'view' },
  { family: 'integrations', resourceKey: 'integrations.notifications', actionKey: 'view' },
] as const;

const VALID_TOKEN = `${'A'.repeat(43)}`;

function httpContext(headers: Record<string, string | undefined>, authSession?: { principalType: string; principalId: string }) {
  const request: {
    headers: Record<string, string | undefined>;
    authSession?: { principalType: string; principalId: string };
  } = { headers, authSession };
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('Phase 10 unauthorized / cell-guard matrix (unit)', () => {
  describe('AuthSessionGuard → 401 (unauthenticated)', () => {
    it.each(REPRESENTATIVE_CELLS)(
      'rejects missing bearer before $family cell evaluation',
      async ({ family: _family }) => {
        const auth = { authenticate: jest.fn() } as unknown as AuthService;
        await expect(new AuthSessionGuard(auth).canActivate(httpContext({})))
          .rejects.toBeInstanceOf(UnauthorizedException);
        expect(auth.authenticate).not.toHaveBeenCalled();
      },
    );

    it.each(REPRESENTATIVE_CELLS)(
      'rejects unknown/expired session for $family surfaces',
      async () => {
        const auth = { authenticate: jest.fn().mockResolvedValue(null) } as unknown as AuthService;
        await expect(
          new AuthSessionGuard(auth).canActivate(httpContext({ authorization: `Bearer ${VALID_TOKEN}` })),
        ).rejects.toBeInstanceOf(UnauthorizedException);
        expect(auth.authenticate).toHaveBeenCalledWith(VALID_TOKEN);
      },
    );

    it('attaches session principal only from the bearer (never from request body)', async () => {
      const session = { principalType: 'teacher', principalId: '9', token: VALID_TOKEN };
      const auth = { authenticate: jest.fn().mockResolvedValue(session) } as unknown as AuthService;
      const context = httpContext({ authorization: `Bearer ${VALID_TOKEN}` });
      await expect(new AuthSessionGuard(auth).canActivate(context)).resolves.toBe(true);
      const request = (context as { switchToHttp: () => { getRequest: () => { authSession?: unknown } } })
        .switchToHttp()
        .getRequest();
      expect(request.authSession).toEqual(session);
    });
  });

  describe('AuthorizationCellGuard → 403 deny / 503 fail-closed', () => {
    function reflectorFor(resourceKey: string, actionKey: string): Reflector {
      return {
        getAllAndOverride: jest.fn().mockReturnValue({ resourceKey, actionKey }),
      } as unknown as Reflector;
    }

    it.each(REPRESENTATIVE_CELLS)(
      'maps kernel deny to 403 for $family cell $resourceKey:$actionKey',
      async ({ resourceKey, actionKey }) => {
        const kernel = {
          resolve: jest.fn().mockResolvedValue({ allowed: false, reason: 'no_allow' }),
        } as unknown as AuthorizationKernelService;
        const guard = new AuthorizationCellGuard(reflectorFor(resourceKey, actionKey), kernel);
        await expect(
          guard.canActivate(httpContext({}, { principalType: 'teacher', principalId: '9' })),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(kernel.resolve).toHaveBeenCalledWith('teacher', '9', resourceKey, actionKey);
      },
    );

    it.each(REPRESENTATIVE_CELLS)(
      'allows only when kernel allows for $family cell',
      async ({ resourceKey, actionKey }) => {
        const kernel = {
          resolve: jest.fn().mockResolvedValue({ allowed: true, reason: 'allowed_by_role' }),
        } as unknown as AuthorizationKernelService;
        const guard = new AuthorizationCellGuard(reflectorFor(resourceKey, actionKey), kernel);
        await expect(
          guard.canActivate(httpContext({}, { principalType: 'admin', principalId: '1' })),
        ).resolves.toBe(true);
        expect(kernel.resolve).toHaveBeenCalledWith('admin', '1', resourceKey, actionKey);
      },
    );

    it.each(REPRESENTATIVE_CELLS)(
      'fails closed (503) when session is missing for $family',
      async ({ resourceKey, actionKey }) => {
        const kernel = { resolve: jest.fn() } as unknown as AuthorizationKernelService;
        const guard = new AuthorizationCellGuard(reflectorFor(resourceKey, actionKey), kernel);
        await expect(guard.canActivate(httpContext({}))).rejects.toBeInstanceOf(ServiceUnavailableException);
        expect(kernel.resolve).not.toHaveBeenCalled();
      },
    );

    it.each(REPRESENTATIVE_CELLS)(
      'fails closed (503) on storage/protocol fault for $family',
      async ({ resourceKey, actionKey }) => {
        const kernel = {
          resolve: jest.fn().mockRejectedValue(new Error('db')),
        } as unknown as AuthorizationKernelService;
        const guard = new AuthorizationCellGuard(reflectorFor(resourceKey, actionKey), kernel);
        await expect(
          guard.canActivate(httpContext({}, { principalType: 'admin', principalId: '1' })),
        ).rejects.toBeInstanceOf(ServiceUnavailableException);
      },
    );

    it('fails closed (503) when AuthorizationCell metadata is absent', async () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue(undefined),
      } as unknown as Reflector;
      const kernel = { resolve: jest.fn() } as unknown as AuthorizationKernelService;
      await expect(
        new AuthorizationCellGuard(reflector, kernel).canActivate(
          httpContext({}, { principalType: 'admin', principalId: '1' }),
        ),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(reflector.getAllAndOverride).toHaveBeenCalledWith(AUTHORIZATION_CELL_KEY, expect.any(Array));
      expect(kernel.resolve).not.toHaveBeenCalled();
    });
  });
});
