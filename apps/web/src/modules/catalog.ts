/**
 * Admin module catalog mirroring Laravel sidebar:
 * D:\1Repos\courses\resources\views\admin\partials\sidebar.blade.php
 */

export type CreateField =
  | {
      key: string;
      label: string;
      type: 'text' | 'number' | 'date' | 'color' | 'password' | 'email' | 'month' | 'time';
      required?: boolean;
      hint?: string;
      placeholder?: string;
      pattern?: string;
      minLength?: number;
      maxLength?: number;
      inputMode?: 'text' | 'decimal' | 'numeric' | 'tel' | 'email';
    }
  | { key: string; label: string; type: 'select'; required?: boolean; options: { value: string; label: string }[]; optionsKey?: never }
  | { key: string; label: string; type: 'select'; required?: boolean; optionsKey: OptionsKey; options?: never }
  | { key: string; label: string; type: 'multiselect'; required?: boolean; optionsKey: OptionsKey }
  | { key: string; label: string; type: 'checkbox' }
  | { key: string; label: string; type: 'textarea'; required?: boolean };

export type OptionsKey =
  | 'departments'
  | 'academicYears'
  | 'studyClasses'
  | 'classrooms'
  | 'subjects'
  | 'teachers'
  | 'students'
  | 'groups'
  | 'types'
  | 'paymentStatuses'
  | 'studentPaymentStatuses'
  | 'expenseTypes'
  | 'gradeSettings'
  | 'homeworkStatuses'
  | 'behaviors'
  | 'dailyStudies'
  | 'adminRoles'
  | 'teacherRoles'
  | 'studentRoles';

export type CrudModule = {
  kind: 'crud';
  path: string;
  label: string;
  group: string;
  apiPath: string;
  subtitle: string;
  createFields: CreateField[];
  mapCreate?: (values: Record<string, string | boolean>) => Record<string, unknown>;
  supportsChangeActive?: boolean;
  supportsDelete?: boolean;
  columns?: string[];
  /** Hidden from sidebar when not in PHP sidebar (routes still work). */
  hideFromNav?: boolean;
};

export type CustomModule = {
  kind: 'custom';
  path: string;
  label: string;
  group: string;
  nestBacked?: boolean;
  note?: string;
  hideFromNav?: boolean;
};

export type ReportModule = {
  kind: 'report';
  path: string;
  label: string;
  group: string;
  apiPath: string | null;
  subtitle: string;
  hasPdf?: boolean;
  /** Nest has dedicated /pdf only when apiPath is a real reports/* surface */
  nestPdf?: boolean;
  filterFields?: CreateField[];
  hideFromNav?: boolean;
};

export type AppModule = CrudModule | CustomModule | ReportModule;

/**
 * Map sidebar path → existing Nest AuthorizationCell resource key (action = view).
 * Derived from controller @AuthorizationCell usage — no new cells.
 * Reports/sheets intentionally reuse CRUD/report cells already enforced by Nest.
 */
