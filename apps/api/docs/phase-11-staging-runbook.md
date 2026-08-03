# Phase 11 — Staging preparation runbook

Status: **documentation / runbook only.** Phase 10 Sol Extra High **GO for staging-prep** recorded at HEAD that includes `d51d1bd8` (refuse plaintext Nest SMTP `mail_password` writes).

## Explicit scope (read first)

| Allowed in this phase | Forbidden until a later, separate authorization |
|---|---|
| Write/update staging runbooks and checklists | **Any production cutover** |
| Prepare a **staging-only** deploy plan | Deploying to production or sharing production DNS/certs |
| Plan a **sanitized** DB copy into an isolated staging schema/host | Connecting this agent session to staging or production |
| Plan disposable-gate and persona smoke sequences | Running migrations / backfills / Nest commands against staging or production **from this repo session** |
| Document backup/restore/rollback for staging | Mutating source `D:\1Repos\courses`, shared `courses_nestjs_dev`, or production |

**This document does not authorize execution.** Operators must treat every checkbox as a human-gated step with separate credentials and change control. **No production cutover.**

Baseline HEAD for staging-prep GO: commit containing `fix(settings): refuse plaintext Nest SMTP mail_password writes` (`d51d1bd8…`). Do not promote a build that lacks that refusal.

---

## 0. Preconditions (before any staging touch)

- [ ] Phase 10 Sol Extra High **GO for staging-prep only** (not production).
- [ ] Release candidate SHA recorded; confirm ancestry includes `d51d1bd8`.
- [ ] Local gates still green on that SHA: `parity:check`, `build:api`, apps/api `npm test`, Nest-mode Pest pilots (as closed in Phase 10 local checklist).
- [ ] Staging environment identity is distinct: hostname, DB name, storage root, secrets, and cron schedules are **not** production.
- [ ] Change ticket lists: owner, rollback owner, backup location, and “no production” acknowledgement.

---

## 0b. Local-only preflight (no remote staging)

Run these on the release-candidate SHA **before** any staging host is touched. None of these steps require staging credentials or a remote DB.

- [ ] Confirm working tree is the RC SHA; `git status` clean for deployable paths.
- [ ] `npm --prefix apps/api run parity:check`
- [ ] `npm --prefix apps/api run build` (or project `build:api` / `tsc`)
- [ ] `npm --prefix apps/api test` (unit suite; do **not** enable disposable E2E acks against shared schema)
- [ ] Nest-mode Pest pilots: `php artisan test --filter=NestFrontend` (Http-faked; no shared DB)
- [ ] Confirm default flags remain fail-closed in committed `.env.example` / docs: `API_MODE=legacy`, all `NEST_RUNTIME_*=false`, commands off, realtime off.
- [ ] Confirm `NEST_PUBLIC_STORAGE_ROOT` docs point at a path under an allowed storage root (never production volume).
- [ ] Confirm plaintext Nest SMTP `mail_password` writes remain refused (`d51d1bd8` ancestry).
- [ ] Record local evidence (pass/fail + SHA) in the change ticket — still **no staging deploy**.

---

## 1. Sanitized database copy (staging schema only)

Goal: a **non-production** MySQL schema populated from a sanitized dump. Never point Nest migration tooling at production.

### 1.1 Source and destination

- [ ] Identify dump **source** (approved backup or read-only replica snapshot) — **not** live production writes during copy.
- [ ] Identify **staging-only** destination host/schema (name must not equal production or `courses_nestjs_dev`).
- [ ] Confirm TLS/network path is staging VPC / bastion only.

### 1.2 Sanitization (before Nest/Laravel app boot against the copy)

- [ ] Strip or replace PII beyond what staging operators need (phones, national IDs, emails, WhatsApp) with deterministic fakes where required for login smoke.
- [ ] Rotate or null credentials: replace bcrypt hashes for non-smoke principals; keep a small set of known staging smoke accounts.
- [ ] Redact secrets in `settings` JSON: SMTP `mail_password`, Firebase `api_key`, and any other secret keys — leave `*_configured`-style presence only if needed for UI; **do not** leave real production SMTP/Firebase secrets in staging.
- [ ] Remove or rewrite absolute paths that point at production storage.
- [ ] Drop or empty queues/cache tables that would replay production jobs.
- [ ] Document row counts and schema fingerprint (table list) before/after sanitization.

### 1.3 Nest migration posture on staging

