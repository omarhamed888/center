import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { IdentityRepository, IdentityType } from '../identity/identity.repository';
import { AuthSessionEntity } from './entities/auth-session.entity';
import { AUTH_RATE_LIMITER, AuthRateLimitAdapter } from './auth-rate-limit.adapter';

export interface AuthenticatedSession { id: string; principalType: IdentityType; principalId: string; issuedAt: Date; expiresAt: Date; confirmedAt: Date | null; credentialFingerprint: Buffer; remember: boolean; sessionVersion: number; authorizationVersion: number; }
export interface LoginResult extends AuthenticatedSession { token: string; }

const invalidCredentials = 'Invalid credentials.';
const normalizeIdentifier = (value: string): string => value.trim().normalize('NFKC').toLocaleLowerCase('en-US');
const tokenHash = (token: string): Buffer => createHash('sha256').update(token).digest();
const mysqlBcrypt = (hash: string): string => hash.startsWith('$2y$') ? `$2b$${hash.slice(4)}` : hash;
const credentialFingerprint = (hash: string): Buffer => createHash('sha256').update(hash).digest();
// Deliberately valid, cost-12 bcrypt hash for every limiter-allowed unusable credential.
const dummyBcryptHash = '$2b$12$FiRUwi1V2QGBqJk0VE7Y1ugCB6exFb4rj7AQxdUg8jVpf0BV5PLbi';
const usableBcryptHash = (hash: string | undefined): hash is string => {
  if (typeof hash !== 'string') return false;
  const match = /^\$2[aby]\$(\d{2})\$[./A-Za-z0-9]{53}$/.exec(hash);
  if (!match) return false;
  const rounds = Number(match[1]);
  return rounds >= 4 && rounds <= 31;
};

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(AuthSessionEntity) private readonly sessions: Repository<AuthSessionEntity>,
    private readonly identities: IdentityRepository,
    @Inject(AUTH_RATE_LIMITER) private readonly limiter: AuthRateLimitAdapter,
  ) {}

  async login(identifier: string, password: string, remember: boolean, socketIp: string | undefined): Promise<LoginResult> {
    const normalized = normalizeIdentifier(identifier);
    const limiterKey = `${socketIp ?? 'unknown'}\u0000${normalized}`;
    const allowed = await this.limiter.consume(limiterKey, Date.now());
    if (!allowed) throw new UnauthorizedException(invalidCredentials);
    const credential = await this.identities.findCredentialByCodeOrUsername(normalized);
    const passwordMatches = await this.verifyCredentialPassword(password, credential?.active === true ? credential.passwordHash : undefined);
    if (credential?.active !== true || !passwordMatches) throw new UnauthorizedException(invalidCredentials);

    const now = new Date(); const expiresAt = new Date(now.getTime() + (remember ? this.rememberTtlMs() : this.sessionTtlMs()));
    const token = randomBytes(32).toString('base64url');
    // Legacy login establishes a roughly three-hour password-confirmation window.
    const session = this.sessions.create({ id: randomUUID(), tokenHash: tokenHash(token), credentialFingerprint: credentialFingerprint(credential.passwordHash), principalType: credential.type, principalId: credential.id, remember, issuedAt: now, lastSeenAt: now, expiresAt, confirmedAt: now, revokedAt: null, revokeReason: null, sessionVersion: 1, authorizationVersion: 1 });
    await this.sessions.save(session);
    await this.limiter.clear(limiterKey);
    return { token, ...this.toAuthenticated(session) };
  }

  async authenticate(token: string): Promise<AuthenticatedSession | undefined> {
    const now = new Date();
    const session = await this.sessions.createQueryBuilder('session').where('session.token_hash = :tokenHash', { tokenHash: tokenHash(token) }).andWhere('session.revoked_at IS NULL').andWhere('session.expires_at > :now', { now }).andWhere('session.session_version > 0').andWhere('session.authorization_version > 0').getOne();
    if (!session) return undefined;
    const credential = await this.identities.findActiveCredentialByCompositeId(session.principalType, session.principalId);
    if (credential?.active !== true || !credentialFingerprint(credential.passwordHash).equals(session.credentialFingerprint)) return undefined;
    const nextExpiry = session.remember ? session.expiresAt : new Date(now.getTime() + this.sessionTtlMs());
    const touched = await this.sessions.createQueryBuilder().update(AuthSessionEntity).set({ lastSeenAt: now, expiresAt: nextExpiry }).where('id = :id', { id: session.id }).andWhere('revoked_at IS NULL').andWhere('expires_at > :now', { now }).andWhere('session_version = :sessionVersion', { sessionVersion: session.sessionVersion }).andWhere('authorization_version = :authorizationVersion', { authorizationVersion: session.authorizationVersion }).andWhere('credential_fingerprint = :credentialFingerprint', { credentialFingerprint: session.credentialFingerprint }).execute();
    if (touched.affected !== 1) return undefined;
    session.lastSeenAt = now; session.expiresAt = nextExpiry;
    return this.toAuthenticated(session);
  }

  async confirmPassword(session: AuthenticatedSession, password: string): Promise<AuthenticatedSession> {
    const credential = await this.identities.findActiveCredentialByCompositeId(session.principalType, session.principalId);
    if (credential?.active !== true || !credentialFingerprint(credential.passwordHash).equals(session.credentialFingerprint)) throw new UnauthorizedException(invalidCredentials);
    const passwordMatches = await this.verifyCredentialPassword(password, credential.passwordHash);
    if (!passwordMatches) throw new UnauthorizedException(invalidCredentials);
    const confirmedAt = new Date();
    const updated = await this.sessions.createQueryBuilder().update(AuthSessionEntity).set({ confirmedAt }).where('id = :id', { id: session.id }).andWhere('revoked_at IS NULL').andWhere('expires_at > :now', { now: confirmedAt }).andWhere('session_version = :sessionVersion', { sessionVersion: session.sessionVersion }).andWhere('authorization_version = :authorizationVersion', { authorizationVersion: session.authorizationVersion }).andWhere('credential_fingerprint = :credentialFingerprint', { credentialFingerprint: session.credentialFingerprint }).execute();
    if (updated.affected !== 1) throw new UnauthorizedException(invalidCredentials);
    return { ...session, confirmedAt };
  }

  async logout(token: string): Promise<void> {
    await this.sessions.createQueryBuilder().update(AuthSessionEntity).set({ revokedAt: new Date(), revokeReason: 'logout' }).where('token_hash = :tokenHash', { tokenHash: tokenHash(token) }).andWhere('revoked_at IS NULL').execute();
  }

  isPasswordConfirmationValid(session: AuthenticatedSession, now = new Date()): boolean {
    return session.confirmedAt !== null && session.confirmedAt.getTime() <= now.getTime() && now.getTime() - session.confirmedAt.getTime() <= this.passwordConfirmTtlMs();
  }

  private sessionTtlMs(): number { return Number(process.env.NEST_AUTH_SESSION_TTL_SECONDS ?? 7200) * 1000; }
  private rememberTtlMs(): number { return Number(process.env.NEST_AUTH_REMEMBER_TTL_SECONDS ?? 34_560_000) * 1000; }
  private passwordConfirmTtlMs(): number { return Number(process.env.NEST_AUTH_PASSWORD_CONFIRM_TTL_SECONDS ?? 10_800) * 1000; }
  private async verifyCredentialPassword(password: string, hash: string | undefined): Promise<boolean> {
    if (!usableBcryptHash(hash)) { await this.consumeDummyBcrypt(password); return false; }
    try { return await bcrypt.compare(password, mysqlBcrypt(hash)); }
    catch { await this.consumeDummyBcrypt(password); return false; }
  }
  private async consumeDummyBcrypt(password: string): Promise<void> {
    try { await bcrypt.compare(password, dummyBcryptHash); } catch { /* preserve the generic failure if the bcrypt implementation itself fails */ }
  }
  private toAuthenticated(session: AuthSessionEntity): AuthenticatedSession { return { id: session.id, principalType: session.principalType, principalId: session.principalId, issuedAt: session.issuedAt, expiresAt: session.expiresAt, confirmedAt: session.confirmedAt, credentialFingerprint: session.credentialFingerprint, remember: session.remember, sessionVersion: session.sessionVersion, authorizationVersion: session.authorizationVersion }; }
}
