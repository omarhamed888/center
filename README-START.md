# Start the migration workspace

Prerequisites: Node.js/npm, PHP 8.2+ on `PATH`, and Composer on `PATH`. All commands below run only in `D:\1Repos\courses-nestjs`.

1. Create a safe target-only environment: `Copy-Item .env.example .env`, then run `php artisan key:generate`. Replace database settings only with a sanitized development database; do not run migrations.
2. Install dependencies: `npm.cmd run setup`. This runs `npm.cmd install`, installs `apps/api`, and runs `composer install --no-interaction`; it does not invoke `artisan migrate`.
3. Start the reused Blade/Livewire application, Vite assets, and Nest foundation: `npm.cmd run start`. Laravel is at `http://127.0.0.1:8000`, Vite is its development asset server, and Nest listens on `127.0.0.1:3001`.

Useful commands: `npm.cmd run serve:laravel`, `npm.cmd run dev:frontend`, `npm.cmd run dev:api`, `npm.cmd run build`, `npm.cmd run build:api`, `npm.cmd run test:api`, and `npm.cmd run parity:check`.

Phase 4A auth migration commands are deliberately gated: `npm.cmd --prefix apps/api run migration:auth-sessions -- run` requires `NEST_MIGRATIONS_ALLOWED=true` plus explicit database credentials. Use it only against an explicitly named disposable schema. `npm.cmd --prefix apps/api run test:e2e:auth` is likewise disabled until its `AUTH_E2E_DB_ENABLED=true` disposable-target variables are supplied; it creates, verifies, and drops only `courses_nestjs_auth_e2e` on the dedicated target container. See `apps/api/docs/auth-compatibility.md` for the Laravel session/remember/password-confirm choices.

For the isolated legacy migration baseline, create only `courses-nestjs-dev-db` on `127.0.0.1:33307`, set target-local `.env` DB values to that container, then run `php artisan migrate --force`. Never use an existing container, source database, or production database.

If Composer is not installed locally, use a target-only container install: `docker run --rm -v "${PWD}:/app" -w /app composer:2 install --no-interaction --no-scripts`, then explicitly run `php artisan package:discover --ansi` and `php artisan route:list --json` from this target. Do not run `artisan migrate`, mount, copy, or execute commands in the source project. Nest does not touch MySQL unless `NEST_DB_ENABLED=true` has explicit non-placeholder sanitized credentials.