export const MODULE_VIEW_CELLS: Record<string, string> = {
  '/': 'authorization.system',
  '/users/roles': 'authorization.roles',
  '/users/admins': 'people.admins',
  '/users/teachers': 'people.teachers',
  '/users/students': 'people.students',
  '/settings': 'authorization.system',
  '/settings/languages': 'settings.languages',
  '/settings/smtp': 'settings.general',
  '/settings/firebase': 'settings.general',
  '/settings/file-manager': 'integrations.file-manager',
  '/settings/departments': 'settings.departments',
  '/settings/study-classes': 'settings.study-classes',
  '/settings/subjects': 'settings.subjects',
  '/settings/classrooms': 'settings.classrooms',
  '/settings/student-behaviors': 'settings.behaviors',
  '/settings/daily-studies': 'settings.daily-studies',
  '/settings/types': 'settings.types',
  '/settings/homework-status': 'settings.homework-statuses',
  '/settings/expenses-types': 'settings.expense-types',
  '/settings/payment-status': 'settings.payment-statuses',
  '/settings/academic-years': 'settings.academic-years',
  '/settings/grade-settings': 'settings.grades',
  '/settings/total-grades': 'settings.total-grades',
  '/settings/subject-grades': 'settings.subject-grades',
  '/student-affairs/groups': 'groups.groups',
  '/student-affairs/group-schedules': 'groups.group-schedules',
  '/student-affairs/student-groups': 'groups.student-groups',
  '/student-affairs/group-sessions': 'groups.group-sessions',
  '/student-affairs/exam-enrollment': 'exams.exam-enrollments',
  '/student-affairs/exam-grade': 'exams.exam-grades',
  '/financial/expenses': 'financials.expenses',
  '/financial/group-transactions': 'financials.group-transactions',
  '/financial/student-transactions': 'financials.student-transactions',
  '/financial/teacher-group-transactions': 'financials.teacher-transactions',
  '/reports/center-expenses': 'financials.expenses',
  '/reports/students-payments': 'reports.students-payments',
  '/reports/teachers-payments': 'financials.teacher-transactions',
  '/reports/attendance-absence': 'reports.attendance-absence',
  '/reports/daily-follow-up': 'reports.daily-follow-up',
  '/reports/students-without-groups': 'people.students',
  '/reports/students-with-groups': 'people.students',
  '/reports/students-grades': 'reports.students-grades',
  '/reports/students': 'people.students',
  '/reports/teachers': 'people.teachers',
  '/reports/schedules': 'reports.schedules',
  '/reports/statistics': 'reports.track-financials',
  '/reports/track-financials': 'reports.track-financials',
  '/reports/full-report': 'reports.full-report',
  '/reports/student-in-all-groups': 'groups.student-groups',
  '/reports/exam-grades': 'exams.exam-grades',
  '/reports/monthly-student': 'reports.full-report',
  '/sheets/transaction': 'financials.expenses',
  '/sheets/exam-grades': 'exams.exam-grades',
  '/sheets/attendance': 'reports.attendance-absence',
  '/sheets/students': 'people.students',
  '/sheets/late-dues': 'financials.student-transactions',
  '/sheets/students-codes': 'people.students',
  '/authorization/job-titles': 'authorization.job_titles',
  '/authorization/principals': 'authorization.principals',
  '/authorization/audit': 'authorization.audit',
  '/authorization/commands': 'authorization.roles',
  '/authorization/roles': 'authorization.roles',
  '/integrations/notifications': 'integrations.notifications',
};

