import { ServiceUnavailableException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthorizationCheckController } from './authorization-check.controller';
import type { AuthorizationKernelService } from './authorization-kernel.service';
import { AuthorizationCheckDto } from './dto/authorization-check.dto';

describe('AuthorizationCheckController', () => {
  const dto: AuthorizationCheckDto = {
    resourceKey: 'reports.track-financials',
    actionKey: 'view',
  };
  const request = {
    authSession: { principalType: 'teacher', principalId: '17' },
  } as unknown as Request;

  function responseDouble() {
    const json = jest.fn();
    const response = { status: jest.fn().mockReturnValue({ json }) } as unknown as Response;
    return { response, status: response.status as jest.Mock, json };
  }

  it.each([
    [true, 200],
    [false, 403],
  ])('returns only the authoritative allowed boolean (%s)', async (allowed, expectedStatus) => {
    const kernel = {
      resolve: jest.fn().mockResolvedValue({ allowed, reason: allowed ? 'allowed_by_role' : 'no_allow' }),
    } as unknown as AuthorizationKernelService;
    const controller = new AuthorizationCheckController(kernel);
    const output = responseDouble();

    await controller.check(dto, request, output.response);

    expect(kernel.resolve).toHaveBeenCalledWith('teacher', '17', 'reports.track-financials', 'view');
    expect(output.status).toHaveBeenCalledWith(expectedStatus);
    expect(output.json).toHaveBeenCalledWith({ allowed });
  });

  it.each([
    [{ allowed: false, reason: 'invalid_input' }],
    [new Error('storage failure')],
  ])('maps unavailable authorization state to 503 without leaking details', async (result) => {
    const resolve = result instanceof Error
      ? jest.fn().mockRejectedValue(result)
      : jest.fn().mockResolvedValue(result);
    const controller = new AuthorizationCheckController({ resolve } as unknown as AuthorizationKernelService);

    await expect(controller.check(dto, request, responseDouble().response))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('batch check-cells returns per-cell allowed booleans and dedupes', async () => {
    const resolve = jest
      .fn()
      .mockResolvedValueOnce({ allowed: true, reason: 'allowed_by_role' })
      .mockResolvedValueOnce({ allowed: false, reason: 'no_allow' });
    const controller = new AuthorizationCheckController({ resolve } as unknown as AuthorizationKernelService);

    await expect(
      controller.checkCells(
        {
          cells: [
            { resourceKey: 'people.students', actionKey: 'view' },
            { resourceKey: 'people.students', actionKey: 'view' },
            { resourceKey: 'financials.expenses', actionKey: 'view' },
          ],
        },
        request,
      ),
    ).resolves.toEqual({
      results: [
        { resourceKey: 'people.students', actionKey: 'view', allowed: true },
        { resourceKey: 'financials.expenses', actionKey: 'view', allowed: false },
      ],
    });
    expect(resolve).toHaveBeenCalledTimes(2);
  });

  it('batch check-cells maps invalid_input to allowed:false (deny)', async () => {
    const controller = new AuthorizationCheckController({
      resolve: jest.fn().mockResolvedValue({ allowed: false, reason: 'invalid_input' }),
    } as unknown as AuthorizationKernelService);

    await expect(
      controller.checkCells(
        { cells: [{ resourceKey: 'people.teachers', actionKey: 'view' }] },
        request,
      ),
    ).resolves.toEqual({
      results: [{ resourceKey: 'people.teachers', actionKey: 'view', allowed: false }],
    });
  });

  it('batch check-cells fails closed on storage faults', async () => {
    const controller = new AuthorizationCheckController({
      resolve: jest.fn().mockRejectedValue(new Error('storage failure')),
    } as unknown as AuthorizationKernelService);

    await expect(
      controller.checkCells(
        { cells: [{ resourceKey: 'people.admins', actionKey: 'view' }] },
        request,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
