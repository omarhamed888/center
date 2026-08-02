import { Injectable, LoggerService } from '@nestjs/common';

const sensitiveKey = /password|token|secret|authorization|cookie|api[-_]?key|credential/i;
const redacted = '[REDACTED]';

export function redact(value: unknown, key = '', depth = 0): unknown {
  if (sensitiveKey.test(key)) return redacted;
  if (depth > 8) return '[TRUNCATED]';
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => redact(item, '', depth + 1));
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([entryKey, item]) => [entryKey, redact(item, entryKey, depth + 1)]));
}

@Injectable()
export class StructuredLogger implements LoggerService {
  log(message: unknown, context?: string): void { this.write('info', message, context); }
  error(message: unknown, _trace?: string, context?: string): void { this.write('error', message, context); }
  warn(message: unknown, context?: string): void { this.write('warn', message, context); }
  debug(message: unknown, context?: string): void { this.write('debug', message, context); }
  verbose(message: unknown, context?: string): void { this.write('verbose', message, context); }

  private write(level: string, message: unknown, context?: string): void {
    console.log(JSON.stringify(redact({ timestamp: new Date().toISOString(), level, context, message })));
  }
}
