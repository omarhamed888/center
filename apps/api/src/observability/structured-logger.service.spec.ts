import { redact, StructuredLogger } from './structured-logger.service';

describe('StructuredLogger', () => {
  it('redacts sensitive values recursively before JSON output', () => {
    expect(redact({ password: 'p', nested: { authorization: 'Bearer token' }, items: [{ apiKey: 'key' }] })).toEqual({ password: '[REDACTED]', nested: { authorization: '[REDACTED]' }, items: [{ apiKey: '[REDACTED]' }] });
    const output = jest.spyOn(console, 'log').mockImplementation();
    new StructuredLogger().error({ password: 'p', safe: 'ok' }, 'raw trace that must not be logged');
    expect(output.mock.calls[0][0]).toContain('[REDACTED]');
    expect(output.mock.calls[0][0]).not.toContain('raw trace');
    output.mockRestore();
  });

  it('truncates values beyond the recursion limit', () => {
    let nested: unknown = { safe: 'value' };
    for (let index = 0; index < 10; index += 1) nested = { nested };
    expect(JSON.stringify(redact(nested))).toContain('[TRUNCATED]');
  });
});
