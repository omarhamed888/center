import { Injectable, LoggerService } from '@nestjs/common';

type LogContext = Record<string, unknown>;

@Injectable()
export class StructuredLogger implements LoggerService {
  log(message: unknown, context?: string): void {
    this.write('info', message, context);
  }

  error(message: unknown, trace?: string, context?: string): void {
    this.write('error', message, context, trace ? { trace } : undefined);
  }

  warn(message: unknown, context?: string): void {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.write('verbose', message, context);
  }

  private write(level: string, message: unknown, context?: string, extra?: LogContext): void {
    const payload = {
      timestamp: new Date().toISOString(),
      level,
      context,
      message: typeof message === 'string' ? message : message,
      ...extra,
    };

    // JSON keeps logs queryable while callers remain responsible for excluding secrets.
    console.log(JSON.stringify(payload));
  }
}
