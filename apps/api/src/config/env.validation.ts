import * as Joi from 'joi';

const placeholderValues = new Set(['', 'change-me', 'password', 'courses_nestjs', 'courses_nestjs_dev']);

export function parseCorsOrigins(value: string): string[] {
  const origins = value.split(',').map((item) => item.trim()).filter(Boolean);
  if (origins.length === 0) throw new Error('NEST_CORS_ORIGINS must contain at least one explicit origin.');

  return [...new Set(origins.map((origin) => {
    if (origin.includes('*')) throw new Error('NEST_CORS_ORIGINS must not contain wildcards.');
    let url: URL;
    try { url = new URL(origin); } catch { throw new Error(`Invalid CORS origin: ${origin}`); }
    const normalized = origin.endsWith('/') ? origin.slice(0, -1) : origin;
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash || url.origin !== normalized) {
      throw new Error(`CORS origin must be an absolute HTTP(S) origin: ${origin}`);
    }
    return url.origin;
  }))];
}

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  NEST_API_PORT: Joi.number().port().default(3001),
  NEST_DB_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_AUTHORIZATION_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_SETTINGS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_PEOPLE_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_GROUPS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_EXAMS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_FINANCIALS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_REPORTS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_INTEGRATIONS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_RUNTIME_FILE_MANAGER_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_REALTIME_NOTIFICATIONS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_REALTIME_BROADCAST_DRIVER: Joi.string().valid('disabled', 'log', 'pusher').default('disabled'),
  NEST_REALTIME_BROADCAST_TIMEOUT_MS: Joi.number().integer().min(100).max(10_000).default(2000),
  PUSHER_APP_ID: Joi.string().allow('').max(255).default(''),
  PUSHER_APP_KEY: Joi.string().allow('').max(255).default(''),
  PUSHER_APP_SECRET: Joi.string().allow('').max(255).default(''),
  PUSHER_APP_CLUSTER: Joi.string().allow('').max(64).default('mt1'),
  PUSHER_HOST: Joi.string().allow('').max(255).default(''),
  PUSHER_PORT: Joi.number().port().default(443),
  PUSHER_SCHEME: Joi.string().valid('http', 'https').default('https'),
  NEST_PUBLIC_STORAGE_ROOT: Joi.string().trim().min(1).max(4096).default('../../storage/app/public'),
  NEST_PDF_FONT_PATH: Joi.string().trim().min(1).max(4096).default('../../vendor/mpdf/mpdf/ttfonts/DejaVuSans.ttf'),
  NEST_PDF_BOLD_FONT_PATH: Joi.string().trim().min(1).max(4096).default('../../vendor/mpdf/mpdf/ttfonts/DejaVuSans-Bold.ttf'),
  NEST_COMMANDS_CREATE_SESSIONS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_CREATE_SESSIONS_ALLOW_SHARED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_COMMANDS_CREATE_STUDENT_PAYMENTS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_CREATE_STUDENT_PAYMENTS_ALLOW_SHARED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_COMMANDS_CREATE_TEACHER_PAYMENTS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_CREATE_TEACHER_PAYMENTS_ALLOW_SHARED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_COMMANDS_PROMOTE_STUDENTS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_PROMOTE_STUDENTS_ALLOW_SHARED: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_DB_HOST: Joi.string().hostname().default('127.0.0.1'),
  NEST_DB_PORT: Joi.number().port().default(3306),
  NEST_DB_DATABASE: Joi.string().max(128).default('courses_nestjs_dev'),
  NEST_DB_USERNAME: Joi.string().max(128).default('courses_nestjs'),
  NEST_DB_PASSWORD: Joi.string().allow('').default(''),
  NEST_DB_SSL: Joi.boolean().truthy('true').falsy('false').default(false),
  NEST_CORS_ORIGINS: Joi.string().default('http://localhost:8000,http://localhost:5173'),
  NEST_AUTH_SESSION_TTL_SECONDS: Joi.number().integer().min(60).default(7200),
  NEST_AUTH_REMEMBER_TTL_SECONDS: Joi.number().integer().min(60).default(34560000),
  NEST_AUTH_PASSWORD_CONFIRM_TTL_SECONDS: Joi.number().integer().min(60).default(10800),
}).unknown();

