import { CreateAuthSessions1710000000000 } from './1710000000000-create-auth-sessions';

describe('CreateAuthSessions migration', () => {
  it('creates only opaque-token session storage and reverses cleanly', async () => {
    const query = jest.fn().mockResolvedValue(undefined); const migration = new CreateAuthSessions1710000000000();
    await migration.up({ query } as any); await migration.down({ query } as any);
    expect(query.mock.calls[0][0]).toContain('token_hash');
    expect(query.mock.calls[0][0]).not.toContain('password');
    expect(query.mock.calls[0][0]).toContain('credential_fingerprint');
    expect(query.mock.calls[1][0]).toContain('auth_login_attempts');
    expect(query.mock.calls[3][0]).toBe('DROP TABLE IF EXISTS `auth_sessions`');
  });
});
