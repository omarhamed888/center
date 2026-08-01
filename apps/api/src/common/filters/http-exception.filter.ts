import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { StructuredLogger } from '../../observability/structured-logger.service';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: StructuredLogger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const known = exception instanceof HttpException;
    const status = known ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse = known ? exception.getResponse() : undefined;
    const body = typeof exceptionResponse === 'object' && exceptionResponse !== null ? exceptionResponse : {};
    const message = typeof exceptionResponse === 'string'
      ? exceptionResponse
      : (body as { message?: string | string[] }).message ?? 'Internal server error';

    this.logger.error('http_request_failed', known ? undefined : String(exception), 'HttpExceptionFilter');
    response.status(status).json({
      statusCode: status,
      message,
      error: typeof body === 'object' ? (body as { error?: string }).error : undefined,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }
}