- [ ] Prefer restore of a dump that already includes required Nest ledgers (`auth_sessions` / authz tables) from a **prior disposable rehearsal**, **or** apply Nest migrations only with staging-specific acknowledgements that hard-lock host + schema name (mirror local `AUTH_*` / `AUTHZ_*` ack pattern — never reuse local e2e ack strings).
- [ ] `synchronize: false` remains mandatory.
- [ ] Refuse shared-dev allow flags (`*_ALLOW_SHARED`) on staging.
- [ ] Record migration up evidence (ledger rows) in the change ticket; keep a matching down/rollback plan (section 9).

---

## 2. Disposable gates (flags stay fail-closed by default)

Staging may enable Nest surfaces **one family at a time**. Defaults remain off until an operator explicitly enables them.

### 2.1 Core

| Flag / mode | Staging intent |
|---|---|
| `API_MODE=nest` | Laravel bridge uses Nest auth only after auth smoke passes |
| `NEST_DB_ENABLED` | Required for identity/runtime; staging DSN only |
| `NEST_RUNTIME_AUTHORIZATION_ENABLED` | Independent rollback switch; enable after authz schema present |
| Runtime families | `NEST_RUNTIME_SETTINGS_ENABLED`, `PEOPLE`, `GROUPS`, `EXAMS`, `FINANCIALS`, `REPORTS`, `INTEGRATIONS`, `FILE_MANAGER` — enable per smoke wave |
| Commands | `NEST_COMMANDS_*_ENABLED` — enable only for scheduled job rehearsal; keep `--dry-run` first |
| Realtime | `NEST_REALTIME_NOTIFICATIONS_ENABLED` + driver `log` first, then `pusher` |
| Storage | `NEST_PUBLIC_STORAGE_ROOT` → staging disk only (never production volume) |

### 2.2 Gate checklist

- [ ] All runtime flags start `false`; boot health `/health` green.
- [ ] Enable auth + authz only; smoke login/me/confirm/logout + one authorization check.
- [ ] Enable settings → people → groups → exams → financials → reports → integrations/file-manager in separate waves.
- [ ] Confirm `mail_password` plaintext writes still **refused** on staging (GO prerequisite `d51d1bd8`).
- [ ] Confirm secrets never appear in GET general-settings or track-financials audit payloads.

---

## 3. Smoke per persona

Use **staging smoke accounts only**. Record HTTP status + UI path for each row.

### 3.1 Unauthenticated

- [ ] Nest business routes without bearer → **401**.
- [ ] Laravel web CSRF login page loads; invalid credentials → generic failure (no user enumeration).

### 3.2 Admin (privileged)

- [ ] Login → session bridge → `/auth/me` principal `admin`.
- [ ] Settings list (e.g. departments) under settings flag.
- [ ] People list (teachers/students/admins) under people flag.
- [ ] Groups + one session/attendance read under groups flag.
- [ ] Exam enrollment list + exam-grades show under exams flag.
- [ ] One financial list + one receipt/PDF binary under financials flag.
- [ ] One report JSON (+ PDF if bridged) under reports flag.
- [ ] Authorization: teacher-deny cell still **403** when using teacher token on admin cell.

### 3.3 Teacher

- [ ] Login → principal `teacher`.
- [ ] Allowed teacher surfaces only; admin cells → **403**.
- [ ] No escalation via crafted authorization check body (session principal only).

### 3.4 Student

- [ ] Login → principal `student`.
- [ ] Notifications list + mark-as-seen (integrations flag).
- [ ] Realtime: with driver `log`, confirm inbox row; with Pusher staging keys, confirm private channel event (section 6).

### 3.5 Anti-escalation spot checks

- [ ] Self-deactivate/delete blocked for admin self.
- [ ] Last-super / protected controls fail closed if authz mutations are enabled on staging.
- [ ] CRUD list `limit`/`per_page` above max → **400**.

---

## 4. Jobs / cron (staging schedules only)

Nest artisan ports are **CLI, not API boot**. Staging cron must call explicit npm scripts with staging env.

| Command | Staging rehearsal |
|---|---|
| `command:create-sessions` | `--dry-run` then `--execute` on staging schema only; advisory lock observed |
| `command:create-student-payments` | dry-run → execute; monthly gate respected |
| `command:create-teacher-payments` | dry-run → execute; uses `group_teacher_subjects` path |
| `command:promote-students` | dry-run with staging year ids only; never production year ids |

Checklist:

- [ ] Crontab/systemd timers point at staging working directory and staging `.env`.
- [ ] Shared-schema allow flags remain **unset/false**.
- [ ] Overlap: second concurrent run sees lock busy and exits safely.
- [ ] Laravel legacy schedulers disabled or clearly dual-run documented to avoid double billing/sessions.

---

## 5. Uploads / storage