/** Arabic headers for common CRUD/list column keys. */
export const COLUMN_LABELS: Record<string, string> = {
  id: 'المعرّف',
  name: 'الاسم',
  code: 'الكود',
  active: 'نشط',
  locale: 'اللغة',
  color: 'اللون',
  section: 'القسم',
  start_date: 'تاريخ البداية',
  end_date: 'تاريخ النهاية',
  from_date: 'من تاريخ',
  to_date: 'إلى تاريخ',
  phone: 'الهاتف',
  email: 'البريد',
  user_name: 'اسم المستخدم',
  user_id: 'المستخدم',
  role: 'الدور',
  value: 'القيمة',
  note: 'ملاحظة',
  description: 'الوصف',
  title: 'العنوان',
  message: 'الرسالة',
  created_at: 'أُنشئ',
  updated_at: 'عُدّل',
  // People
  student_id: 'معرّف الطالب',
  student_name: 'اسم الطالب',
  student_code: 'كود الطالب',
  student_number: 'عدد الطلاب',
  teacher_id: 'معرّف المعلم',
  teacher_name: 'اسم المعلم',
  teacher_code: 'كود المعلم',
  // Groups & academic
  group_id: 'معرّف المجموعة',
  group_name: 'المجموعة',
  academic_year_id: 'معرّف العام الدراسي',
  academic_year_name: 'العام الدراسي',
  subject_id: 'معرّف المادة',
  subject_name: 'المادة',
  classroom_id: 'معرّف القاعة',
  classroom_name: 'القاعة',
  department_id: 'معرّف الشعبة',
  department_name: 'الشعبة',
  study_class_id: 'معرّف المرحلة',
  study_class_name: 'المرحلة الدراسية',
  type_id: 'معرّف النوع',
  type_name: 'النوع',
  // Sessions & attendance
  group_session_id: 'معرّف الحصة',
  session_date: 'تاريخ الحصة',
  start_time: 'وقت البداية',
  end_time: 'وقت النهاية',
  attendance_status: 'حالة الحضور',
  homework_status: 'حالة الواجب',
  homework_status_id: 'معرّف حالة الواجب',
  homework_status_name: 'حالة الواجب',
  behavior: 'السلوك',
  student_behavior_id: 'معرّف السلوك',
  student_behavior_name: 'سلوك الطالب',
  daily_study_id: 'معرّف المذاكرة',
  daily_study_name: 'المذاكرة اليومية',
  // Financial
  amount: 'المبلغ',
  paid: 'المدفوع',
  remain: 'المتبقي',
  payment_status: 'حالة الدفع',
  payment_status_id: 'معرّف حالة الدفع',
  payment_status_name: 'حالة الدفع',
  payment_type: 'نوع الدفع',
  payment_date: 'تاريخ الدفع',
  payment_student: 'رسوم الطالب',
  month: 'الشهر',
  billing_month: 'شهر الفاتورة',
  finance_date: 'التاريخ',
  expenses_type_id: 'معرّف نوع المصروف',
  expenses_type_name: 'نوع المصروف',
  discounted: 'الخصم',
  bonus: 'المكافأة',
  total: 'الإجمالي',
  total_amount: 'إجمالي المبلغ',
  total_bonus: 'إجمالي الحوافز',
  total_paid: 'إجمالي المدفوع',
  total_remain: 'إجمالي المتبقي',
  total_total: 'صافي المستحق',
  total_discounted: 'إجمالي الخصم',
  remain_sum: 'مجموع المتبقي',
  // Exams & grades
  grade: 'الدرجة',
  max_grade: 'الدرجة العظمى',
  final_grade: 'الدرجة النهائية',
  grading_type: 'نوع التقدير',
  ratings: 'التقديرات',
  grades: 'التقديرات',
  bands: 'النطاقات',
  min_value: 'الحد الأدنى',
  max_value: 'الحد الأقصى',
  grade_settings_id: 'معرّف التقدير',
  grade_settings_name: 'التقدير',
  student_grade_count: 'عدد درجات الطلاب',
  exam_id: 'معرّف الامتحان',
  exam_name: 'اسم الامتحان',
  test_id: 'معرّف الاختبار',
  test_date: 'تاريخ الاختبار',
  exam_enrollment_id: 'معرّف تسجيل الامتحان',
  // Files & integrations
  path: 'المسار',
  size: 'الحجم',
  type: 'النوع',
  is_directory: 'مجلد',
  modified_at: 'تاريخ التعديل',
  seen: 'مقروء',
  read_at: 'تاريخ القراءة',
  sent_at: 'تاريخ الإرسال',
  body: 'المحتوى',
  key: 'المفتاح',
  default: 'افتراضي',
  direction: 'الاتجاه',
  // Authorization
  principal_id: 'معرّف المسؤول',
  job_title_id: 'المسمى الوظيفي',
  day: 'اليوم',
  weekday: 'يوم الأسبوع',
};

export function columnLabel(key: string): string {
  return COLUMN_LABELS[key] ?? key;
}

export function cellPermissionKey(resourceKey: string, actionKey = 'view'): string {
  return `${resourceKey}:${actionKey}`;
}

export function uniqueNavViewCells(): Array<{ resourceKey: string; actionKey: 'view' }> {
  const seen = new Set<string>();
  const out: Array<{ resourceKey: string; actionKey: 'view' }> = [];
  for (const resourceKey of Object.values(MODULE_VIEW_CELLS)) {
    if (seen.has(resourceKey)) continue;
    seen.add(resourceKey);
    out.push({ resourceKey, actionKey: 'view' });
  }
  return out;
}

export const G = {
  main: 'الرئيسية',
  users: 'المستخدمين وصلاحيات',
  settings: 'الإعدادات',
  affairs: 'إدارة شئون الطلاب',
  financial: 'الاداره المالية',
  reports: 'التقارير',
  sheets: 'ادارة الشيتات',
  authz: 'التفويض (Nest)',
} as const;

const nameField = (extra: CreateField[] = []): CreateField[] => [
  { key: 'name', label: 'الاسم', type: 'text', required: true },
  ...extra,
];

