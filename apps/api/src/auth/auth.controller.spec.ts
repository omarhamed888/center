import { AuthController } from './auth.controller';

describe('AuthController', () => {
  it('returns an opaque token once and never a password field', async () => {
    const auth = { login: jest.fn().mockResolvedValue({ token: 'opaque', principalType: 'admin', principalId: '1', expiresAt: new Date(), confirmedAt: null }), confirmPassword: jest.fn(), logout: jest.fn() } as any;
    const controller = new AuthController(auth);
    const body = await controller.login({ identifier: 'a', password: 'p', remember: false }, { socket: { remoteAddress: '127.0.0.1' } } as any);
    expect(body).toMatchObject({ token: 'opaque', tokenType: 'Bearer', principal: { type: 'admin', id: '1' } });
    expect(JSON.stringify(body)).not.toContain('password');
  });

  it('makes logout idempotent when the bearer token is absent or already revoked', async () => {
    const auth = { logout: jest.fn().mockResolvedValue(undefined) } as any;
    const controller = new AuthController(auth);
    await expect(controller.logout({ headers: {} } as any)).resolves.toBeUndefined();
    const token = 'a'.repeat(43);
    await expect(controller.logout({ headers: { authorization: `bEaReR ${token}` } } as any)).resolves.toBeUndefined();
    await expect(controller.logout({ headers: { authorization: `Bearer ${token} extra` } } as any)).resolves.toBeUndefined();
    expect(auth.logout).toHaveBeenCalledWith(token);
  });
});
