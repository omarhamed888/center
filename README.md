# Courses App

Laravel 11 (Blade/Livewire) + NestJS API — portable release package.

**Start here:** [START_HERE.md](START_HERE.md)

Also see:

- [REQUIREMENTS.md](REQUIREMENTS.md)
- [DEPLOY.md](DEPLOY.md)
- [README-START.md](README-START.md) (dev commands)
- [MIGRATION_STATE.md](MIGRATION_STATE.md)

```powershell
.\scripts\portable-setup.ps1
npm run start
```

## React admin SPA (`apps/web`)

Nest-only RTL admin UI (مجموعات التفوق). See [apps/web/README.md](apps/web/README.md).

```powershell
npm run setup:node
npm run dev:api
npm run dev:web
```

Build: `npm run build:web`. CORS must include `http://127.0.0.1:5173` and `http://localhost:5173`.
