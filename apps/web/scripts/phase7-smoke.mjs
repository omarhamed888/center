/**
 * Phase 7 smoke: login → check-cells (full nav) → import shape → PDFs → set-password validation → portal/me
 * Usage: node apps/web/scripts/phase7-smoke.mjs [apiBase]
 * Default apiBase: http://127.0.0.1:3001/api/v1
 *
 * NAV_VIEW_RESOURCE_KEYS must stay in sync with Nest authorization-check-cells.dto.ts
 */
const apiBase = (process.argv[2] || 'http://127.0.0.1:3001/api/v1').replace(/\/$/, '');
const identifier = process.env.SMOKE_USER || 'superadmin';
const password = process.env.SMOKE_PASS || 'nest-php-laravel-fixture';

/** Mirrors apps/api NAV_VIEW_RESOURCE_KEYS + MODULE_VIEW_CELLS coverage. */
const NAV_VIEW_RESOURCE_KEYS = [
  'authorization.system',
  'authorization.roles',
  'authorization.job_titles',
  'authorization.principals',
  'authorization.audit',
  'people.admins',
  'people.teachers',
  'people.students',
  'settings.general',
  'settings.languages',
  'settings.departments',
  'settings.study-classes',
  'settings.subjects',
  'settings.classrooms',
  'settings.behaviors',
  'settings.daily-studies',
  'settings.types',
  'settings.homework-statuses',
  'settings.expense-types',
  'settings.payment-statuses',
  'settings.academic-years',
  'settings.grades',
  'settings.total-grades',
  'settings.subject-grades',
  'groups.groups',
  'groups.group-schedules',
  'groups.student-groups',
  'groups.group-sessions',
  'exams.exam-enrollments',
  'exams.exam-grades',
  'financials.expenses',
  'financials.group-transactions',
  'financials.student-transactions',
  'financials.teacher-transactions',
  'reports.students-payments',
  'reports.attendance-absence',
  'reports.daily-follow-up',
  'reports.students-grades',
  'reports.schedules',
  'reports.track-financials',
  'reports.full-report',
  'integrations.file-manager',
  'integrations.notifications',
];

/** Catalog paths that must have a MODULE_VIEW_CELLS entry (keep in sync with catalog.ts modules). */
const CATALOG_PATHS = [
  '/',
  '/users/roles',
  '/users/admins',
  '/users/teachers',
  '/users/students',
  '/settings/general',
  '/settings/languages',
  '/settings/smtp',
  '/settings/firebase',
  '/settings/file-manager',
  '/settings/departments',
  '/settings/study-classes',
  '/settings/subjects',
  '/settings/classrooms',
  '/settings/student-behaviors',
  '/settings/daily-studies',
  '/settings/types',
  '/settings/homework-status',
  '/settings/expenses-types',
  '/settings/payment-status',
  '/settings/academic-years',
  '/settings/grade-settings',
  '/settings/total-grades',
  '/settings/subject-grades',
  '/student-affairs/groups',
  '/student-affairs/group-schedules',
  '/student-affairs/student-groups',
  '/student-affairs/group-sessions',
  '/student-affairs/exam-enrollment',
  '/student-affairs/exam-grade',
  '/financial/expenses',
  '/financial/group-transactions',
  '/financial/student-transactions',
  '/financial/teacher-group-transactions',
  '/reports/center-expenses',
  '/reports/students-payments',
  '/reports/teachers-payments',
  '/reports/attendance-absence',
  '/reports/daily-follow-up',
  '/reports/students-without-groups',
  '/reports/students-with-groups',
  '/reports/students-grades',
  '/reports/students',
  '/reports/teachers',
  '/reports/schedules',
  '/reports/statistics',
  '/reports/track-financials',
  '/reports/full-report',
  '/reports/student-in-all-groups',
  '/reports/exam-grades',
  '/reports/monthly-student',
  '/sheets/transaction',
  '/sheets/exam-grades',
  '/sheets/attendance',
  '/sheets/students',
  '/sheets/late-dues',
  '/sheets/students-codes',
  '/authorization/job-titles',
  '/authorization/principals',
  '/authorization/audit',
  '/authorization/commands',
  '/integrations/notifications',
];

/** Same mapping as apps/web/src/modules/catalog.ts MODULE_VIEW_CELLS (subset verified by path list). */
const MODULE_VIEW_CELLS = {
  '/': 'authorization.system',
  '/users/roles': 'authorization.roles',
  '/users/admins': 'people.admins',
  '/users/teachers': 'people.teachers',
  '/users/students': 'people.students',
  '/settings/general': 'settings.general',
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
  '/integrations/notifications': 'integrations.notifications',
};

