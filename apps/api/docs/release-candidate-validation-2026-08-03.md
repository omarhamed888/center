# Release-candidate validation — 2026-08-03

## Decision

- **Local release candidate:** GO.
- **Production deployment:** NO-GO until the three Laravel 11 security advisories and the external production integrations listed below are closed in staging.

## Executed evidence

| Gate | Result |
|---|---|
| Laravel | 154 tests passed, 1,229 assertions |
| Nest full Jest | 61 suites passed; 305 passed, 1 skipped |
| Phase 10 Nest smoke | 57 suites, 276 tests passed |
| Disposable MySQL E2E | Auth 5/5; authorization/domains 16/16 |
| Shared schema safety | 73 tables; fingerprint unchanged before/after: `b2c16f7fc0bb8a2f35fb8bd7367d458c496752c476585a36e2d5ecf1f7180f22` |
| Laravel route inventory | 829/829 verified; no duplicate route names |
| Production caches | config, routes, and Blade views cache successfully |
| Builds | Nest TypeScript and Vite 8 production builds passed |
| JavaScript audits | root and `apps/api` report 0 vulnerabilities |
| Composer audit | 3 Laravel 11 advisories remain; no Critical advisories remain |
| Actual HTTP | Admin, teacher, and student login plus seven primary pages returned HTTP 200 |
| Files | PDF and Excel downloads returned correct content types; both were rendered and visually inspected |
| Excel write path | Multipart upload changed grades to 91/78 in MySQL; deterministic seed restored them to 87/74 |

## Actual local fixture

The idempotent `ReleaseCandidateDemoSeeder` is restricted to `local` and `testing`. Current fixture state is one teacher, two students, one linked group, one exam, attendance/follow-up, and student transactions.

| Persona | Login | Password |
|---|---|---|
| Super admin | `superadmin` | `123456789` |
| Teacher | `rc_teacher` | `123456789` |
| Student 1 | `rc_student_1` | `123456789` |
| Student 2 | `rc_student_2` | `123456789` |

## Defects closed during the validation

- Replaced drift-prone numeric permission IDs with explicit permission names and least-privilege teacher/student roles.
- Prevented student usernames from changing during ordinary updates.
- Excluded soft-deleted students from group capacity calculations.
- Enforced teacher assignment visibility for group sessions and blocked cross-teacher attendance writes.
- Isolated payment receipt rows to the requested student.
- Removed the PDF server self-request deadlock and embedded the logo with its detected MIME type.
- Corrected exam-grade import validation and improved the generated workbook layout.
- Removed duplicate route names that prevented production route caching.
- Updated PHP dependencies within Laravel 11, Vite 5 to Vite 8, Laravel Vite Plugin to v3, and the Nest ExcelJS UUID dependency.

## Production blockers

1. **Laravel 11 advisories:** Composer still reports three advisories in `laravel/framework` (email-rule CRLF injection and temporary signed-URL path confusion). Laravel 12.64 cannot currently resolve without upgrading or replacing `binary-cats/laravel-sku`, `mhmiton/laravel-modules-livewire`, `owen-it/laravel-auditing`, `yajra/laravel-datatables-oracle`, and `ylsideas/feature-flags`.
2. **External services:** the local environment intentionally uses `MAIL_MAILER=log`, `BROADCAST_CONNECTION=log`, `QUEUE_CONNECTION=sync`, file cache/session, and local storage. Real SMTP, Pusher/WebSocket, object-storage, and production queue credentials are not present and therefore were not end-to-end tested.
3. **Staging operations:** production-like TLS, worker supervision, scheduled jobs, backup/restore, rollback, load testing, monitoring/alerts, and a canary deployment still require a real staging environment.

## Required path to Production GO

1. Upgrade to a patched Laravel major and replace/update the incompatible packages; rerun every gate above.
2. Provision staging secrets and managed infrastructure, then execute real mail, realtime, queue-worker, and object-storage tests.
3. Run backup/restore, rollback, scheduler/worker, load, security-header, and observability drills.
4. Obtain the staging acceptance sign-off, deploy a canary, monitor, and then complete the rollout.
