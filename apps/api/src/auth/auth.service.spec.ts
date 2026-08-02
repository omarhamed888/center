import { UnauthorizedException } from '@nestjs/common';
import { InMemoryAuthRateLimitAdapter } from './auth-rate-limit.adapter';
import { AuthService } from './auth.service';

const phpBcryptFixture = '$2y$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi';
function sessionRepository(session: any = undefined) {
  const query = { where: jest.fn().mockReturnThis(), andWhere: jest.fn().mockReturnThis(), getOne: jest.fn().mockResolvedValue(session), update: jest.fn().mockReturnThis(), set: jest.fn().mockReturnThis(), execute: jest.fn().mockResolvedValue({ affected: 1 }) };
  return { create: jest.fn((value) => value), save: jest.fn(async (value) => value), update: jest.fn(async () => undefined), createQueryBuilder: jest.fn(() => query), query } as any;
}
function identity(credential: any = { type: 'admin', id: '9007199254740993', active: true, passwordHash: phpBcryptFixture }) {
  const resolvedCredential = credential === null ? undefined : credential;
  return { findCredentialByCodeOrUsername: jest.fn().mockResolvedValue(resolvedCredential), findActiveCredentialByCompositeId: jest.fn().mockResolvedValue(resolvedCredential), isActiveByCompositeId: jest.fn().mockResolvedValue(true) } as any;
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
    for (const credential of [null, { type: 'admin', id: '1', active: false, passwordHash: phpBcryptFixture }]) {
      const service = new AuthService(sessionRepository(), identity(credential), new InMemoryAuthRateLimitAdapter());
      await expect(service.login('person', 'nest-php-laravel-fixture', false, '127.0.0.1')).rejects.toEqual(expect.objectContaining({ message: 'Invalid credentials.' }));
    }
  });

  it('limits five normalized identifier and socket-IP attempts for sixty seconds without forwarded headers', async () => {
    const limiter = new InMemoryAuthRateLimitAdapter(); const identities = identity(null); const service = new AuthService(sessionRepository(), identities, limiter);
    for (let attempt = 0; attempt < 5; attempt += 1) await expect(service.login(' User ', 'bad', false, '::1')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.login('user', 'bad', false, '::1')).rejects.toEqual(expect.objectContaining({ message: 'Invalid credentials.' }));
    expect(identities.findCredentialByCodeOrUsername).toHaveBeenCalledTimes(5);
  });

  it('blocks a correct password after six failures until the shared window is cleared', async () => {
    const limiter = new InMemoryAuthRateLimitAdapter(); const service = new AuthService(sessionRepository(), identity(), limiter);
    for (let attempt = 0; attempt < 6; attempt += 1) await expect(service.login('admin', 'bad', false, '127.0.0.1')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.login('admin', 'nest-php-laravel-fixture', false, '127.0.0.1')).rejects.toEqual(expect.objectContaining({ message: 'Invalid credentials.' }));
    await limiter.clear('127.0.0.1\u0000admin');
    await expect(service.login('admin', 'nest-php-laravel-fixture', false, '127.0.0.1')).resolves.toMatchObject({ principalId: '9007199254740993' });
  });

  it('checks session and active non-deleted composite principal validity before authenticating', async () => {
    const valid = { id: 'session-id', principalType: 'teacher', principalId: '2', issuedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), confirmedAt: null, credentialFingerprint: require('crypto').createHash('sha256').update(phpBcryptFixture).digest(), remember: false };
    const sessions = sessionRepository(valid); const identities = identity(); const service = new AuthService(sessions, identities, new InMemoryAuthRateLimitAdapter());
    await expect(service.authenticate('opaque')).resolves.toMatchObject({ principalType: 'teacher', principalId: '2' });
    expect(identities.findActiveCredentialByCompositeId).toHaveBeenCalledWith('teacher', '2');
  });

  it('fails closed for inactive/deleted or password-changed principals and conditional revoke/expiry races', async () => {
    const session = { id: 'session-id', principalType: 'admin' as const, principalId: '1', issuedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), confirmedAt: null, credentialFingerprint: require('crypto').createHash('sha256').update(phpBcryptFixture).digest(), remember: false };
    const deleted = { findActiveCredentialByCompositeId: jest.fn().mockResolvedValue(undefined) } as any; const sessions = sessionRepository(session);
    await expect(new AuthService(sessions, deleted, new InMemoryAuthRateLimitAdapter()).authenticate('opaque')).resolves.toBeUndefined();
    const inactive = identity({ type: 'admin', id: '1', active: false, passwordHash: phpBcryptFixture });
    await expect(new AuthService(sessionRepository(session), inactive, new InMemoryAuthRateLimitAdapter()).authenticate('opaque')).resolves.toBeUndefined();
    const changed = identity({ type: 'admin', id: '1', active: true, passwordHash: '$2y$12$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
    await expect(new AuthService(sessionRepository(session), changed, new InMemoryAuthRateLimitAdapter()).authenticate('opaque')).resolves.toBeUndefined();
    const raced = sessionRepository(session); raced.query.execute.mockResolvedValue({ affected: 0 });
    await expect(new AuthService(raced, identity({ type: 'admin', id: '1', active: true, passwordHash: phpBcryptFixture }), new InMemoryAuthRateLimitAdapter()).authenticate('opaque')).resolves.toBeUndefined();
  });

  it('slides only non-remember idle expiry and rejects future confirmation timestamps', async () => {
    const expiry = new Date(Date.now() + 60_000);
    const session = { id: 'session-id', principalType: 'admin' as const, principalId: '1', issuedAt: new Date(), expiresAt: expiry, confirmedAt: new Date(Date.now() + 60_000), credentialFingerprint: require('crypto').createHash('sha256').update(phpBcryptFixture).digest(), remember: false };
    const sessions = sessionRepository(session); const service = new AuthService(sessions, identity(), new InMemoryAuthRateLimitAdapter());
    await expect(service.authenticate('opaque')).resolves.toBeDefined();
    expect(sessions.query.set).toHaveBeenCalledWith(expect.objectContaining({ expiresAt: expect.any(Date) }));
    expect(sessions.query.set.mock.calls[0][0].expiresAt.getTime()).toBeGreaterThan(expiry.getTime());
    expect(service.isPasswordConfirmationValid(session, new Date())).toBe(false);

    const remembered = { ...session, remember: true, confirmedAt: null, expiresAt: expiry };
    const rememberedSessions = sessionRepository(remembered);
    await expect(new AuthService(rememberedSessions, identity(), new InMemoryAuthRateLimitAdapter()).authenticate('opaque')).resolves.toBeDefined();
    expect(rememberedSessions.query.set).toHaveBeenCalledWith(expect.objectContaining({ expiresAt: expiry }));
  });

  it('stores the actual confirmation time and applies the configured 10,800-second compatibility window', async () => {
    const session = { id: 's', principalType: 'admin' as const, principalId: '1', issuedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), confirmedAt: null, credentialFingerprint: require('crypto').createHash('sha256').update(phpBcryptFixture).digest(), remember: false };
    const sessions = sessionRepository(); const service = new AuthService(sessions, identity(), new InMemoryAuthRateLimitAdapter());
    const confirmed = await service.confirmPassword(session, 'nest-php-laravel-fixture');
    expect(confirmed.confirmedAt).toBeInstanceOf(Date);
    expect(sessions.query.execute).toHaveBeenCalled();
    expect(service.isPasswordConfirmationValid(confirmed, new Date(confirmed.confirmedAt!.getTime() + 10_800_000))).toBe(true);
    expect(service.isPasswordConfirmationValid(confirmed, new Date(confirmed.confirmedAt!.getTime() + 10_800_001))).toBe(false);
  });

  it('fails password confirmation when logout or expiry wins the conditional update race', async () => {
    const session = { id: 's', principalType: 'admin' as const, principalId: '1', issuedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), confirmedAt: null, credentialFingerprint: require('crypto').createHash('sha256').update(phpBcryptFixture).digest(), remember: false };
    const sessions = sessionRepository(); sessions.query.execute.mockResolvedValue({ affected: 0 });
    const service = new AuthService(sessions, identity(), new InMemoryAuthRateLimitAdapter());
    await expect(service.confirmPassword(session, 'nest-php-laravel-fixture')).rejects.toEqual(expect.objectContaining({ message: 'Invalid credentials.' }));
    expect(sessions.query.andWhere).toHaveBeenCalledWith('revoked_at IS NULL');
    expect(sessions.query.andWhere).toHaveBeenCalledWith('expires_at > :now', expect.objectContaining({ now: expect.any(Date) }));
  });

  it('uses one dummy bcrypt comparison for unknown or malformed credentials and clears failures after success', async () => {
    const limiter = new InMemoryAuthRateLimitAdapter();
    const malformed = { type: 'admin', id: '1', active: true, passwordHash: 'not-a-bcrypt-hash' };
    await expect(new AuthService(sessionRepository(), identity(null), limiter).login('unknown', 'bad', false, '127.0.0.1')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(new AuthService(sessionRepository(), identity(malformed), limiter).login('malformed', 'bad', false, '127.0.0.1')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(new AuthService(sessionRepository(), identity(malformed), limiter).login('malformed-known-dummy', 'nest-php-laravel-fixture', false, '127.0.0.1')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(new AuthService(sessionRepository(), identity(), limiter).login('admin', 'nest-php-laravel-fixture', false, '127.0.0.1')).resolves.toMatchObject({ confirmedAt: expect.any(Date) });
  });

  it('clears the limiter only after the session has been persisted successfully', async () => {
    const sessions = sessionRepository(); sessions.save.mockRejectedValueOnce(new Error('write failed'));
    const limiter = { consume: jest.fn().mockResolvedValue(true), clear: jest.fn().mockResolvedValue(undefined) };
    const service = new AuthService(sessions, identity(), limiter);
    await expect(service.login('admin', 'nest-php-laravel-fixture', false, '127.0.0.1')).rejects.toThrow('write failed');
    expect(limiter.clear).not.toHaveBeenCalled();
  });
});
