# Phase 12 — Final review (Sol Extra High gate)

Status: **scaffolding / checklist only.** This document is the Sol Extra High **final gate** template. It does **not** record a GO, does **not** authorize staging execution, and does **not** authorize production cutover.

## Explicit state (read first)

| Fact | Status |
|---|---|
| Phase 11 staging deploy | **Not executed** — no staging credentials in this environment; runbook only (`phase-11-staging-runbook.md`) |
| Phase 12 review execution | **Not executed** — scaffolding docs only |
| Production cutover | **Forbidden** until a **separate explicit approval** after staging evidence |
| Shared / source / production mutation | **Forbidden** — never mutate source `D:\1Repos\courses`, shared `courses_nestjs_dev`, staging, or production from checklist-only sessions |

**This document does not authorize deployment.** Operators check boxes only after independent evidence under change control. Unchecked items are expected at scaffolding time.

Baseline ancestry for any future final review: HEAD that includes Phase 10 Sol Extra High **GO for staging-prep** (`d51d1bd8` refuse plaintext Nest SMTP `mail_password` writes) plus Phase 11 runbook and this Phase 12 scaffolding.

---

## Weighted progress context (honest)

| Phase | Estimate | Notes |
|---|---|---|
| 7 Nest runtime APIs/commands | ~100% planned slices | Flags default off; no remaining planned Phase 7 Nest gaps |
| 8 Frontend Nest-mode bridges | ~99% | Blade PDF/print + binary images + Echo/file-manager UI deferred |
| 9 Authz backfill | Dry-run only | `--execute` refuses writes; shared schema untouched |
| 10 Full QA | Local closed; Sol **GO staging-prep only** | Not production GO; not deploy authorization |
| 11 Staging | Runbook only | No staging credentials / no remote deploy from this environment |
| 12 Final review | **Scaffolding** | Checklist below; no Sol Extra High final GO claimed |

---

## Deferred items (still open at scaffolding)

Call these out before any final GO — they are **not** blockers for scaffolding, but must be dispositioned (accept / fix / defer with ticket) before production approval:

1. **Echo / Pusher** — Nest realtime driver + inbox exist; student Echo UI polish beyond mark-as-seen remains deferred.
2. **File-manager Blade UI** — Nest core `integrations/file-manager` API exists; Alexusmai package UI / advanced adapters remain on Laravel.
3. **Blade PDFs** — Nest bounded `GET .../pdf` binaries exist; financial receipt + report / `PrintGroupPdf` Livewire print bridges remain Laravel Blade + mPDF.
4. **Exam binary stream** — Nest `POST/GET/DELETE exams/exam-enrollments/:id/file` + Laravel Nest-mode multipart/proxy bridge are in place; treat as **closed** unless a regression reopens it. Do not re-list as a Phase 7 gap.
5. **Firebase `api_key` / Crypt** — Responses redact `api_key` (configured flags only). Nest **refuses plaintext SMTP `mail_password` writes** until Laravel Crypt parity; Firebase `api_key` Crypt encrypt parity with Nest mail/runtime remains deferred (same Crypt family as SMTP).

Also still deferred from Phase 8 ~1%: binary image uploads for people / languages / general settings (path-string only today).

---

## Safety locks (unchanged)

- Never mutate source `D:\1Repos\courses`, shared `courses_nestjs_dev`, staging, or production from a docs-only or unapproved session.
- Disposable MySQL only for migration/E2E proof: `127.0.0.1:33307` schemas `courses_nestjs_auth_e2e` / `courses_nestjs_authz_e2e` (or equivalent staging-isolated schema under separate authorization).
- Defaults remain fail-closed: `API_MODE=legacy`, all `NEST_RUNTIME_*=false`, commands off, realtime off, file-manager off.
- `synchronize: false` mandatory. Refuse `*_ALLOW_SHARED` outside explicitly approved disposable/shared-dev rehearsals.

---

## Final gate checklist (Sol Extra High)

Checkboxes stay **unchecked** until evidence is attached to a change ticket. Mark N/A only with a written disposition.

### A. Architecture

- [ ] Nest remains the credential/session authority when `API_MODE=nest`; Laravel remains Blade/RTL host and local profile/Spatie fallback when flags off.
- [ ] Runtime surfaces stay behind explicit `NEST_RUNTIME_*` / command / realtime / file-manager flags; no silent always-on Nest domain boot.
- [ ] Authz module still fails closed; principal derived from session only (no caller-supplied identity).
- [ ] TypeORM `synchronize: false`; Nest ledgers (`nest_migrations` / `nest_authz_migrations`) independent of accidental shared-dev targeting.
- [ ] Inventory honesty: `parity.migrated=4` (auth bridge) is not claimed as full route migration; `nestApiSurfaces` / runtime HTTP totals documented.
- [ ] Deferred architecture items (Echo UI, file-manager UI, Blade PDF bridges, Crypt) dispositioned.

### B. API parity

- [ ] `npm run parity:check` green on release-candidate SHA.
- [ ] Nest `nestApiSurfaces` ↔ `@Controller` contract green.
- [ ] `@AuthorizationCell` inventory ↔ Phase 7 cell patterns green.
- [ ] Nest-mode Pest frontend pilots green for bridged families (Http-faked; no shared DB unless separately authorized).
- [ ] Document remaining Laravel-only surfaces (PDF Blade, file-manager UI, binary images, self-service account routes) — not silently marked migrated.

### C. DB integrity

