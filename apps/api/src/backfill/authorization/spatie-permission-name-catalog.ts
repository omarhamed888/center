/**
 * Documented Spatie permission-name → Nest authorization cell mapping.
 *
 * IDs are environment-specific; Phase 5A dry-run requires explicit
 * guard+id+name rows in the catalog manifest. This table is the name-level
 * contract used when assembling those rows for a disposable rehearsal.
 *
 * Unlisted Spatie names must remain unmapped so dry-run blocks.
 */
export const SPATIE_PERMISSION_NAME_TO_CELL: Readonly<Record<string, string>> = {
  // Settings
  'View Departments': 'settings.departments:view',
  'Create Departments': 'settings.departments:create',
  'Edit Departments': 'settings.departments:update',
  'Delete Departments': 'settings.departments:delete',
  'View Types': 'settings.types:view',
  'Create Types': 'settings.types:create',
  'Edit Types': 'settings.types:update',
  'Delete Types': 'settings.types:delete',
  'View Academic Years': 'settings.academic-years:view',
  'Create Academic Years': 'settings.academic-years:create',
  'Edit Academic Years': 'settings.academic-years:update',
  'Delete Academic Years': 'settings.academic-years:delete',
  'View Study Classes': 'settings.study-classes:view',
  'Create Study Classes': 'settings.study-classes:create',
  'Edit Study Classes': 'settings.study-classes:update',
  'Delete Study Classes': 'settings.study-classes:delete',
  'View Subjects': 'settings.subjects:view',
  'Create Subjects': 'settings.subjects:create',
  'Edit Subjects': 'settings.subjects:update',
  'Delete Subjects': 'settings.subjects:delete',
  'View Classrooms': 'settings.classrooms:view',
  'Create Classrooms': 'settings.classrooms:create',
  'Edit Classrooms': 'settings.classrooms:update',
  'Delete Classrooms': 'settings.classrooms:delete',
  'View Student Behaviors': 'settings.behaviors:view',
  'Create Student Behaviors': 'settings.behaviors:create',
  'Edit Student Behaviors': 'settings.behaviors:update',
  'Delete Student Behaviors': 'settings.behaviors:delete',
  'View Homework Status': 'settings.homework-statuses:view',
  'Create Homework Status': 'settings.homework-statuses:create',
  'Edit Homework Status': 'settings.homework-statuses:update',
  'Delete Homework Status': 'settings.homework-statuses:delete',
  'View Payment Status': 'settings.payment-statuses:view',
  'View Expenses Types': 'settings.expense-types:view',
  'Create Expenses Types': 'settings.expense-types:create',
  'Edit Expenses Types': 'settings.expense-types:update',
  'Delete Expenses Types': 'settings.expense-types:delete',
  'View Grade Setting': 'settings.grades:view',
  'Create Grade Setting': 'settings.grades:create',
  'Edit Grade Setting': 'settings.grades:update',
  'Delete Grade Setting': 'settings.grades:delete',
  'View Daily Studys': 'settings.daily-studies:view',
  'Create Daily Studys': 'settings.daily-studies:create',
  'Edit Daily Studys': 'settings.daily-studies:update',
  'Delete Daily Studys': 'settings.daily-studies:delete',
  'View Total Grades': 'settings.total-grades:view',
  'Create Total Grades': 'settings.total-grades:create',
  'Edit Total Grades': 'settings.total-grades:update',
  'Delete Total Grades': 'settings.total-grades:delete',

  // People
  'View Teachers': 'people.teachers:view',
  'Create Teachers': 'people.teachers:create',
  'Edit Teachers': 'people.teachers:update',
  'Delete Teachers': 'people.teachers:delete',
  'View Students': 'people.students:view',
  'Create Students': 'people.students:create',
  'Edit Students': 'people.students:update',
  'Delete Students': 'people.students:delete',

  // Groups
  'View Groups': 'groups.groups:view',
  'Create Groups': 'groups.groups:create',
  'Edit Groups': 'groups.groups:update',
  'Delete Groups': 'groups.groups:delete',
  'View Students Groups': 'groups.student-groups:view',
  'Create Students Groups': 'groups.student-groups:create',
  'Edit Students Groups': 'groups.student-groups:update',
  'Delete Students Groups': 'groups.student-groups:delete',
  'View Group Schedules': 'groups.group-schedules:view',
  'Create Group Schedules': 'groups.group-schedules:create',
  'Edit Group Schedules': 'groups.group-schedules:update',
  'Delete Group Schedules': 'groups.group-schedules:delete',
  'View Group Sessions': 'groups.group-sessions:view',
  'Create Group Sessions': 'groups.group-sessions:create',
  'Edit Group Sessions': 'groups.group-sessions:update',
  'Delete Group Sessions': 'groups.group-sessions:delete',
  'Edit Students Attendance': 'groups.group-sessions:attendance',

  // Exams
  'View Exam Enrollment': 'exams.exam-enrollments:view',
  'Create Exam Enrollment': 'exams.exam-enrollments:create',
  'Edit Exam Enrollment': 'exams.exam-enrollments:update',
  'Delete Exam Enrollment': 'exams.exam-enrollments:delete',
  'View Exam Grades': 'exams.exam-grades:view',
  'Create Exam Grades': 'exams.exam-grades:update',
  'Edit Exam Grades': 'exams.exam-grades:update',
  'Delete Exam Grades': 'exams.exam-grades:delete',

  // Financials
  'View Student Transactions': 'financials.student-transactions:view',
  'Create Student Transactions': 'financials.student-transactions:create',
  'Edit Student Transactions': 'financials.student-transactions:update',
  'Delete Student Transactions': 'financials.student-transactions:delete',
  'View Teacher Transactions': 'financials.teacher-transactions:view',
  'Create Teacher Transactions': 'financials.teacher-transactions:create',
  'Edit Teacher Transactions': 'financials.teacher-transactions:update',
  'Delete Teacher Transactions': 'financials.teacher-transactions:delete',
  'View Expenses': 'financials.expenses:view',
  'Create Expenses': 'financials.expenses:create',
  'Edit Expenses': 'financials.expenses:update',
  'Delete Expenses': 'financials.expenses:delete',

  // Reports (Phase 7.6 documented mappings)
  'View Track Financials Report': 'reports.track-financials:view',
  'View Student Payment Report': 'reports.students-payments:view',
  'View Student Attendance Report': 'reports.attendance-absence:view',
  'View Students Grades Report': 'reports.students-grades:view',
  'View Student Daily Follow Up Report': 'reports.daily-follow-up:view',
  'View Schedules Report': 'reports.schedules:view',
  'View Full Report': 'reports.full-report:view',
};

export function resolveSpatiePermissionCell(legacyPermissionName: string): string | null {
  return SPATIE_PERMISSION_NAME_TO_CELL[legacyPermissionName] ?? null;
}
