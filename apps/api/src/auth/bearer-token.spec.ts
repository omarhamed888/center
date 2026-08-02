import { parseBearerToken } from './bearer-token';

describe('parseBearerToken', () => {
  const token = 'A'.repeat(43);
  it('accepts exactly one case-insensitive bearer scheme and base64url token', () => expect(parseBearerToken(`bEaReR ${token}`)).toBe(token));
  it.each(['', `Bearer ${token} `, `Bearer  ${token}`, `Basic ${token}`, `Bearer ${token} x`, `Bearer ${'A'.repeat(42)}`])('rejects malformed bearer headers', (header) => expect(parseBearerToken(header)).toBeUndefined());
});