- [ ] `NEST_PUBLIC_STORAGE_ROOT` (and Laravel `public` disk) are a **staging volume**; empty or seeded with non-prod fixtures.
- [ ] Exam enrollment multipart upload → authenticated download → delete/cleanup (signature, size, mime allowlist).
- [ ] Exam-grades Excel import + download round-trip.
- [ ] File-manager: list/create/upload/download/move/rename/delete; traversal/symlink/executable rejects.
- [ ] Path-string image fields (people/languages/general) accept staging-relative paths only; no production absolute paths.
- [ ] Backup includes storage volume consistent with DB backup timestamp (section 8).

---

## 6. SMTP / Pusher / Firebase

### 6.1 SMTP

- [ ] Staging uses a **mail trap** or disposable inbox (Mailhog/Mailpit/provider sandbox) — not production SMTP.
- [ ] Nest still **refuses plaintext `mail_password` writes** until Crypt parity; operators set secrets via controlled DB/ops path, not Nest PUT plaintext.
- [ ] GET general-settings shows `mail_password_configured` only — never the secret.
- [ ] Optional: trigger one staging notification/mail path if/when Nest mail runtime exists; otherwise document Laravel-still-sends.

### 6.2 Pusher (or compatible)

- [ ] Staging app key/secret/cluster distinct from production.
- [ ] Start with `NEST_REALTIME_NOTIFICATIONS_ENABLED` + driver `log`.
- [ ] Switch driver `pusher`; emit exam/grade notification; student Echo channel receives `new.message` on `private-student.{id}`.
- [ ] Confirm broadcast failure does not roll back inbox insert.

### 6.3 Firebase

- [ ] Staging Firebase project only; `api_key` never returned from API.
- [ ] If push not wired in Nest yet, document Laravel-owned path and skip without inventing Nest behavior.

---

## 7. Logs and observability

- [ ] Nest JSON logs to staging sink (file/collector); no secrets (tokens, passwords, fingerprints only where designed).
- [ ] Laravel logs similarly isolated.
- [ ] Request correlation: sample admin/teacher/student smokes appear in logs with status codes.
- [ ] Alerting (if any) routes to staging channel — not production pages.
- [ ] Retention and PII scrubbing match staging policy.

---

## 8. Backup / restore (staging)

- [ ] Pre-change logical dump of staging schema + storage tarball.
- [ ] Store backup off-box with checksum (SHA-256) and ticket ID.
- [ ] Restore drill on a **scratch** staging clone (not production): restore dump → boot app → `/health` → one admin login.
- [ ] Document RTO/RPO expectations for staging (informal OK; must be written).
- [ ] After failed wave: restore backup before retrying migrations/flags.

---

## 9. Rollback (staging only)

Rollback is **flag-first**, then data, then binary.

1. **Immediate:** set `API_MODE=legacy` and/or disable `NEST_RUNTIME_*` / `NEST_RUNTIME_AUTHORIZATION_ENABLED` → Laravel Spatie/legacy repositories; no Nest HTTP required for UI.
2. **Auth:** disable Nest auth bridge (legacy mode) so Laravel session auth returns; revoke staging Nest sessions if needed.
3. **Commands:** disable `NEST_COMMANDS_*` and staging cron entries.
4. **Realtime / integrations:** disable realtime + file-manager flags; driver back to `log`.
5. **Schema:** only if this staging wave applied Nest migrations — run acknowledged **down** on staging schema after backup; prefer restore from section 8 backup over partial down if unsure.
6. **Binary:** redeploy previous known-good staging artifact SHA.
7. **Verify:** persona smokes on legacy path; open incident note — still **no production action**.

---

## 10. Exit criteria for “staging-prep docs complete”

This runbook is complete when:

- [ ] All sections above have an assigned operator owner.
- [ ] RC SHA (with `d51d1bd8`) is pinned in the change ticket.
- [ ] Sanitization + backup + rollback steps are acknowledged.

**Staging deploy execution**, disposable staging migration application, and any production discussion require a **separate** Phase 11 execution authorization. **Production remains NOT authorized.**

---

## Related docs

- `apps/api/docs/phase-10-qa-checklist.md` — local QA gates closed; Sol GO for staging-prep only.
- `apps/api/docs/phase-10-n-plus-one-notes.md` — pagination / enrichment notes (Phase 8 list name enrichment closed).
- `apps/api/docs/phase-9-backfill-rehearsal.md` — backfill remains dry-run; not a staging write path.
- `apps/api/docs/auth-compatibility.md` — `API_MODE` / authz rollback switches.
- `MIGRATION_STATE.md` — phase authority and safety locks.
