import { UnauthorizedException } from '@nestjs/common';
import { InMemoryAuthRateLimitAdapter } from './auth-rate-limit.adapter';
import { AuthService } from './auth.service';

const phpBcryptFixture = '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi';
function sessionRepository(session: any = undefined) {
  const query = { where: jest.fn().mockReturnThis(), andWhere: jest.fn().mockReturnThis(), getOne: jest.fn().mockResolvedValue(session), update: jest.fn().mockReturnThis(), set: jest.fn().mockReturnThis(), execute: jest.fn().mockResolvedValue({ affected: 1 }) };
  return { create: jest.fn((value) => value), save: jest.fn(async (value) => value), update: jest.fn(async () => undefined), createQueryBuilder: jest.fn(() => query), query } as any;
}
function identity(credential: any = { type: 'admin', id: '9007199254740993', active: true, passwordHash: phpBcryptFixture }) {
  return { findCredentialByCodeOrUsername: jest.fn().mockResolvedValue(credential), findActiveCredentialByCompositeId: jest.fn().mockResolvedValue(credential), isActiveByCompositeId: jest.fn().mockResolvedValue(true) } as any;
}

describe('AuthService', () => {
  it('verifies a real PHP/Laravel $2y$ bcrypt fixture and stores only a SHA-256 token hash', async () => {
    const sessions = sessionRepository(); const service = new AuthService(sessions, identity(), new InMemoryAuthRateLimitAdapter());
    const result = await service.login('  ADMIN-1 ', 'nest-php-laravel-fixture', false, '127.0.0.1');
    expect(result.token).toHaveLength(43);
    const stored = sessions.save.mock.calls[0][0];
    expect(Buffer.isBuffer(stored.tokenHash)).toBe(true);
    expect(stored.tokenHash.equals(require('crypto').createHash('sha256').update(result.token).digest())).toBe(true);
    expect(JSON.stringify(result)).not.toContain('passwordHash');
  });

  it('uses generic credential errors for invalid, inactive, and deleted candidates', async () => {
    for (const credential of [undefined, { type: 'admin', id: '1', active: false, passwordHash: phpBcryptFixture }]) {
      const service = new AuthService(sessionRepository(), identity(credential), new InMemoryAuthRateLimitAdapter());
      await expect(service.login('person', 'wrong', false, '127.0.0.1')).rejects.toEqual(expect.objectContaining({ message: 'Invalid credentials.' }));
    }
  });

  it('limits five normalized identifier and socket-IP attempts for sixty seconds without forwarded headers', async () => {
    const limiter = new InMemoryAuthRateLimitAdapter(); const service = new AuthService(sessionRepository(), identity(undefined), limiter);
    for (let attempt = 0; attempt < 5; attempt += 1) await expect(service.login(' User ', 'bad', false, '::1')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.login('user', 'bad', false, '::1')).rejects.toEqual(expect.objectContaining({ message: 'Invalid credentials.' }));
  });

  it('checks session and active non-deleted composite principal validity before authenticating', async () => {
    const valid = { id: 'session-id', principalType: 'teacher', principalId: '2', issuedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), confirmedAt: null };
    const sessions = sessionRepository(valid); const identities = identity(); const service = new AuthService(sessions, identities, new InMemoryAuthRateLimitAdapter());
    await expect(service.authenticate('opaque')).resolves.toMatchObject({ principalType: 'teacher', principalId: '2' });
    expect(identities.isActiveByCompositeId).toHaveBeenCalledWith('teacher', '2');
  });

  it('stores the actual confirmation time and applies the configured 10,800-second compatibility window', async () => {
    const session = { id: 's', principalType: 'admin' as const, principalId: '1', issuedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), confirmedAt: null };
    const sessions = sessionRepository(); const service = new AuthService(sessions, identity(), new InMemoryAuthRateLimitAdapter());
    const confirmed = await service.confirmPassword(session, 'nest-php-laravel-fixture');
    expect(confirmed.confirmedAt).toBeInstanceOf(Date);
    expect(sessions.update).toHaveBeenCalledWith({ id: 's' }, { confirmedAt: confirmed.confirmedAt });
    expect(service.isPasswordConfirmationValid(confirmed, new Date(confirmed.confirmedAt!.getTime() + 10_800_000))).toBe(true);
    expect(service.isPasswordConfirmationValid(confirmed, new Date(confirmed.confirmedAt!.getTime() + 10_800_001))).toBe(false);
  });
});
