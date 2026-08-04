#Requires -Version 5.1
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host "==> courses-app portable setup" -ForegroundColor Cyan

function Assert-Command($name) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    throw "Missing required command: $name"
  }
}

Assert-Command "node"
Assert-Command "npm.cmd"
Assert-Command "php"
Assert-Command "composer"

$nodeMajor = [int]((node -v) -replace '[^0-9].*', '')
if ($nodeMajor -lt 20) {
  Write-Warning "Node.js $($(node -v)) detected; 20+ LTS is recommended."
}

Write-Host "==> npm install (root)"
npm.cmd install
if ($LASTEXITCODE -ne 0) { throw "npm install failed" }

Write-Host "==> npm install (apps/api)"
npm.cmd --prefix apps/api install
if ($LASTEXITCODE -ne 0) { throw "apps/api npm install failed" }

Write-Host "==> composer install"
composer install --no-interaction
if ($LASTEXITCODE -ne 0) { throw "composer install failed" }

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Host "==> created .env from .env.example"
  php artisan key:generate
} else {
  Write-Host "==> .env already exists (left unchanged)"
}

@(
  "storage\app\public",
  "storage\framework\cache",
  "storage\framework\sessions",
  "storage\framework\views",
  "storage\logs",
  "bootstrap\cache"
) | ForEach-Object {
  New-Item -ItemType Directory -Force -Path $_ | Out-Null
}

Write-Host ""
Write-Host "Setup complete." -ForegroundColor Green
Write-Host "Next:"
Write-Host "  1) Edit .env database settings (or: docker compose up -d)"
Write-Host "  2) php artisan migrate --force"
Write-Host "  3) php artisan storage:link"
Write-Host "  4) npm.cmd run build && npm.cmd run build:api"
Write-Host "  5) npm.cmd run start"
Write-Host "See START_HERE.md"
