#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> courses-app portable setup"

need() {
  command -v "$1" >/dev/null 2>&1 || { echo "Missing required command: $1" >&2; exit 1; }
}

need node
need npm
need php
need composer

echo "==> npm install (root)"
npm install

echo "==> npm install (apps/api)"
npm --prefix apps/api install

echo "==> composer install"
composer install --no-interaction

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "==> created .env from .env.example"
  php artisan key:generate
else
  echo "==> .env already exists (left unchanged)"
fi

mkdir -p storage/app/public \
  storage/framework/cache \
  storage/framework/sessions \
  storage/framework/views \
  storage/logs \
  bootstrap/cache

echo
echo "Setup complete."
echo "Next:"
echo "  1) Edit .env database settings (or: docker compose up -d)"
echo "  2) php artisan migrate --force"
echo "  3) php artisan storage:link"
echo "  4) npm run build && npm run build:api"
echo "  5) npm start"
echo "See START_HERE.md"
