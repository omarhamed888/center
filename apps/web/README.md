# React admin SPA (Vite + TypeScript)

Nest-only UI for **مجموعات التفوق**. Talks to the Nest API at `http://127.0.0.1:3001/api/v1`.

## Prerequisites

- Nest API running (`npm run dev:api` from repo root)
- Local fixture user: `superadmin` / `nest-php-laravel-fixture`

## CORS

Nest must allow the Vite origin. Set in root `.env`:

```env
NEST_CORS_ORIGINS=http://127.0.0.1:8000,http://localhost:8000,http://127.0.0.1:5173,http://localhost:5173
```

Restart the API after changing CORS.

## Run

From repo root:

```bash
npm run dev:web
```

Or locally:

```bash
cd apps/web
npm install
npm run dev
```

Open http://127.0.0.1:5173

## Build

```bash
npm run build:web
# or: npm --prefix apps/web run build
```

## Auth

- `POST /auth/login` body `{ identifier, password, remember }`
- Store `token`, send `Authorization: Bearer <token>`

## Pages

| Route | API |
| --- | --- |
| `/login` | `POST /auth/login` |
| `/` | `GET /authorization/system-state` |
| `/authorization/job-titles` | `GET /authorization/job-titles` |
| `/authorization/roles` | `GET /authorization/roles` |
| `/authorization/principals` | `GET /authorization/principals` |
| `/authorization/audit` | `GET /authorization/audit-events` |
| `/people/admins` | `GET /people/admins` |
| `/people/teachers` | `GET /people/teachers` |
| `/people/students` | `GET /people/students` |
| `/settings/departments` | `GET/POST /settings/departments` |

Optional env: `VITE_API_BASE_URL` (default `http://127.0.0.1:3001/api/v1`).
