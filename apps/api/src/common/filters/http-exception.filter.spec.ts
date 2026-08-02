import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  it('does not expose or log an unknown exception message', () => {
    const logger = { error: jest.fn() } as any;
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const host = { switchToHttp: () => ({ getResponse: () => response, getRequest: () => ({ requestId: 'request-123', method: 'GET', originalUrl: '/api/v1/test' }) }) } as any;

    new HttpExceptionFilter(logger).catch(new Error('password=must-not-leak'), host);

    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500, message: 'Internal server error', requestId: 'request-123' }));
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('must-not-leak');
  });
});
