import { parseCorsOrigins, validateEnvironment } from './env.validation';

describe('environment validation', () => {
  it('accepts explicit safe defaults while database connectivity is disabled', () => {
    expect(validateEnvironment({ NEST_DB_ENABLED: 'false' }).NEST_DB_ENABLED).toBe(false);
  });

  it('rejects enabled database defaults and placeholder credentials', () => {
    expect(() => validateEnvironment({ NEST_DB_ENABLED: 'true', NEST_DB_PASSWORD: 'change-me' })).toThrow('explicit non-placeholder');
  });

  it('accepts an enabled database only with explicit settings', () => {
    const value = validateEnvironment({ NEST_DB_ENABLED: 'true', NEST_DB_HOST: 'db.internal', NEST_DB_PORT: '3306', NEST_DB_DATABASE: 'courses_stage', NEST_DB_USERNAME: 'nest_runtime', NEST_DB_PASSWORD: 'long-local-secret', NEST_DB_SSL: 'true' });
    expect(value.NEST_DB_ENABLED).toBe(true);
  });

  it('requires strict explicit HTTP(S) CORS origins', () => {
    expect(parseCorsOrigins('https://app.example.test,http://localhost:8000/')).toEqual(['https://app.example.test', 'http://localhost:8000']);
    expect(() => parseCorsOrigins('https://*.example.test')).toThrow('wildcards');
    expect(() => parseCorsOrigins('https://app.example.test/path')).toThrow('absolute HTTP(S) origin');
  });
});
