/** MySQL GET_LOCK name — no Nest schema / lock table required. */
export const CREATE_SESSIONS_LOCK_KEY = 'nest:create-sessions';

export const CREATE_SESSIONS_DEFAULT_HOMEWORK_STATUS_ID = '1';
export const CREATE_SESSIONS_DEFAULT_STUDENT_BEHAVIOR_ID = '1';
export const CREATE_SESSIONS_DEFAULT_DAILY_STUDY_ID = '1';

/** Shared baseline schema — CLI refuses unless explicitly overridden. */
export const CREATE_SESSIONS_SHARED_SCHEMA_BLOCKLIST = new Set([
  'courses_nestjs_dev',
]);
