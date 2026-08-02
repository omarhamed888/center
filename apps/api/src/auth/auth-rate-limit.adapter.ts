import { Injectable } from '@nestjs/common';

export interface AuthRateLimitAdapter { consume(key: string, now: number): boolean; }
export const AUTH_RATE_LIMITER = Symbol('AUTH_RATE_LIMITER');

@Injectable()
export class InMemoryAuthRateLimitAdapter implements AuthRateLimitAdapter {
  private readonly attempts = new Map<string, { count: number; resetAt: number }>();
  consume(key: string, now: number): boolean {
    const current = this.attempts.get(key);
    if (!current || current.resetAt <= now) { this.attempts.set(key, { count: 1, resetAt: now + 60_000 }); return true; }
    if (current.count >= 5) return false;
    current.count += 1;
    return true;
  }
}
