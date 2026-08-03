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
  --snapshot=./path/spatie-snapshot.json
```

- Default mode is `--dry-run` (no database connection, no writes).
- `--execute` validates the existing AUTHZ migration gates, then **refuses** to mutate the catalog (Phase 9 scaffolding).

## Design delivered

| Piece | Location |
|---|---|
| Dry-run planner + validation report | `src/backfill/authorization/spatie-authz-backfill-planner.ts` |
| Checkpoint / idempotency / rollback types | `src/backfill/authorization/backfill.types.ts` |
| Execute gates (reuse authz migration factory) | `src/backfill/authorization/assert-authz-backfill-execute-gates.ts` |
| Spatie name → Nest cell catalog | `src/backfill/authorization/spatie-permission-name-catalog.ts` |
| Phase 5A mapper (fail-closed) | `src/authorization/catalog/legacy-mapping-dry-run.ts` |
| Unit tests (no live DB) | `src/backfill/authorization/spatie-authz-backfill-planner.spec.ts` |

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
- scope-required conversions
- ambiguous / stale / cross-guard / orphan / guard-type mismatches
- missing job-title primaries

## Rollback (disposable only)

Prefer `AUTHZ_MIGRATIONS_DROP_ACK=drop-courses_nestjs_authz_e2e` to drop the disposable schema, or revert with `AUTHZ_MIGRATIONS_REVERT_ACK`.

## Not done in this scaffolding

- No catalog/data writes
- No disposable E2E apply rehearsal
- No shared-schema cutover