const nameColor: CreateField[] = [
  { key: 'name', label: 'الاسم', type: 'text', required: true },
  { key: 'color', label: 'اللون', type: 'color', required: true },
];

export const modules: AppModule[] = [
  // Main
  { kind: 'custom', path: '/', label: 'لوحة التحكم', group: G.main, nestBacked: true },

  // Users & Roles (PHP sidebar order)
  { kind: 'custom', path: '/users/roles', label: 'الصلاحيات', group: G.users, nestBacked: true },
  { kind: 'custom', path: '/users/admins', label: 'المدراء', group: G.users, nestBacked: true },
  { kind: 'custom', path: '/users/teachers', label: 'المدرسين', group: G.users, nestBacked: true },
  { kind: 'custom', path: '/users/students', label: 'الطلاب', group: G.users, nestBacked: true },

  // Settings hub: keep the sidebar simple; individual routes remain available from the hub.
  { kind: 'custom', path: '/settings', label: 'الإعدادات', group: G.settings, nestBacked: true },

  // General Settings
  { kind: 'custom', path: '/settings/languages', label: 'إعدادات اللغة', group: G.settings, nestBacked: true },
  { kind: 'custom', path: '/settings/smtp', label: 'إعداد بروتوكول البريد', group: G.settings, nestBacked: true },
  { kind: 'custom', path: '/settings/firebase', label: 'إعدادات Firebase', group: G.settings, nestBacked: true },
  { kind: 'custom', path: '/settings/file-manager', label: 'إدارة الملفات', group: G.settings, nestBacked: true },
  {
    kind: 'crud',
    path: '/settings/departments',
    label: 'إعدادات الشعب',
    group: G.settings,
    apiPath: '/settings/departments',
    subtitle: 'الأقسام / الشعب',
    createFields: nameField(),
    supportsChangeActive: true,
    supportsDelete: true,
    columns: ['id', 'name', 'active'],
  },
  {
    kind: 'crud',
    path: '/settings/study-classes',
    label: 'إعدادات المرحلة الدراسية',
    group: G.settings,
    apiPath: '/settings/study-classes',
    subtitle: 'الصفوف / المراحل',
    createFields: nameField(),
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'custom',
    path: '/settings/subjects',
    label: 'إعدادات المواد الدراسية',
    group: G.settings,
    nestBacked: true,
  },
  {
    kind: 'crud',
    path: '/settings/classrooms',
    label: 'إعدادات القاعات الدراسية',
    group: G.settings,
    apiPath: '/settings/classrooms',
    subtitle: 'القاعات',
    createFields: nameField(),
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'crud',
    path: '/settings/student-behaviors',
    label: 'إعدادات سلوكيات الطالب',
    group: G.settings,
    apiPath: '/settings/behaviors',
    subtitle: 'سلوكيات الطالب',
    createFields: nameColor,
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'crud',
    path: '/settings/daily-studies',
    label: 'اعدادات المذاكرة اليومية',
    group: G.settings,
    apiPath: '/settings/daily-studies',
    subtitle: 'المذاكرة اليومية',
    createFields: nameColor,
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'crud',
    path: '/settings/types',
    label: 'أعدادات الأنواع',
    group: G.settings,
    apiPath: '/settings/types',
    subtitle: 'أنواع الطلاب',
    createFields: nameField(),
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'crud',
    path: '/settings/homework-status',
    label: 'أعدادات حالة الواجب',
    group: G.settings,
    apiPath: '/settings/homework-statuses',
    subtitle: 'حالات الواجب',
    createFields: nameColor,
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'crud',
    path: '/settings/expenses-types',
    label: 'أعدادات أنواع المصروفات',
    group: G.settings,
    apiPath: '/settings/expense-types',
    subtitle: 'أنواع المصروفات',
    createFields: nameField(),
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'crud',
    path: '/settings/payment-status',
    label: 'أعدادات حالات الدفع',
    group: G.settings,
    apiPath: '/settings/payment-statuses',
    subtitle: 'حالات الدفع',
    createFields: nameColor,
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'crud',
    path: '/settings/academic-years',
    label: 'إعدادات العام الدراسي',
    group: G.settings,
    apiPath: '/settings/academic-years',
    subtitle: 'الأعوام الدراسية',
    createFields: [
      { key: 'name', label: 'الاسم', type: 'text', required: true },
      { key: 'start_date', label: 'تاريخ البداية', type: 'date', required: true },
      { key: 'end_date', label: 'تاريخ النهاية', type: 'date', required: true },
    ],
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'crud',
    path: '/settings/grade-settings',
    label: 'اعدادات درجات الإمتحانات',
    group: G.settings,
    apiPath: '/settings/grades',
    subtitle: 'تسميات درجات الامتحان',
    createFields: nameColor,
    supportsChangeActive: true,
    supportsDelete: true,
  },
  {
    kind: 'custom',
    path: '/settings/total-grades',
    label: 'اعدادات تقديرات المجموع الكلى',
    group: G.settings,
    nestBacked: true,
  },
  // PHP sidebar has Subject Grades commented out; keep route wired but hide from default nav.
  {
    kind: 'custom',
    path: '/settings/subject-grades',
    label: 'اعدادات درجات المواد',
    group: G.settings,
    nestBacked: true,
    hideFromNav: true,
  },

  // Student Affairs
  { kind: 'custom', path: '/student-affairs/groups', label: 'المجموعات', group: G.affairs, nestBacked: true },
  { kind: 'custom', path: '/student-affairs/group-schedules', label: 'مواعيد المجموعات', group: G.affairs, nestBacked: true },
  { kind: 'custom', path: '/student-affairs/student-groups', label: 'مجموعات الطلاب', group: G.affairs, nestBacked: true },
  { kind: 'custom', path: '/student-affairs/group-sessions', label: 'الحصص و المتابعة اليومية', group: G.affairs, nestBacked: true },
  { kind: 'custom', path: '/student-affairs/exam-enrollment', label: 'تسجيل الامتحانات', group: G.affairs, nestBacked: true },
  { kind: 'custom', path: '/student-affairs/exam-grade', label: 'درجات الامتحانات', group: G.affairs, nestBacked: true },

  // Financial
  { kind: 'custom', path: '/financial/expenses', label: 'المصروفات', group: G.financial, nestBacked: true },
  { kind: 'custom', path: '/financial/group-transactions', label: 'معاملات بالمجموعة', group: G.financial, nestBacked: true },
  { kind: 'custom', path: '/financial/student-transactions', label: 'معاملات بالطالب', group: G.financial, nestBacked: true },
  { kind: 'custom', path: '/financial/teacher-group-transactions', label: 'دفع المدرسين بالمجموعة', group: G.financial, nestBacked: true },

  // Reports (PHP order) — Nest-native keep apiPath; missing Nest use clientFallback
  {
    kind: 'report',
    path: '/reports/center-expenses',
    label: 'تقرير المصروفات',
    group: G.reports,
    apiPath: '/reports/center-expenses',
    subtitle: 'Nest GET /reports/center-expenses',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'from_date', label: 'من', type: 'date' },
      { key: 'to_date', label: 'إلى', type: 'date' },
      { key: 'expenses_type_id', label: 'نوع المصروف', type: 'select', optionsKey: 'expenseTypes' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/students-payments',
    label: 'تقرير مدفوعات الطلاب',
    group: G.reports,
    apiPath: '/reports/students-payments',
    subtitle: 'Nest GET /reports/students-payments',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'group_id', label: 'المجموعة', type: 'select', optionsKey: 'groups' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/teachers-payments',
    label: 'تقرير مدفوعات المعلمين',
    group: G.reports,
    apiPath: '/reports/teachers-payments',
    subtitle: 'Nest GET /reports/teachers-payments',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'billing_month', label: 'شهر الفاتورة', type: 'month' },
      { key: 'start_date', label: 'من', type: 'date' },
      { key: 'end_date', label: 'إلى', type: 'date' },
      { key: 'name', label: 'المعلم / الكود', type: 'text' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/attendance-absence',
    label: 'تقرير الحضور و الغياب',
    group: G.reports,
    apiPath: '/reports/attendance-absence',
    subtitle: 'Nest GET /reports/attendance-absence',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'group_id', label: 'المجموعة', type: 'select', optionsKey: 'groups' },
      { key: 'month', label: 'الشهر', type: 'month' },
      {
        key: 'attendance_status',
        label: 'الحالة',
        type: 'select',
        options: [
          { value: 'all', label: 'الكل' },
          { value: 'present', label: 'حاضر' },
          { value: 'absent', label: 'غائب' },
        ],
      },
    ],
  },
  {
    kind: 'report',
    path: '/reports/daily-follow-up',
    label: 'تقرير المتابعة اليومية للطلاب',
    group: G.reports,
    apiPath: '/reports/daily-follow-up',
    subtitle: 'Nest GET /reports/daily-follow-up',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'group_id', label: 'المجموعة', type: 'select', optionsKey: 'groups' },
      { key: 'month', label: 'الشهر', type: 'month' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/students-without-groups',
    label: 'تقرير طلاب بدون مجموعة',
    group: G.reports,
    apiPath: '/reports/students-without-groups',
    subtitle: 'Nest GET /reports/students-without-groups',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/students-with-groups',
    label: 'تقرير طلاب بمجموعة',
    group: G.reports,
    apiPath: '/reports/students-with-groups',
    subtitle: 'Nest GET /reports/students-with-groups',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/students-grades',
    label: 'تقرير درجات الطلاب',
    group: G.reports,
    apiPath: '/reports/students-grades',
    subtitle: 'Nest GET /reports/students-grades',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'group_id', label: 'المجموعة', type: 'select', optionsKey: 'groups' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/students',
    label: 'تقرير الطلاب',
    group: G.reports,
    apiPath: '/reports/students',
    subtitle: 'Nest GET /reports/students',
    hasPdf: true,
    nestPdf: true,
  },
  {
    kind: 'report',
    path: '/reports/teachers',
    label: 'تقرير المعلمين',
    group: G.reports,
    apiPath: '/reports/teachers',
    subtitle: 'Nest GET /reports/teachers',
    hasPdf: true,
    nestPdf: true,
  },
  {
    kind: 'report',
    path: '/reports/schedules',
    label: 'تقرير الجداول الدراسية',
    group: G.reports,
    apiPath: '/reports/schedules',
    subtitle: 'Nest GET /reports/schedules',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'group_id', label: 'المجموعة', type: 'select', optionsKey: 'groups' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/statistics',
    label: 'تقرير الإحصائيات',
    group: G.reports,
    apiPath: '/reports/statistics',
    subtitle: 'Nest GET /reports/statistics',
    hasPdf: true,
    nestPdf: true,
  },
  {
    kind: 'report',
    path: '/reports/track-financials',
    label: 'تقرير تتبع المعاملات المالية',
    group: G.reports,
    apiPath: '/reports/track-financials',
    subtitle: 'Nest GET /reports/track-financials',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'from_date', label: 'من', type: 'date' },
      { key: 'to_date', label: 'إلى', type: 'date' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/full-report',
    label: 'تقرير شامل لمتابعة الطالب',
    group: G.reports,
    apiPath: '/reports/full-report',
    subtitle: 'Nest GET /reports/full-report',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'group_id', label: 'المجموعة', type: 'select', optionsKey: 'groups' },
      { key: 'student_id', label: 'الطالب', type: 'select', optionsKey: 'students' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/student-in-all-groups',
    label: 'تقرير للطالب فى كل المجموعات',
    group: G.reports,
    apiPath: '/reports/student-in-all-groups',
    subtitle: 'Nest GET /reports/student-in-all-groups',
    hasPdf: true,
    nestPdf: true,
    filterFields: [{ key: 'student_id', label: 'الطالب', type: 'select', optionsKey: 'students' }],
  },
  {
    kind: 'report',
    path: '/reports/exam-grades',
    label: 'تقرير درجات الامتحانات',
    group: G.reports,
    apiPath: '/reports/exam-grades',
    subtitle: 'Nest GET /reports/exam-grades',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'group_id', label: 'المجموعة', type: 'select', optionsKey: 'groups' },
    ],
  },
  {
    kind: 'report',
    path: '/reports/monthly-student',
    label: 'تقرير الطالب الشهرى',
    group: G.reports,
    apiPath: '/reports/monthly-student',
    subtitle: 'Nest GET /reports/monthly-student (full-report + month + student_id)',
    hasPdf: true,
    nestPdf: true,
    filterFields: [
      { key: 'academic_year_id', label: 'العام الدراسي', type: 'select', optionsKey: 'academicYears' },
      { key: 'group_id', label: 'المجموعة', type: 'select', optionsKey: 'groups' },
      { key: 'student_id', label: 'الطالب', type: 'select', optionsKey: 'students' },
      { key: 'month', label: 'الشهر', type: 'month' },
    ],
  },

  // Sheets
  { kind: 'custom', path: '/sheets/transaction', label: 'شيت المصروفات', group: G.sheets, nestBacked: true },
  { kind: 'custom', path: '/sheets/exam-grades', label: 'شيت درجات الامتحانات', group: G.sheets, nestBacked: true },
  { kind: 'custom', path: '/sheets/attendance', label: 'شيت الغياب', group: G.sheets, nestBacked: true },
  { kind: 'custom', path: '/sheets/students', label: 'شيت بأسماء الطلاب', group: G.sheets, nestBacked: true },
  { kind: 'custom', path: '/sheets/late-dues', label: 'شيت الاستحقاقات المتأخرة', group: G.sheets, nestBacked: true },
  { kind: 'custom', path: '/sheets/students-codes', label: 'شيت أكواد الطلاب', group: G.sheets, nestBacked: true },

  // Nest authorization extras — NOT in PHP sidebar (kept as routes only).
  { kind: 'custom', path: '/authorization/job-titles', label: 'المسميات الوظيفية', group: G.authz, nestBacked: true, hideFromNav: true },
  { kind: 'custom', path: '/authorization/principals', label: 'المسؤولون', group: G.authz, nestBacked: true, hideFromNav: true },
  { kind: 'custom', path: '/authorization/audit', label: 'سجل التدقيق', group: G.authz, nestBacked: true, hideFromNav: true },
  { kind: 'custom', path: '/authorization/commands', label: 'أوامر التفويض', group: G.authz, nestBacked: true, hideFromNav: true },
  { kind: 'custom', path: '/integrations/notifications', label: 'الإشعارات', group: G.authz, nestBacked: true, hideFromNav: true },
];

