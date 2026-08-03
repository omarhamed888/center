# Phase 9 — Backfill and Migration Rehearsal (dry-run only)

Status: **started — dry-run / design + scripts only. No rehearsal applied.**

## Safety locks

- Never run against source, shared `courses_nestjs_dev`, staging, or production.
- Disposable target only: `127.0.0.1:33307/courses_nestjs_authz_e2e`.
- Execute mode reuses the **existing** authorization migration acknowledgements:
  - `AUTHZ_MIGRATIONS_ALLOWED=true`
  - `AUTHZ_MIGRATIONS_TARGET_ACK=courses_nestjs_authz_e2e`
  - `AUTHZ_MIGRATIONS_RUN_ACK=run-courses_nestjs_authz_e2e`
  - `AUTHZ_DB_*` locked to `127.0.0.1:33307/courses_nestjs_authz_e2e` with explicit `AUTHZ_DB_SSL`
- No new weaker acknowledgement variables are introduced.

## CLI

```bash
cd apps/api
npm run backfill:authorization
# or
npx ts-node scripts/backfill-authorization.ts --dry-run \
  --manifest=./path/manifest.json \
  --snapshot=./path/spatie-snapshot.json \
  --write-report
```

- Default mode is `--dry-run` (no authz catalog writes).
- `--write-report` writes JSON under `apps/api/storage/backfill/` (or `--report-root=tmp` → `apps/api/tmp/backfill/`); both are gitignored.
- `--execute` validates the existing AUTHZ migration gates, then **refuses** to mutate the catalog (Phase 9 scaffolding).

### Optional disposable Spatie read dry-run

```bash
cd apps/api
npm run backfill:authorization:authz-e2e-dry-run
```

Runs **only when** existing `AUTHZ_MIGRATIONS_*` acks are set **and** `NEST_DB_*` points at `127.0.0.1:33307/courses_nestjs_authz_e2e`.

- If env is not set → **skip** (exit 0) and print documentation JSON; no DB contact.
- If gates pass → `SELECT` Spatie tables (`roles`, `permissions`, pivots, `admins`/`teachers`/`students`) only; plan dry-run; write report under `apps/api/storage/backfill/`.
- **Writes zero `authz_*` rows** in every case.

## Design delivered

| Piece | Location |
|---|---|
| Dry-run planner + validation report | `src/backfill/authorization/spatie-authz-backfill-planner.ts` |
| Principal / job-title / assignment planner (`model_has_roles` + people tables) | `src/backfill/authorization/principal-assignment-dry-run-planner.ts` |
| Spatie morph → guard/principal catalog | `src/backfill/authorization/spatie-morph-principal-catalog.ts` |
| Exception/scope fail-closed stubs (Spatie teams=false → no equivalent) | `src/backfill/authorization/exception-scope-dry-run-stubs.ts` |
| Validation report writer (`storage`/`tmp` only) | `src/backfill/authorization/validation-report-writer.ts` |
| Optional authz-e2e Spatie loader (SELECT only) | `src/backfill/authorization/load-spatie-authorization-snapshot.ts` |
| Optional live dry-run gates | `src/backfill/authorization/assert-authz-e2e-dry-run-gates.ts` |
| Checkpoint / idempotency / rollback types | `src/backfill/authorization/backfill.types.ts` |
| Execute gates (reuse authz migration factory) | `src/backfill/authorization/assert-authz-backfill-execute-gates.ts` |
| Spatie name → Nest cell catalog | `src/backfill/authorization/spatie-permission-name-catalog.ts` |
| Phase 5A mapper (fail-closed) | `src/authorization/catalog/legacy-mapping-dry-run.ts` |
| Unit tests (no live DB) | `*.spec.ts` under `src/backfill/authorization/` |

## Spatie scope equivalence (documented fail-closed)

Laravel `config/permission.php` sets `teams => false`. Spatie pivots therefore have **no** `team_id` / scope column. Nest `authz_assignment_scope_values` and `authz_exception_scope_values` have **no Spatie source**. Dry-run stubs never invent scope rows; any proposed scope-value conversion or scope-required Spatie→Nest conversion blocks.

## Idempotency & checkpoints

Planned checkpoint ledger (future execute only): `nest_authz_backfill_checkpoints`.

Natural keys:

- role maps: `legacy_guard_name + legacy_role_id`
- permission maps: `legacy_guard_name + legacy_permission_id`
- role decisions: `role_id + resource_action_id`
- assignments: `principal_type + principal_id + role_id + assignment_kind`
- exceptions: `principal_type + principal_id + resource_action_id + effect`

A changed `sourceFingerprint` invalidates all checkpoints.

## Fail-closed mapping

Dry-run blocks (non-zero exit) on:

- unmapped Spatie roles/permissions
- scope-required conversions / invented Nest scope values (no Spatie equivalent)
- ambiguous / stale / cross-guard / orphan / guard-type mismatches
- missing job-title primaries / unknown morph types / soft-deleted principals with roles

## Rollback (disposable only)

Prefer `AUTHZ_MIGRATIONS_DROP_ACK=drop-courses_nestjs_authz_e2e` to drop the disposable schema, or revert with `AUTHZ_MIGRATIONS_REVERT_ACK`.

## Not done in this scaffolding

- No catalog/data writes (`authz_*` rows written: **0**)
- No disposable E2E apply rehearsal
- No shared-schema cutover
