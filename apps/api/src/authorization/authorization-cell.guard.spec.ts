import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthorizationCellGuard } from './authorization-cell.guard';
import { AUTHORIZATION_CELL_KEY } from './authorization-cell.decorator';
import type { AuthorizationKernelService } from './authorization-kernel.service';

describe('AuthorizationCellGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue({ resourceKey: 'authorization.catalog', actionKey: 'view' }),
  } as unknown as Reflector;

  function context(session?: { principalType: string; principalId: string }) {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ authSession: session }) }),
    } as never;
  }

  it('allows only when the required cell resolves allowed', async () => {
    const kernel = { resolve: jest.fn().mockResolvedValue({ allowed: true, reason: 'allowed_by_role' }) } as unknown as AuthorizationKernelService;
    await expect(new AuthorizationCellGuard(reflector, kernel).canActivate(context({ principalType: 'admin', principalId: '1' })))
      .resolves.toBe(true);
    expect(kernel.resolve).toHaveBeenCalledWith('admin', '1', 'authorization.catalog', 'view');
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(AUTHORIZATION_CELL_KEY, expect.any(Array));
  });

  it('maps deny to 403 and invalid/storage faults to 503', async () => {
    const denied = { resolve: jest.fn().mockResolvedValue({ allowed: false, reason: 'no_allow' }) } as unknown as AuthorizationKernelService;
    await expect(new AuthorizationCellGuard(reflector, denied).canActivate(context({ principalType: 'admin', principalId: '1' })))
      .rejects.toBeInstanceOf(ForbiddenException);

    const invalid = { resolve: jest.fn().mockResolvedValue({ allowed: false, reason: 'invalid_input' }) } as unknown as AuthorizationKernelService;
    await expect(new AuthorizationCellGuard(reflector, invalid).canActivate(context({ principalType: 'admin', principalId: '1' })))
      .rejects.toBeInstanceOf(ServiceUnavailableException);

    const fault = { resolve: jest.fn().mockRejectedValue(new Error('db')) } as unknown as AuthorizationKernelService;
    await expect(new AuthorizationCellGuard(reflector, fault).canActivate(context({ principalType: 'admin', principalId: '1' })))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
