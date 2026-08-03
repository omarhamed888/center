/** MySQL GET_LOCK name — no Nest schema / lock table required. */
export const PROMOTE_STUDENTS_LOCK_KEY = 'nest:promote-students';

/** Shared baseline schema — CLI refuses unless explicitly overridden. */
export const PROMOTE_STUDENTS_SHARED_SCHEMA_BLOCKLIST = new Set([
  'courses_nestjs_dev',
]);

/** Laravel: study_class_id >= 6 graduates (no new group assignment). */
export const PROMOTE_STUDENTS_GRADUATION_CLASS_ID = 6;

/** Locale used by Laravel PromoteStudentsToNextClass for group name matching. */
export const PROMOTE_STUDENTS_GROUP_NAME_LOCALE = 'ar';
