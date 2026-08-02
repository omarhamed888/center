import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { bigintStringTransformer } from '../../identity/entities/bigint-string.transformer';
import { legacyIdentityCollation } from '../../identity/entities/identity-schema.constants';

@Entity({ name: 'auth_sessions' })
@Index('auth_sessions_principal_active_index', ['principalType', 'principalId', 'revokedAt', 'expiresAt'])
@Index('auth_sessions_expires_at_index', ['expiresAt'])
export class AuthSessionEntity {
  @PrimaryColumn({ name: 'id', type: 'char', length: 36, collation: legacyIdentityCollation }) id!: string;
  @Column({ name: 'token_hash', type: 'binary', length: 32, unique: true }) tokenHash!: Buffer;
  @Column({ name: 'credential_fingerprint', type: 'binary', length: 32 }) credentialFingerprint!: Buffer;
  @Column({ name: 'principal_type', type: 'enum', enum: ['admin', 'teacher', 'student'] }) principalType!: 'admin' | 'teacher' | 'student';
  @Column({ name: 'principal_id', type: 'bigint', unsigned: true, transformer: bigintStringTransformer }) principalId!: string;
  @Column({ name: 'remember', type: 'tinyint', width: 1, default: () => '0' }) remember!: boolean;
  @Column({ name: 'issued_at', type: 'timestamp' }) issuedAt!: Date;
  @Column({ name: 'last_seen_at', type: 'timestamp' }) lastSeenAt!: Date;
  @Column({ name: 'expires_at', type: 'timestamp' }) expiresAt!: Date;
  @Column({ name: 'confirmed_at', type: 'timestamp', nullable: true }) confirmedAt!: Date | null;
  @Column({ name: 'revoked_at', type: 'timestamp', nullable: true }) revokedAt!: Date | null;
  @Column({ name: 'revoke_reason', type: 'varchar', length: 64, nullable: true, collation: legacyIdentityCollation }) revokeReason!: string | null;
  @Column({ name: 'session_version', type: 'int', unsigned: true, default: () => '1' }) sessionVersion!: number;
  @Column({ name: 'authorization_version', type: 'int', unsigned: true, default: () => '1' }) authorizationVersion!: number;
  @Column({ name: 'updated_at', type: 'timestamp', nullable: true }) updatedAt!: Date | null;
}