async function req(path, { method = 'GET', token, body, formData, accept } = {}) {
  const headers = { Accept: accept || 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    body: formData !== undefined ? formData : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf') || accept === 'application/pdf') {
    const buf = await res.arrayBuffer();
    return { status: res.status, json: null, bytes: buf.byteLength, contentType };
  }
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, bytes: text.length, contentType };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function auditCatalogCells() {
  const missingPaths = CATALOG_PATHS.filter((p) => !MODULE_VIEW_CELLS[p]);
  const allow = new Set(NAV_VIEW_RESOURCE_KEYS);
  const unknownCells = [...new Set(Object.values(MODULE_VIEW_CELLS))].filter((k) => !allow.has(k));
  assert(missingPaths.length === 0, `MODULE_VIEW_CELLS missing paths: ${missingPaths.join(', ')}`);
  assert(unknownCells.length === 0, `MODULE_VIEW_CELLS unknown cells: ${unknownCells.join(', ')}`);
  console.log('OK catalog cell audit', CATALOG_PATHS.length, 'paths,', allow.size, 'nav keys');
}

async function main() {
  console.log(`API ${apiBase}`);
  auditCatalogCells();

  const login = await req('/auth/login', {
    method: 'POST',
    body: { identifier, password, remember: false },
  });
  assert(login.status === 201 || login.status === 200, `login failed: ${login.status}`);
  const token = login.json?.token;
  assert(token, 'missing token');
  console.log('OK login', login.json.principal);

  const me = await req('/auth/me', { token });
  assert(me.status === 200, `me failed: ${me.status}`);
  console.log('OK me', me.json.principal);

  const cellsPayload = NAV_VIEW_RESOURCE_KEYS.map((resourceKey) => ({
    resourceKey,
    actionKey: 'view',
  }));
  const cells = await req('/authorization/check-cells', {
    method: 'POST',
    token,
    body: { cells: cellsPayload },
  });
  assert(
    cells.status === 200 || cells.status === 201,
    `check-cells failed: ${cells.status} ${JSON.stringify(cells.json)}`,
  );
  assert(Array.isArray(cells.json?.results), 'check-cells missing results');
  assert(cells.json.results.length === NAV_VIEW_RESOURCE_KEYS.length, 'check-cells result count mismatch');
  const denied = cells.json.results.filter((r) => !r.allowed);
  // Superadmin fixture should allow all nav view cells.
  assert(denied.length === 0, `superadmin denied cells: ${denied.map((r) => r.resourceKey).join(', ')}`);
  console.log('OK check-cells all allowed', cells.json.results.length);

  const portalMe = await req('/portal/me', { token });
  assert(portalMe.status === 200, `portal/me failed: ${portalMe.status}`);
  assert(portalMe.json?.principal?.type === 'admin', 'portal/me principal mismatch');
  console.log('OK portal/me', portalMe.json.principal);

  // Import endpoint shape: missing file → 4xx (not 500 / not 404).
  const emptyForm = new FormData();
  const importRes = await req('/people/students/import', {
    method: 'POST',
    token,
    formData: emptyForm,
  });
  assert(
    importRes.status >= 400 && importRes.status < 500,
    `import without file expected 4xx, got ${importRes.status}`,
  );
  console.log('OK import shape (no file)', importRes.status);

  const sheetPdf = await req('/sheets/expenses/pdf?page=1&per_page=5', {
    token,
    accept: 'application/pdf',
  });
  assert(sheetPdf.status === 200, `sheet pdf failed: ${sheetPdf.status}`);
  assert(sheetPdf.bytes > 100, `sheet pdf too small: ${sheetPdf.bytes}`);
  console.log('OK sheet PDF', sheetPdf.bytes, 'bytes');

  const reportPdf = await req('/reports/students/pdf', {
    token,
    accept: 'application/pdf',
  });
  assert(reportPdf.status === 200, `report pdf failed: ${reportPdf.status}`);
  assert(reportPdf.bytes > 100, `report pdf too small: ${reportPdf.bytes}`);
  console.log('OK report PDF', reportPdf.bytes, 'bytes');

  const students = await req('/people/students?limit=1', { token });
  assert(students.status === 200, `students list failed: ${students.status}`);
  const studentId = Array.isArray(students.json) && students.json[0]?.id;
  assert(studentId, 'need at least one student for set-password validation smoke');

  const mismatch = await req(`/people/students/${studentId}/set-password`, {
    method: 'POST',
    token,
    body: { password: '12345678', password_confirmation: '87654321' },
  });
  assert(
    mismatch.status >= 400 && mismatch.status < 500,
    `set-password mismatch expected 4xx, got ${mismatch.status}`,
  );
  console.log('OK set-password validation', mismatch.status);

  console.log('Phase 7 smoke passed.');
}

main().catch((err) => {
  console.error('Phase 7 smoke FAILED:', err.message || err);
  process.exit(1);
});
