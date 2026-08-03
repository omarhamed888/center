import { parseCorsOrigins, validateEnvironment } from './env.validation';

describe('environment validation', () => {
  it('accepts explicit safe defaults while database connectivity is disabled', () => {
    const value = validateEnvironment({ NEST_DB_ENABLED: 'false' });
    expect(value.NEST_DB_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_AUTHORIZATION_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_SETTINGS_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_PEOPLE_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_GROUPS_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_EXAMS_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_FINANCIALS_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_REPORTS_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_INTEGRATIONS_ENABLED).toBe(false);
    expect(value.NEST_RUNTIME_FILE_MANAGER_ENABLED).toBe(false);
    expect(value.NEST_REALTIME_NOTIFICATIONS_ENABLED).toBe(false);
    expect(value.NEST_PUBLIC_STORAGE_ROOT).toBe('../../storage/app/public');
    expect(value.NEST_COMMANDS_CREATE_SESSIONS_ENABLED).toBe(false);
    expect(value.NEST_COMMANDS_CREATE_STUDENT_PAYMENTS_ENABLED).toBe(false);
    expect(value.NEST_COMMANDS_CREATE_TEACHER_PAYMENTS_ENABLED).toBe(false);
    expect(value.NEST_COMMANDS_PROMOTE_STUDENTS_ENABLED).toBe(false);
  });

  it('rejects runtime authorization unless database connectivity is explicitly enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'false',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'true',
    })).toThrow('requires NEST_DB_ENABLED=true');
  });

  it('rejects settings runtime unless authorization runtime is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'false',
      NEST_RUNTIME_SETTINGS_ENABLED: 'true',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true');
  });

  it('rejects people runtime unless authorization runtime is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'false',
      NEST_RUNTIME_PEOPLE_ENABLED: 'true',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true');
  });

  it('rejects groups runtime unless authorization runtime is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'false',
      NEST_RUNTIME_GROUPS_ENABLED: 'true',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true');
  });

  it('rejects exams runtime unless authorization runtime is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'false',
      NEST_RUNTIME_EXAMS_ENABLED: 'true',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true');
  });

  it('rejects financials runtime unless authorization runtime is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'false',
      NEST_RUNTIME_FINANCIALS_ENABLED: 'true',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true');
  });

  it('rejects reports runtime unless authorization runtime is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'false',
      NEST_RUNTIME_REPORTS_ENABLED: 'true',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true');
  });

  it('rejects integrations runtime unless authorization runtime is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'false',
      NEST_RUNTIME_INTEGRATIONS_ENABLED: 'true',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true');
  });

  it('rejects file-manager runtime unless integrations runtime is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'false',
      NEST_RUNTIME_FILE_MANAGER_ENABLED: 'true',
    })).toThrow('requires NEST_RUNTIME_INTEGRATIONS_ENABLED=true');
  });

  it('rejects realtime notifications without integrations or a concrete driver', () => {
    expect(() => validateEnvironment({
      NEST_REALTIME_NOTIFICATIONS_ENABLED: 'true',
      NEST_REALTIME_BROADCAST_DRIVER: 'log',
    })).toThrow('requires NEST_RUNTIME_INTEGRATIONS_ENABLED=true');
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'true',
      NEST_RUNTIME_INTEGRATIONS_ENABLED: 'true',
      NEST_REALTIME_NOTIFICATIONS_ENABLED: 'true',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('requires a log or pusher broadcast driver');
  });

  it('requires Pusher credentials when the realtime pusher driver is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'true',
      NEST_RUNTIME_AUTHORIZATION_ENABLED: 'true',
      NEST_RUNTIME_INTEGRATIONS_ENABLED: 'true',
      NEST_REALTIME_NOTIFICATIONS_ENABLED: 'true',
      NEST_REALTIME_BROADCAST_DRIVER: 'pusher',
      NEST_DB_HOST: 'db.internal',
      NEST_DB_PORT: '3306',
      NEST_DB_DATABASE: 'courses_stage',
      NEST_DB_USERNAME: 'nest_runtime',
      NEST_DB_PASSWORD: 'long-local-secret',
      NEST_DB_SSL: 'true',
    })).toThrow('PUSHER_APP_ID');
  });

  it('rejects create-sessions command flag unless database connectivity is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'false',
      NEST_COMMANDS_CREATE_SESSIONS_ENABLED: 'true',
    })).toThrow('requires NEST_DB_ENABLED=true');
  });

  it('rejects create-student-payments command flag unless database connectivity is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'false',
      NEST_COMMANDS_CREATE_STUDENT_PAYMENTS_ENABLED: 'true',
    })).toThrow('requires NEST_DB_ENABLED=true');
  });

  it('rejects create-teacher-payments command flag unless database connectivity is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'false',
      NEST_COMMANDS_CREATE_TEACHER_PAYMENTS_ENABLED: 'true',
    })).toThrow('requires NEST_DB_ENABLED=true');
  });

  it('rejects promote-students command flag unless database connectivity is enabled', () => {
    expect(() => validateEnvironment({
      NEST_DB_ENABLED: 'false',
      NEST_COMMANDS_PROMOTE_STUDENTS_ENABLED: 'true',
    })).toThrow('requires NEST_DB_ENABLED=true');
  });

  it('rejects enabled database defaults and placeholder credentials', () => {
    expect(() => validateEnvironment({ NEST_DB_ENABLED: 'true', NEST_DB_PASSWORD: 'change-me' })).toThrow('explicit non-placeholder');
  });

  it('accepts an enabled database only with explicit settings', () => {
    const value = validateEnvironment({ NEST_DB_ENABLED: 'true', NEST_RUNTIME_AUTHORIZATION_ENABLED: 'true', NEST_DB_HOST: 'db.internal', NEST_DB_PORT: '3306', NEST_DB_DATABASE: 'courses_stage', NEST_DB_USERNAME: 'nest_runtime', NEST_DB_PASSWORD: 'long-local-secret', NEST_DB_SSL: 'true' });
    expect(value.NEST_DB_ENABLED).toBe(true);
    expect(value.NEST_RUNTIME_AUTHORIZATION_ENABLED).toBe(true);
  });

  it('requires strict explicit HTTP(S) CORS origins', () => {
    expect(parseCorsOrigins('https://app.example.test,http://localhost:8000/')).toEqual(['https://app.example.test', 'http://localhost:8000']);
    expect(() => parseCorsOrigins('https://*.example.test')).toThrow('wildcards');
    expect(() => parseCorsOrigins('https://app.example.test/path')).toThrow('absolute HTTP(S) origin');
  });
});
