import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { RequestWithId } from '../middleware/request-id.middleware';
import { StructuredLogger } from '../../observability/structured-logger.service';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: StructuredLogger) {}
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp(); const response = context.getResponse<Response>(); const request = context.getRequest<RequestWithId>();
    const known = exception instanceof HttpException; const status = known ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const source = known ? exception.getResponse() : undefined; const sourceBody = typeof source === 'object' && source !== null ? source as { message?: string | string[]; error?: string } : {};
    const message = known ? (typeof source === 'string' ? source : sourceBody.message ?? 'Request failed') : 'Internal server error';
    this.logger.error({ event: 'http_request_failed', requestId: request.requestId, statusCode: status, method: request.method, path: request.originalUrl, exceptionType: exception instanceof Error ? exception.name : 'UnknownException' }, undefined, 'HttpExceptionFilter');
    response.status(status).json({ statusCode: status, message, error: sourceBody.error, path: request.originalUrl, timestamp: new Date().toISOString(), requestId: request.requestId });
  }
}
