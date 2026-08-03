# Phase 10 — Full QA / security / performance checklist

Status: **disposable auth/authz E2E green; parity:check blocked; Full QA is NOT green. Do NOT claim GO.**

Master goal (compact): contract, unit, integration, E2E, migration rollback, direct unauthorized requests, build/type checks, permission/anti-escalation, audit, and performance. Fix critical/high before continuing to staging (Phase 11).

## Safety locks (unchanged)

- Never mutate source `D:\1Repos\courses`, shared `courses_nestjs_dev`, staging, or production.
- Disposable MySQL only: `127.0.0.1:33307` schemas `courses_nestjs_auth_e2e` / `courses_nestjs_authz_e2e`.
- Default `npm run test:phase10:smoke` is **unit-only** (no DB). Optional E2E smoke requires explicit disposable enable flags and never opens shared schema.

## Inventory baselines

| Gate | Target | Notes |
|---|---|---|
| Laravel runtime routes | **816** | Phase 4B bridge preserved all 816 web routes; later Nest/admin inventory drift may show `API_PARITY.parity.runtimeHttpTotal` higher (e.g. 828) — document any delta, do not silently drop Laravel URIs. |
| Static candidates | **1204** | Phase 1 inventory (endpoint + Livewire + non-HTTP). Current `API_PARITY` may report a later static total (e.g. 1216) — keep `parity:check` green and explain growth. |
| Nest `/api/v1` surfaces | `nestApiSurfaces` | Contract smoke asserts every HTTP surface path has a matching `@Controller`. CLI-only rows assert command entrypoints exist. |
| Auth bridge migrated | **4 / runtime** | Login/me/confirm/logout Nest authority when `API_MODE=nest`; not a claim that all 816 are Nest HTTP. |

## Gate matrix

### A. Unit

- [x] `npm run test:phase10:smoke` (default) green — aggregates auth, authz, backfill, key domain unit specs + Nest surface contract + unauthorized/cell inventory matrix.
- [ ] Full `npm test` (apps/api) green when closing Phase 10.
- [x] Anti-escalation / authority helpers covered (`authorization-mutation-authority`, security allowlists).
- [x] Auth bcrypt/limiter/session fingerprint unit coverage remains green. — `auth.service.spec` **15/15** (2026-08-03).

### B. Integration / disposable E2E

- [x] Auth disposable E2E (`AUTH_E2E_DB_ENABLED=true`, schema `courses_nestjs_auth_e2e`) — login/me/confirm/logout + migration up/down/up. **5/5 passed** (2026-08-03).
- [x] Authz disposable E2E (`AUTHZ_MIGRATIONS_*` acks, schema `courses_nestjs_authz_e2e`) — resolver, mutations, concurrency, anti-escalation, up/down/up + drop. **16/16 passed**; shared fingerprint unchanged.
- [x] Optional `npm run test:phase10:smoke:e2e` only when those disposable flags are set (skipped/no-op otherwise for missing flags). — disposable auth + authz suites exercised with explicit acks (same suites as smoke:e2e).
- [ ] Domain disposable E2E suites (settings/people/groups/exams/financials/reports) exercised under runtime flags on disposable DB only — **not** shared schema.

### C. Contract

- [ ] `npm run parity:check` (root) — inventory integrity. **Blocked 2026-08-03:** `Stale/impossible evidence for livewire:app/Livewire/Admin/ExamDetails.php:__construct` (script exists; gate not green).
- [x] Nest `nestApiSurfaces` ↔ controller static contract (`src/parity/nest-api-surfaces.contract.spec.ts`).
- [x] Nest `@AuthorizationCell` inventory ↔ Phase 7 `nestApiSurfaces.cells` patterns (`src/parity/authorization-cell-inventory.contract.spec.ts`).
- [ ] Frontend Nest-mode pilots (Laravel Pest) still pass for bridged pages without inventing new Laravel route migrations.

### D. Unauthorized / authz denial

- [x] Unauthenticated Nest business routes → 401 — unit matrix (`AuthSessionGuard`) for authz/settings/people/groups/exams/financials/reports/integrations; disposable E2E covers selected HTTP paths when flags set.
- [x] Teacher (or non-privileged) actor → 403 on admin cells — unit matrix (`AuthorizationCellGuard` deny→403) + existing disposable E2E teacher denials.
- [x] Authorization check rejects caller-supplied identity; session principal only (`AuthorizationCheckController` + session guard attach).
- [x] Direct unauthorized API requests against every Nest surface family (authz, settings, people, groups, exams, financials, reports, integrations) — unit guard matrix (no shared DB); auth login remains public; disposable HTTP E2E still optional for live status codes.

### E. Anti-escalation & Super Admin protection

- [x] Actor cannot grant/assign/override beyond effective authority. — `scopePlanIsSubset` + deny-all authority unit asserts; disposable E2E broadening denials.
- [x] Self-lockout / last-super / protected principal controls remain fail-closed. — mutation error-code contract + disposable E2E protected/last-super invariants.
- [x] Scheduled-holder / fanout / narrowing-broadening boundaries from Phase 5A still green. — disposable E2E 2026→2031 escape, 64 fanout, broadening impact.

### F. Migration up / down / up

- [x] Auth sessions migration: up → down → up on disposable auth E2E only; Laravel `migrations` ledger preserved; shared fingerprint unchanged.
- [x] Authz kernel migration: up → down → up + acknowledged drop on disposable authz E2E only.
- [x] No Nest migration ever targets `courses_nestjs_dev` without explicit allow (current gates refuse shared). Shared fingerprint before=after `b2c16f7fc0bb8a2f35fb8bd7367d458c496752c476585a36e2d5ecf1f7180f22` (73 tables).

### G. Audit

- [x] Authz audit: append-only, event allowlists, no secrets in payloads (unit + disposable).
- [ ] Operational OwenIt-compatible `audits` writes on financial/exam mutations (unit + disposable where present).
- [ ] Track-financials report reads audit rows without leaking secrets.

### H. Performance / N+1 notes

- [ ] List endpoints paginate (`limit`/`per_page` bounds honored).
- [x] Snapshot/resolver loads stay bounded (no unbounded relationship walks; 64-node / fanout sentinels). — disposable E2E 64-scope + 64-fanout sentinels.
- [ ] Document known N+1 or enrichment stubs (Phase 8 list name stubs still id-only) — fix or accept with ticket before GO.
- [ ] Auth rate limiter remains atomic shared-counter (no per-request full table scans).

### I. Build / type / frontend

- [ ] `npm run build:api` (tsc) clean.
- [ ] Laravel `API_MODE=legacy` still boots; Nest-mode pilots green.
- [ ] Vite build OK for reused admin assets.

## Commands (scaffolding)

```bash
# Unit-only Phase 10 smoke (default — no disposable DB)
cd apps/api && npm run test:phase10:smoke

# Optional disposable E2E smoke (requires explicit flags; skips suites when unset)
cd apps/api && npm run test:phase10:smoke:e2e

# Inventory contract
cd ../.. && npm run parity:check
```

## Remaining before Phase 10 green (not claimed)

1. Close all unchecked gates above with evidence.
2. ~~Domain-wide unauthorized matrix across Nest surfaces~~ — **unit matrix landed** (`unauthorized-surface-matrix.spec.ts` + cell inventory); optional disposable HTTP sweep still open for live 401/403 evidence.
3. Full disposable E2E pass + shared-schema fingerprint proof unchanged.
4. Performance/N+1 pass notes for list/report hotspots.
5. Critical/high defect burn-down only — then Phase 11 staging (still no production).
