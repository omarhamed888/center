# Migration state

Phase: 2 foundation complete; Phase 1 runtime verification incomplete (Phase 3 not started).

- Source baseline: `D:\1Repos\courses`, branch `main`, commit `d2a9e59139e758bf00e0d5f7980df14bcc79133c`.
- Dirty source state was preserved in this target by a binary patch (SHA-256 `7DB613DFCAF0AF2C37D504224372EFBF9C8A3035FAA71E5472E0D89141397D8F`) plus the meaningful untracked checklist and public `.htaccess` files. Source was rechecked unchanged after cloning and again on `2026-08-01T23:58:12Z`.
- Baseline proof: original remote `https://github.com/Salma0sama/courses.git`; source branch/commit `main` / `d2a9e59139e758bf00e0d5f7980df14bcc79133c`; source status SHA-256 `6B7613334933CA13B8F0186D7F01361937CD7D317F3BBC9658EF4BC64A805342`; source patch SHA-256 `7DB613DFCAF0AF2C37D504224372EFBF9C8A3035FAA71E5472E0D89141397D8F`; lock SHA-256 composer `5B2606252E300FE37F4ACE5313B23DEFE1F7E722D3325A21B6DF348C56345E51`, root npm `ACC8689477ED17313EBA2264A5AE6C4625FDCD630065DF5DA4CEB8A61BD4D7AC`, API npm `8731270F440C37330393D8DBA5AE95C81739C2787F8AEB029EBA2DB8A80F4C71`; untracked SHA-256 checklist `3D3C154DF96D5BF5CF236524937BE6F6B848C17E67BC0BFB864030C90F6A1EAB`, both `.htaccess` files `5C1029834BACF9E3F8DFDC4B4A32D50F541AC575008F5015E164AE6AF9131A2E`.
- Excluded: source `.env`/history snapshots, ignored databases, logs, `vendor`, and `node_modules`. No migrations were run.
- Inventory: Laravel 11 + Livewire, MySQL configuration, session guards `admin`/`teacher`/`student`, Spatie permissions, 76 legacy migrations, reports/downloads/imports, commands including `students:promote`, and Echo/Pusher evidence. `API_PARITY.json` is a numeric static endpoint/Livewire/non-HTTP inventory; runtime verification remains incomplete.
- NestJS: `apps/api` has validated config, disabled-by-default sanitized MySQL configuration (`synchronize: false`), global validation/error JSON, JSON logging, Helmet/CORS, `/health`, and tests.

Runtime baseline: verified Composer 2.10.2 was installed under a temporary target-only tool path after SHA-384 installer verification; `package:discover` and `route:list --json` completed with SQLite in-memory process overrides. API parity now includes 816 authoritative runtime routes. A new isolated MySQL 8.4 container `courses-nestjs-dev-db` is bound only to `127.0.0.1:33307`; legacy migrations completed there (73 tables). Credentials remain only in ignored target `.env`.

Phase 3 identity foundation: deterministic legacy test settings now require `testing` plus SQLite `:memory:` before feature tests run. Nest has opt-in, read-only mappings for admins/teachers/students and Spatie role/permission pivots; they are not registered when `NEST_DB_ENABLED=false`, never map `users`, make no migrations, and expose no auth endpoint. Lookup keeps admin → teacher → student precedence, soft-delete filtering, explicit activity handling, `utf8mb4_unicode_ci` comparison, and collision logs limited to types/count.

Identity review hardening: PHPUnit forces all test environment values and rejects unsafe process state before boot. Identity lookup limits each source to two rows and fails closed on per-table ambiguity. `npm --prefix apps/api run schema:identity` is explicit opt-in and restricted to the target-only `127.0.0.1:33307/courses_nestjs_dev` database; it verifies entity columns, types, nullability, defaults, collations, and primary-key order without writes.

Next: reconcile individual runtime contracts and start Phase 3 persistence mapping; do not use the source or production database.
