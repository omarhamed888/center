# Deploy / Server readiness

This guide prepares **staging or a dedicated server**. It does **not** authorize production cutover by itself.

Full staging checklist: `apps/api/docs/phase-11-staging-runbook.md`

## 1. What to upload

Upload/copy the whole `courses-app` folder **or** a zip of it.

**Do not upload:**

- `.env` from your laptop (create fresh on the server)
- Local `node_modules` / `vendor` unless you intentionally offline-vendor them
- `storage/logs/*` with sensitive traces

**Do upload:** source, `composer.lock`, `package-lock.json`, `apps/api/package-lock.json`, `.env.example`, docs.

## 2. Server software

- PHP 8.2+ FPM + extensions listed in `REQUIREMENTS.md`
- Composer 2
- Node 20+ (build assets + run Nest; or build on CI and ship `public/build` + `apps/api/dist`)
- MySQL 8 isolated database
- Nginx (or Apache) pointing `root` / `document root` to `public/`
- Process manager for Nest: **PM2**, **systemd**, or **Supervisor** running `node apps/api/dist/main.js`

## 3. First boot on server

```bash
cd /var/www/courses-app   # example path

cp .env.example .env
php artisan key:generate

# Edit .env: APP_URL, DB_*, NEST_DB_*, NEST_IDENTITY_BASE_URL,
# NEST_CORS_ORIGINS, APP_DEBUG=false, APP_ENV=production|staging

composer install --no-interaction --optimize-autoloader --no-dev
npm ci
npm --prefix apps/api ci
npm run build
npm run build:api

php artisan migrate --force
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

Start Nest (example PM2):

```bash
pm2 start apps/api/dist/main.js --name courses-api
pm2 save
```

Nginx: proxy `/api/` to Nest `:3001` **or** expose Nest on an internal port and set `NEST_IDENTITY_BASE_URL` to that URL (Laravel talks to Nest server-side).

## 4. Safe flag rollout

1. Boot with `API_MODE=legacy`, all `NEST_RUNTIME_*=false`, `NEST_DB_ENABLED=false` → confirm Laravel UI.
2. Point `NEST_DB_*` at the **same** app database (after Nest auth/authz tables exist from approved migration rehearsal).
3. Set `NEST_DB_ENABLED=true`, restart Nest, hit `/health`.
4. Enable auth bridge: `API_MODE=nest` only after Nest login/session works.
5. Turn on `NEST_RUNTIME_*` one family at a time (settings → people → groups → …).

## 5. Nest migrations (caution)

Auth/authz Nest migrations are **ack-locked** to disposable schemas in development. On staging, follow the Phase 11 runbook: staging-specific acknowledgements, never production, never shared `courses_nestjs_dev`.

`synchronize: false` must remain. Do not enable TypeORM auto-sync.

## 6. Health checks

- Laravel: `https://your-host/` login page
- Nest: `http://127.0.0.1:3001/health` (or internal URL)
- After `API_MODE=nest`: admin login → session → a settings list with settings flag on

## 7. Rollback

- Set `API_MODE=legacy` and/or disable `NEST_RUNTIME_*` → Laravel Spatie path without Nest business calls
- Keep DB backup taken before migrate/backfill
- PM2/systemd: stop Nest if API must be isolated

## 8. Security reminders

- Never commit `.env`
- Nest refuses plaintext SMTP `mail_password` writes (use Laravel Crypt-compatible values only when implementing secret updates)
- Do not expose Nest bearer tokens in Blade/Vite — Laravel stores the Nest token encrypted in the server session only
