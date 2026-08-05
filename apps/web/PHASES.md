# Frontend ↔ Nest Completion Roadmap

## المرحلة 1 — P0 ربط Nest الموجود ✅
- [x] Exam grades: import Excel + download + edit scores
- [x] Exam enrollment: file upload/download/delete
- [x] Roles: permission matrix via set-role-decision
- [x] People: edit + delete
- [x] Settings CRUD: inline edit name
- [x] Student transactions: delete (composite key)
- [x] SMTP: password disabled until Nest Crypt parity

## المرحلة 2 — تقارير/مسارات صحيحة ✅
- [x] فصل التقارير Nest-native عن المركّبة (clientFallback)
- [x] center-expenses / teachers-payments / student-in-all-groups / exam-grades / monthly-student
- [x] PDF فقط عند `nestPdf` الحقيقي
- [x] Sheets: مصادر بيانات أوضح + فلاتر (مصروفات بالتاريخ، متأخرات remain>0، طلاب حسب مجموعة)

## المرحلة 3 — Nest ناقص (جزئيًا ✅)
- [x] Dashboard metrics (+ calendar-events)
- [x] Report controllers: center-expenses, teachers-payments, statistics (+ PDF)
- [x] React HomePage + catalog: إزالة clientFallback لهذه التقارير

## المرحلة 4 — Sheets + تقارير متبقية ✅
- [x] Sheets Nest APIs: `/sheets/expenses|exam-grades|attendance|students|students-codes|late-dues`
- [x] تقارير كانت clientFallback → Nest: students, teachers, with/without-groups, student-in-all-groups, exam-grades, monthly-student (+ PDF)
- [x] React catalog / SheetsPage / ReportPage بدون clientFallback
- [x] Smoke login + endpoints الجديدة

## المرحلة 5 — شريحة متماسكة ✅
- [x] Student Excel import: `POST /people/students/import` (authz `people.students` create)
  - نمط exam-grades + مرآة PHP `StudentImport` (updateOrCreate بالكود، `role_id` Spatie، UniqueStudentSchedule)
  - فجوات موثّقة: يخصص `user_name` عند الإنشاء؛ يعيد تشفير كلمة المرور الافتراضية كل استيراد؛ لا flash session
- [x] Auth workaround (ليس forgot/reset بالبريد):
  - `POST /people/students/:id/set-password` (authz `people.students` update) — تعيين مشرف
  - LoginPage يوجّه للمسار أعلاه
  - **مؤجّل:** `forgot/reset` العام يحتاج SMTP Crypt + قوالب بريد Laravel (لا كسر Crypt الإنتاج)
- [x] Sheets PDF: `GET /sheets/{kind}/pdf` لكل الشيتات الستة + زر تصدير في SheetsPage
- [x] PHASES.md + smoke login/endpoints

## المرحلة 6 — تقييد قائمة + طباعة ✅
- [x] Nav permission gating عبر `POST /authorization/check-cells` (خلايا view موجودة فقط)
  - كتالوج `MODULE_VIEW_CELLS` يربط مسار الواجهة → `resourceKey`
  - بعد login/`me`: تحميل الصلاحيات في `AuthContext.allowedCells`
  - `AdminShell` يخفي العناصر؛ `RequireCell` يمنع المسارات غير المسموحة
- [x] صقل طباعة/PDF للتقارير والشيتات: عناوين عربية للطباعة، اسم ملف عربي، حالات تحميل التصدير
- [x] بوابات معلم/طالب: مسارات احتياطية موثّقة فقط (`/portal/teacher`، `/portal/student`) — ليست بوابات كاملة
- [ ] forgot/reset بالبريد — ما زال مؤجّلًا (SMTP Crypt)
- [x] سكربت smoke خفيف: `apps/web/scripts/phase6-smoke.mjs`

## المرحلة 7 — شريحة متماسكة ✅
- [x] تدقيق `MODULE_VIEW_CELLS`: كل مسار كتالوج مربوط؛ fail-closed في nav/`RequireCell`؛ `auditModuleViewCells`
  - تقارير/شيتات تعيد استخدام خلايا Nest الموجودة (بدون مفاتيح جديدة)
  - smoke: كل خلايا nav view مسموحة لـ superadmin
- [x] صقل CRUD UX (ضمن الأنماط الحالية):
  - حالات فارغة أوضح + بحث قائمة + عناوين أعمدة عربية
  - تمييز نجاح/خطأ (`StatusBanner`) + تأكيد حذف بالاسم
  - PeoplePage / CrudResourcePage / ExpensesPage
- [x] بوابات مصغّرة (ليست admin ثانية):
  - Nest: `GET /portal/me`، `/portal/teacher/summary`، `/portal/student/summary` (جلسة فقط، بدون خلايا جديدة)
  - React: `PortalHomePage` — ملف + مجموعات (+ إشعارات للطالب)
  - مؤجّل: جداول حضور/درجات/مدفوعات كاملة للمعلم/الطالب
- [x] Smoke أوسع: `apps/web/scripts/phase7-smoke.mjs` (`npm run smoke:phase7`)
  - login، check-cells، شكل import بدون ملف، sheet PDF، report PDF، set-password validation، portal/me
- [ ] forgot/reset بالبريد — ما زال مؤجّلًا (SMTP Crypt)

## المرحلة 8 — مقترح
- صقل معاملات مالية أخرى (group/student/teacher transactions) بنفس مستوى UX المرحلة 7
- توسيع بوابة الطالب/المعلم فقط عند الحاجة (حضور/درجات) مع خلايا موجودة
- E2E متصفح خفيف أو تثبيت smoke في CI
- forgot/reset عند جاهزية Crypt/SMTP
- إعلان «admin parity جيد بما يكفي» بعد مراجعة فجوات PHP المتبقية (إن وُجدت)