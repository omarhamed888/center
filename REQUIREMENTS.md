# Requirements

## Runtime

| Component | Version | Notes |
|-----------|---------|--------|
| PHP | ^8.2 (8.4 recommended) | CLI + FPM/CGI on server |
| Composer | 2.x | `composer install --no-interaction` |
| Node.js | 20+ LTS | Used for Vite frontend + Nest API |
| npm | Comes with Node | Root + `apps/api` |
| MySQL | 8.0+ / 8.4 | Isolated schema only for first bring-up |
| Docker | Optional | See `docker-compose.yml` for local MySQL |

### PHP extensions

`mbstring`, `openssl`, `pdo_mysql`, `tokenizer`, `xml`, `ctype`, `json`, `bcmath`, `fileinfo`, `gd` (or imagick), `curl`, `zip`

## Project layout

```
courses-app/
  app/                 Laravel application
  apps/api/            NestJS API (TypeScript)
  Modules/             Laravel modules (admin auth, …)
  public/              Web root (Laravel)
  resources/           Blade + Vite assets
  scripts/             Setup / parity helpers
  docker-compose.yml   Local MySQL only
  .env.example         Template (copy to .env — never commit .env)
  START_HERE.md        First document to open
  DEPLOY.md            Server / staging steps
```

## Install commands

```powershell
# Windows
.\scripts\portable-setup.ps1

# Linux / macOS
bash scripts/portable-setup.sh
```

Equivalent manual steps:

```bash
npm install
npm --prefix apps/api install
composer install --no-interaction
```

## Useful npm scripts (repo root)

| Script | Purpose |
|--------|---------|
| `npm run setup` | Install Node (root+api) + Composer |
| `npm start` / `npm run dev` | Laravel :8000 + Vite + Nest :3001 |
| `npm run build` | Vite production assets → `public/build` |
| `npm run build:api` | Compile Nest → `apps/api/dist` |
| `npm run test:api` | Nest unit tests |
| `npm run parity:check` | API parity inventory check |

## Nest feature flags (all default OFF)

See `.env.example`:

- `API_MODE=legacy|nest`
- `NEST_DB_ENABLED`
- `NEST_RUNTIME_AUTHORIZATION_ENABLED`
- `NEST_RUNTIME_SETTINGS_ENABLED`
- `NEST_RUNTIME_PEOPLE_ENABLED`
- `NEST_RUNTIME_GROUPS_ENABLED`
- `NEST_RUNTIME_EXAMS_ENABLED`
- `NEST_RUNTIME_FINANCIALS_ENABLED`
- `NEST_RUNTIME_REPORTS_ENABLED`
- `NEST_RUNTIME_INTEGRATIONS_ENABLED`
- `NEST_RUNTIME_FILE_MANAGER_ENABLED`

Enable gradually after auth/session smoke on an isolated database.

## What is intentionally NOT in this folder

- `.env` (secrets)
- `node_modules` / `vendor` (install locally)
- Production credentials
- Source project `D:\1Repos\courses` (untouched original)