export function validateEnvironment(input: Record<string, unknown>): Record<string, unknown> {
  const { error, value } = schema.validate(input, { abortEarly: false, convert: true });
  if (error) throw new Error(`Invalid environment: ${error.message}`);

  if (value.NEST_DB_ENABLED) {
    const required = ['NEST_DB_HOST', 'NEST_DB_PORT', 'NEST_DB_DATABASE', 'NEST_DB_USERNAME', 'NEST_DB_PASSWORD', 'NEST_DB_SSL'];
    const missing = required.filter((key) => input[key] === undefined || placeholderValues.has(String(value[key]).trim().toLowerCase()));
    if (missing.length) throw new Error(`NEST_DB_ENABLED=true requires explicit non-placeholder settings: ${missing.join(', ')}`);
  }
  if (value.NEST_RUNTIME_AUTHORIZATION_ENABLED && !value.NEST_DB_ENABLED) {
    throw new Error('NEST_RUNTIME_AUTHORIZATION_ENABLED=true requires NEST_DB_ENABLED=true.');
  }
  if (value.NEST_RUNTIME_SETTINGS_ENABLED && !value.NEST_RUNTIME_AUTHORIZATION_ENABLED) {
    throw new Error('NEST_RUNTIME_SETTINGS_ENABLED=true requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true.');
  }
  if (value.NEST_RUNTIME_PEOPLE_ENABLED && !value.NEST_RUNTIME_AUTHORIZATION_ENABLED) {
    throw new Error('NEST_RUNTIME_PEOPLE_ENABLED=true requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true.');
  }
  if (value.NEST_RUNTIME_GROUPS_ENABLED && !value.NEST_RUNTIME_AUTHORIZATION_ENABLED) {
    throw new Error('NEST_RUNTIME_GROUPS_ENABLED=true requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true.');
  }
  if (value.NEST_RUNTIME_EXAMS_ENABLED && !value.NEST_RUNTIME_AUTHORIZATION_ENABLED) {
    throw new Error('NEST_RUNTIME_EXAMS_ENABLED=true requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true.');
  }
  if (value.NEST_RUNTIME_FINANCIALS_ENABLED && !value.NEST_RUNTIME_AUTHORIZATION_ENABLED) {
    throw new Error('NEST_RUNTIME_FINANCIALS_ENABLED=true requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true.');
  }
  if (value.NEST_RUNTIME_REPORTS_ENABLED && !value.NEST_RUNTIME_AUTHORIZATION_ENABLED) {
    throw new Error('NEST_RUNTIME_REPORTS_ENABLED=true requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true.');
  }
  if (value.NEST_RUNTIME_INTEGRATIONS_ENABLED && !value.NEST_RUNTIME_AUTHORIZATION_ENABLED) {
    throw new Error('NEST_RUNTIME_INTEGRATIONS_ENABLED=true requires NEST_RUNTIME_AUTHORIZATION_ENABLED=true.');
  }
  if (value.NEST_RUNTIME_FILE_MANAGER_ENABLED && !value.NEST_RUNTIME_INTEGRATIONS_ENABLED) {
    throw new Error('NEST_RUNTIME_FILE_MANAGER_ENABLED=true requires NEST_RUNTIME_INTEGRATIONS_ENABLED=true.');
  }
  if (value.NEST_REALTIME_NOTIFICATIONS_ENABLED && !value.NEST_RUNTIME_INTEGRATIONS_ENABLED) {
    throw new Error('NEST_REALTIME_NOTIFICATIONS_ENABLED=true requires NEST_RUNTIME_INTEGRATIONS_ENABLED=true.');
  }
  if (value.NEST_REALTIME_NOTIFICATIONS_ENABLED && value.NEST_REALTIME_BROADCAST_DRIVER === 'disabled') {
    throw new Error('NEST_REALTIME_NOTIFICATIONS_ENABLED=true requires a log or pusher broadcast driver.');
  }
  if (value.NEST_REALTIME_NOTIFICATIONS_ENABLED && value.NEST_REALTIME_BROADCAST_DRIVER === 'pusher') {
    const missing = ['PUSHER_APP_ID', 'PUSHER_APP_KEY', 'PUSHER_APP_SECRET']
      .filter((key) => String(value[key]).trim() === '');
    if (missing.length) throw new Error(`Pusher realtime requires explicit settings: ${missing.join(', ')}`);
    const pusherHost = String(value.PUSHER_HOST || `api-${value.PUSHER_APP_CLUSTER}.pusher.com`);
    let hostUrl: URL;
    try { hostUrl = new URL(`${value.PUSHER_SCHEME}://${pusherHost}:${value.PUSHER_PORT}`); } catch {
      throw new Error('PUSHER_HOST must be a hostname or IP address.');
    }
    if (hostUrl.hostname !== pusherHost || hostUrl.username || hostUrl.password || hostUrl.pathname !== '/') {
      throw new Error('PUSHER_HOST must be a hostname or IP address.');
    }
  }
  if (value.NEST_COMMANDS_CREATE_SESSIONS_ENABLED && !value.NEST_DB_ENABLED) {
    throw new Error('NEST_COMMANDS_CREATE_SESSIONS_ENABLED=true requires NEST_DB_ENABLED=true.');
  }
  if (value.NEST_COMMANDS_CREATE_STUDENT_PAYMENTS_ENABLED && !value.NEST_DB_ENABLED) {
    throw new Error('NEST_COMMANDS_CREATE_STUDENT_PAYMENTS_ENABLED=true requires NEST_DB_ENABLED=true.');
  }
  if (value.NEST_COMMANDS_CREATE_TEACHER_PAYMENTS_ENABLED && !value.NEST_DB_ENABLED) {
    throw new Error('NEST_COMMANDS_CREATE_TEACHER_PAYMENTS_ENABLED=true requires NEST_DB_ENABLED=true.');
  }
  if (value.NEST_COMMANDS_PROMOTE_STUDENTS_ENABLED && !value.NEST_DB_ENABLED) {
    throw new Error('NEST_COMMANDS_PROMOTE_STUDENTS_ENABLED=true requires NEST_DB_ENABLED=true.');
  }

  parseCorsOrigins(String(value.NEST_CORS_ORIGINS));
  return value;
}
