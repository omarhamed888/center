# Phase 10 — N+1 / pagination / enrichment notes

Status: **documented acceptances for Phase 10 local checklist close; not a GO claim.** Fixes for accepted stubs remain tickets before staging GO.

## Pagination bounds

| Surface | Behavior | Notes |
|---|---|---|
| Report list endpoints (`reports/*`) | `page` + `per_page` with `@Max(100)` | Defaults mirror Livewire (`10` or track-financials `15`). |
| Authz admin query lists | `DEFAULT_LIMIT=50`, clamped to `MAX_LIMIT` **200** | Bounded relationship walks elsewhere (64-node / fanout sentinels). |
| Settings / people / groups / exams / financials CRUD `list()` | Shared `resolveCrudListPage` / `CrudListQueryDto` | Default **200**, `@Max(200)` (roles `MAX_LIMIT`). Still returns **arrays** (Phase 8 bridges require `array_is_list`). Optional `page` / `limit` / `per_page`. |

## Known N+1 / multi-query patterns (accepted)

1. **Track Financials report enrichment** — per audit row, `mapAudit` resolves admin name, custom name, and old/new status labels via separate lookups (`Promise.all` of 4 resolvers). Bounded by `per_page ≤ 100`. Accept until a batched join/IN prefetch lands.
2. **Financial mutation list enrichments** — student/teacher/group transaction list mappers load related students/teachers/groups/subjects/statuses with `In(...)` batches (not per-row loops). Prefer keeping batch `In` patterns; avoid adding per-row `findOne` in list paths.
3. **Exam grades show roster** — loads enrollments/students/grades in batch queries for a single `test_id` (not N+1 by student).

## Phase 8 enrichment stubs (id-only — mostly closed)

Nest list/show payloads now include locale-aware related **names** (batched `In` lookups, default locale `ar`) for:

- Subjects → `department_name`
- Groups → `study_class_name`
- Group schedules → `group_name` / `subject_name` / `teacher_name` / `study_class_name` / `classroom_name`
- Group sessions → `group_name` / `subject_name` / `teacher_name`
- Exam enrollments → `group_name` / `subject_name` / `teacher_name`

Laravel Phase 8 bridges prefer these fields and fall back to ids when absent. Remaining id-only surfaces (if any) are filter dropdowns that still use local Eloquent, not list-row stubs.

Helper: `apps/api/src/common/enrichment/locale-name-lookup.ts` (allowlisted translation tables; fail-empty on missing ids).
## Auth rate limiter

`MySqlAuthRateLimitAdapter` uses a single atomic UPSERT against `auth_login_attempts` (shared counter). Maintenance deletes are `LIMIT 100` best-effort. No per-request full-table scan of attempts.

## Out of scope here

- Production load testing / EXPLAIN plans.
- Changing CRUD list response shape from arrays to `{ data, meta }` envelopes (would break Phase 8 bridges).