- [ ] Shared baseline fingerprint unchanged unless a **separately approved** migration rehearsal documents a new fingerprint.
- [ ] Soft-delete / hard-delete semantics match Laravel per resource family.
- [ ] FK exists checks, uniqueness, and overlap rules (schedules, academic years, grade bands, etc.) still fail closed.
- [ ] No Nest writes to OwenIt/`audits` or authz tables outside documented transactional paths.
- [ ] Staging sanitized copy (if used) never reuses production secrets or production storage paths.

### D. Auth

- [ ] Opaque session tokens; SHA-256 fingerprints only in storage; generic login failures.
- [ ] Cost-matched bcrypt (including dummy work); atomic shared limiter; blocked attempts stop before credential lookup.
- [ ] Session invalidate on active/deleted/password change; sliding idle window; confirmation precision rules.
- [ ] Laravel Nest bridge: encrypted token in server session only; no Blade/Vite token exposure; logout clears local state on outage.
- [ ] Disposable auth E2E (or staging equivalent) login/me/confirm/logout still green when authorized to run.

### E. Authz / scopes

- [ ] Resolver DNF / scope plans fail closed; inactive ancestors and lifecycle filters preserved.
- [ ] `authorization/check` and cell guards: session principal only; teacher/non-privileged → 403.
- [ ] Catalog / Spatie mapping dry-run rules still explicit; scope-required conversions block without mapping.
- [ ] Runtime cells cover settings → people → groups → exams → financials → reports → integrations families used in Nest mode.

### F. Anti-escalation

- [ ] Actor cannot broaden beyond effective authority; zero-assignee broadening rejected.
- [ ] Self-lockout / last-super / protected principal controls fail closed.
- [ ] Scheduled-holder / fanout (64) / narrowing-broadening boundaries still covered by disposable evidence or accepted ticket.
- [ ] Admin role-assignment hierarchy gaps (Laravel `Gate::allows('create-admin')` style) dispositioned — not invented silently in Nest.

### G. Audits

- [ ] OwenIt-compatible operational audit appends on documented mutation paths (exams files, financial details, expenses, etc.).
- [ ] Authz mutation audits use event-specific allowlists; no secret fields in payloads.
- [ ] Track-financials report strips secret keys on read.
- [ ] Append-only posture: no update/delete of audit rows from Nest APIs.

### H. Secrets

- [ ] SMTP `mail_password` and Firebase `api_key` never appear in API responses (configured flags only).
- [ ] Nest refuses plaintext `mail_password` writes until Crypt parity (`d51d1bd8` ancestry).
- [ ] Firebase `api_key` Crypt encrypt parity dispositioned (deferred or implemented).
- [ ] Pusher/SMTP/Firebase credentials validated without logging secret values.
- [ ] Staging/production secrets distinct; no production secrets in staging dumps.

### I. Concurrency

- [ ] Authz mutations: ordered `READ COMMITTED`, optimistic versions, post-commit cache eviction.
- [ ] Confirmation / revoke races fail closed.
- [ ] Command ports use MySQL advisory locks (`nest:create-sessions`, payments, promote); busy → safe skip/fail.
- [ ] Realtime: inbox row committed before broadcast; broadcast failure does not roll back inbox.

### J. Performance

- [ ] CRUD list pagination bounds (`resolveCrudListPage` / max 200) still enforced.
- [ ] N+1 / enrichment notes reviewed (`phase-10-n-plus-one-notes.md`); critical list endpoints acceptable or ticketed.
- [ ] Report/PDF binary responses bounded; upload limits (e.g. 10 MB) and path containment fail closed.
- [ ] No unbounded `per_page` / fanout escapes in production flag matrix.

### K. Migrations / backfills

- [ ] Auth + authz migrations: up → down → up evidence on disposable (or approved staging-isolated) schemas only.
- [ ] Phase 9 authorization backfill remains dry-run unless a **separate execute approval** exists; `--execute` still refuses until then.
- [ ] Shared `courses_nestjs_dev` fingerprint protected; no accidental apply from local acks.
- [ ] Rollback scripts / ledger names documented before any non-disposable apply.

### L. Deployment / rollback

- [ ] Phase 11 staging runbook sections completed with evidence **or** explicitly blocked (no credentials → staging not executed).
- [ ] Release-candidate SHA recorded; ancestry includes `d51d1bd8` and agreed Phase 11/12 docs.
- [ ] Flag matrix for target environment documented (what is on/off); defaults fail-closed on first boot.
- [ ] Backup / restore drill recorded for target environment before cutover discussion.
- [ ] Rollback order: disable Nest runtime flags → `API_MODE=legacy` → revert app release → DB down only if rehearsed and approved.
- [ ] **Production cutover requires separate explicit approval** after staging sign-off — this checklist alone is insufficient.

---

## Evidence log (fill at review time)

| Gate family | RC SHA | Evidence link / path | Pass / Fail / N/A | Reviewer |
|---|---|---|---|---|
| Architecture | | | | |
| API parity | | | | |
| DB integrity | | | | |
| Auth | | | | |
| Authz / scopes | | | | |
| Anti-escalation | | | | |
| Audits | | | | |
| Secrets | | | | |
| Concurrency | | | | |
| Performance | | | | |
| Migrations / backfills | | | | |
| Deployment / rollback | | | | |

---

## Decision block (must stay blank until Sol Extra High review runs)

| Decision | Value |
|---|---|
| Sol Extra High **final GO** | **NOT CLAIMED** (scaffolding only) |
| Staging execution | **NOT EXECUTED** (no staging credentials in this environment) |
| Production cutover | **NOT AUTHORIZED** — requires separate explicit approval |

When a future review completes, replace this block with dated GO / NO-GO, SHA, reviewer, and linked evidence. Do not imply GO from unchecked scaffolding.
