/** MySQL GET_LOCK name — no Nest schema / lock table required. */
export const CREATE_STUDENT_PAYMENTS_LOCK_KEY = 'nest:create-student-payments';

/** Shared baseline schema — CLI refuses unless explicitly overridden. */
export const CREATE_STUDENT_PAYMENTS_SHARED_SCHEMA_BLOCKLIST = new Set([
  'courses_nestjs_dev',
]);

/** Laravel `getPaymentType()` must equal this for generation to run. */
export const CREATE_STUDENT_PAYMENTS_REQUIRED_TYPE = 'monthly';
