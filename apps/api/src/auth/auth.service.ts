import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { IdentityRepository, IdentityType } from '../identity/identity.repository';
import { AuthSessionEntity } from './entities/auth-session.entity';
import { AUTH_RATE_LIMITER, AuthRateLimitAdapter } from './auth-rate-limit.adapter';

export interface AuthenticatedSession { id: string; principalType: IdentityType; principalId: string; issuedAt: Date; expiresAt: Date; confirmedAt: Date | null; }
export interface LoginResult extends AuthenticatedSession { token: string; }

const invalidCredentials = 'Invalid credentials.';
const normalizeIdentifier = (value: string): string => value.trim().normalize('NFKC').toLocaleLowerCase('en-US');
const tokenHash = (token: string): Buffer => createHash('sha256').update(token).digest();
const mysqlBcrypt = (hash: string): string => hash.startsWith('$2y$') ? `$2b$${hash.slice(4)}` : hash;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(AuthSessionEntity) private readonly sessions: Repository<AuthSessionEntity>,
    private readonly identities: IdentityRepository,
    @Inject(AUTH_RATE_LIMITER) private readonly limiter: AuthRateLimitAdapter,
  ) {}

  async login(identifier: string, password: string, remember: boolean, socketIp: string | undefined): Promise<LoginResult> {
    const normalized = normalizeIdentifier(identifier);
    if (!this.limiter.consume(`${socketIp ?? 'unknown'}:${normalized}`, Date.now())) throw new UnauthorizedException(invalidCredentials);
    const credential = await this.identities.findCredentialByCodeOrUsername(normalized);
    if (!credential || !(await bcrypt.compare(password, mysqlBcrypt(credential.passwordHash)))) throw new UnauthorizedException(invalidCredentials);

    const now = new Date(); const expiresAt = new Date(now.getTime() + (remember ? this.rememberTtlMs() : this.sessionTtlMs()));
    const token = randomBytes(32).toString('base64url');
    const session = this.sessions.create({ id: randomUUID(), tokenHash: tokenHash(token), principalType: credential.type, principalId: credential.id, remember, issuedAt: now, lastSeenAt: now, expiresAt, confirmedAt: null, revokedAt: null, revokeReason: null, sessionVersion: 1, authorizationVersion: 1 });
    await this.sessions.save(session);
    return { token, ...this.toAuthenticated(session) };
  }

  async authenticate(token: string): Promise<AuthenticatedSession | undefined> {
    const now = new Date();
    const session = await this.sessions.createQueryBuilder('session').where('session.token_hash = :tokenHash', { tokenHash: tokenHash(token) }).andWhere('session.revoked_at IS NULL').andWhere('session.expires_at > :now', { now }).andWhere('session.session_version > 0').andWhere('session.authorization_version > 0').getOne();
    if (!session || !(await this.identities.isActiveByCompositeId(session.principalType, session.principalId))) return undefined;
    await this.sessions.update({ id: session.id }, { lastSeenAt: now });
    session.lastSeenAt = now;
    return this.toAuthenticated(session);
  }

  async confirmPassword(session: AuthenticatedSession, password: string): Promise<AuthenticatedSession> {
    const credential = await this.identities.findActiveCredentialByCompositeId(session.principalType, session.principalId);
    if (!credential || !(await bcrypt.compare(password, mysqlBcrypt(credential.passwordHash)))) throw new UnauthorizedException(invalidCredentials);
    const confirmedAt = new Date();
    await this.sessions.update({ id: session.id }, { confirmedAt });
    return { ...session, confirmedAt };
  }

  async logout(token: string): Promise<void> {
    await this.sessions.createQueryBuilder().update(AuthSessionEntity).set({ revokedAt: new Date(), revokeReason: 'logout' }).where('token_hash = :tokenHash', { tokenHash: tokenHash(token) }).andWhere('revoked_at IS NULL').execute();
  }

  isPasswordConfirmationValid(session: AuthenticatedSession, now = new Date()): boolean {
    return session.confirmedAt !== null && now.getTime() - session.confirmedAt.getTime() <= this.passwordConfirmTtlMs();
  }

  private sessionTtlMs(): number { return Number(process.env.NEST_AUTH_SESSION_TTL_SECONDS ?? 7200) * 1000; }
  private rememberTtlMs(): number { return Number(process.env.NEST_AUTH_REMEMBER_TTL_SECONDS ?? 34_560_000) * 1000; }
  private passwordConfirmTtlMs(): number { return Number(process.env.NEST_AUTH_PASSWORD_CONFIRM_TTL_SECONDS ?? 10_800) * 1000; }
  private toAuthenticated(session: AuthSessionEntity): AuthenticatedSession { return { id: session.id, principalType: session.principalType, principalId: session.principalId, issuedAt: session.issuedAt, expiresAt: session.expiresAt, confirmedAt: session.confirmedAt }; }
}
