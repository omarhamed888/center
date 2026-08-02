# Phase 4A authentication compatibility choices

- Laravel `config/session.php` defaults `SESSION_LIFETIME` to 120 minutes. Nest normal session TTL is therefore `7200` seconds.
- Laravel's `SessionGuard::$rememberDuration` is `576000` minutes (400 days). Nest remember TTL is `34560000` seconds.
- Admin, teacher, and student routes use `password.confirm:...,1`. The AdminRoleAuth module's login and confirmation controllers store `auth.password_confirmed_at` as `time() + 10800`, which makes the legacy middleware's effective confirmation window about 10801 seconds because it subtracts that future value from the current time.

Nest stores the actual confirmation timestamp and accepts it for `10800` seconds. This intentional one-second difference removes the future-timestamp bug while preserving the practical three-hour window. Tokens are independent opaque 256-bit bearer values; only their SHA-256 binary hash is persisted.
