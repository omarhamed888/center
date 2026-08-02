import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { DataSource } from 'typeorm';

export interface AuthRateLimitAdapter {
  consume(key: string, now: number): Promise<boolean>;
  clear(key: string): Promise<void>;
}
export const AUTH_RATE_LIMITER = Symbol('AUTH_RATE_LIMITER');

const fingerprint = (key: string): Buffer => createHash('sha256').update(key).digest();

/** A single MySQL UPSERT makes the five-failed-attempt window atomic across processes. */
@Injectable()
export class MySqlAuthRateLimitAdapter implements AuthRateLimitAdapter {
  private cleanupCounter = 0;
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async consume(key: string, now: number): Promise<boolean> {
    const keyHash = fingerprint(key); const nowDate = new Date(now); const resetAt = new Date(now + 60_000);
    // Cleanup cannot participate in the per-key lock operation: range/gap locks
    // would deadlock concurrent first attempts. It is deliberately bounded.
    if (++this.cleanupCounter % 100 === 0) await this.cleanupExpired(nowDate);
    const result = await this.dataSource.query(`INSERT INTO \`auth_login_attempts\` (\`key_hash\`, \`attempt_count\`, \`reset_at\`, \`updated_at\`)
      VALUES (?, LAST_INSERT_ID(1), ?, ?)
      ON DUPLICATE KEY UPDATE
        \`attempt_count\` = LAST_INSERT_ID(IF(\`reset_at\` <= VALUES(\`updated_at\`), 1, IF(\`attempt_count\` < 5, \`attempt_count\` + 1, 255))),
        \`reset_at\` = IF(\`reset_at\` <= VALUES(\`updated_at\`), VALUES(\`reset_at\`), \`reset_at\`),
        \`updated_at\` = VALUES(\`updated_at\`)`, [keyHash, resetAt, nowDate]) as { insertId?: number };
    // LAST_INSERT_ID is set by both insert and duplicate branches on this connection.
    return Number(result.insertId) !== 255;
  }

  async clear(key: string): Promise<void> { await this.dataSource.query('DELETE FROM `auth_login_attempts` WHERE `key_hash` = ?', [fingerprint(key)]); }

  private async cleanupExpired(now: Date): Promise<void> {
    try { await this.dataSource.query('DELETE FROM `auth_login_attempts` WHERE `reset_at` <= ? LIMIT 100', [now]); } catch { /* best-effort bounded maintenance must not change login semantics */ }
  }
}

/** Test-only deterministic adapter; production auth always receives MySQL storage. */
export class InMemoryAuthRateLimitAdapter implements AuthRateLimitAdapter {
  private readonly attempts = new Map<string, { count: number; resetAt: number }>();
  async consume(key: string, now: number): Promise<boolean> {
    const current = this.attempts.get(key);
    if (!current || current.resetAt <= now) { this.attempts.set(key, { count: 1, resetAt: now + 60_000 }); return true; }
    if (current.count >= 5) return false;
    current.count += 1; return true;
  }
  async clear(key: string): Promise<void> { this.attempts.delete(key); }
}
