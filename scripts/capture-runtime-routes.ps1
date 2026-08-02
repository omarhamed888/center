param([string]$Php = 'php')
$temporary = Join-Path $env:TEMP 'courses-nestjs-route-list.json'
$env:DB_CONNECTION='sqlite'; $env:DB_DATABASE=':memory:'; $env:CACHE_STORE='array'; $env:SESSION_DRIVER='array'; $env:QUEUE_CONNECTION='sync'
& $Php artisan package:discover --ansi
& $Php artisan route:list --json | Set-Content -LiteralPath $temporary -Encoding utf8
node scripts/generate-api-parity.mjs $temporary