export function navGroups(
  canView?: (resourceKey: string) => boolean,
): { title: string; items: { to: string; label: string }[] }[] {
  const order = [G.main, G.users, G.settings, G.affairs, G.financial, G.reports, G.sheets];
  const map = new Map<string, { to: string; label: string }[]>();
  for (const mod of modules) {
    if (mod.path === '/' || mod.hideFromNav) continue;
    if (mod.group === G.settings && mod.path !== '/settings') continue;
    const resourceKey = MODULE_VIEW_CELLS[mod.path];
    // Fail closed when gating: unmapped modules must not appear in the nav.
    if (canView) {
      if (!resourceKey || !canView(resourceKey)) continue;
    }
    const list = map.get(mod.group) ?? [];
    list.push({ to: mod.path, label: mod.label });
    map.set(mod.group, list);
  }
  return order
    .filter((title) => (map.get(title)?.length ?? 0) > 0)
    .map((title) => ({ title, items: map.get(title)! }));
}

export function findModule(path: string): AppModule | undefined {
  return modules.find((m) => m.path === path);
}

/**
 * Catalog ↔ MODULE_VIEW_CELLS integrity (used by smoke + local asserts).
 * Every nav module must map to a cell; every mapped cell must be checkable.
 */
export function auditModuleViewCells(allowedResourceKeys?: readonly string[]): {
  missingPaths: string[];
  unknownCells: string[];
} {
  const missingPaths: string[] = [];
  for (const mod of modules) {
    if (!MODULE_VIEW_CELLS[mod.path]) missingPaths.push(mod.path);
  }
  const unknownCells: string[] = [];
  if (allowedResourceKeys?.length) {
    const allow = new Set(allowedResourceKeys);
    for (const key of Object.values(MODULE_VIEW_CELLS)) {
      if (!allow.has(key) && !unknownCells.includes(key)) unknownCells.push(key);
    }
  }
  return { missingPaths, unknownCells };
}
