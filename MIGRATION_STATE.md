# Migration state

Phase: 2 foundation complete (Phase 3 not started).

- Source baseline: `D:\1Repos\courses`, branch `main`, commit `d2a9e59139e758bf00e0d5f7980df14bcc79133c`.
- Dirty source state was preserved in this target by a binary patch (SHA-256 `7DB613DFCAF0AF2C37D504224372EFBF9C8A3035FAA71E5472E0D89141397D8F`) plus the meaningful untracked checklist and public `.htaccess` files. Source was rechecked unchanged after cloning.
- Excluded: source `.env`/history snapshots, ignored databases, logs, `vendor`, and `node_modules`. No migrations were run.
- Inventory: Laravel 11 + Livewire, MySQL configuration, session guards `admin`/`teacher`/`student`, Spatie permissions, 76 legacy migrations, reports/downloads/imports, and dormant scheduler commands. See `API_PARITY.json`.
- NestJS: `apps/api` has validated config, disabled-by-default sanitized MySQL configuration (`synchronize: false`), global validation/error JSON, JSON logging, Helmet/CORS, `/health`, and tests.

Blocker: Composer is unavailable on PATH, so `artisan route:list` and legacy PHP tests still need verification. Next: Phase 3 schema/persistence mapping only after a sanitized MySQL snapshot is supplied.
