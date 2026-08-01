# Start the migration workspace

1. Install Node.js, then run `npm.cmd run setup` from this folder.
2. Copy `.env.example` to a new local `.env` and keep `API_MODE=legacy` until frontend compatibility work begins.
3. Run `npm.cmd run start` for the Vite frontend and NestJS API together. Frontend only: `npm.cmd run dev:frontend`. API only: `npm.cmd run dev:api`.
4. Build: `npm.cmd run build` and `npm.cmd run build:api`. Test API: `npm.cmd run test:api`. Check the inventory: `npm.cmd run parity:check`.

The API listens on `127.0.0.1:3001` by default and exposes `GET /health`. It does not connect to MySQL unless `NEST_DB_ENABLED=true` points to a sanitized development database. Never use the original or production database.
