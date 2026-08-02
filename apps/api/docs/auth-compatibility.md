# Phase 4A authentication compatibility choices

- Laravel `config/session.php` defaults `SESSION_LIFETIME` to 120 minutes. Nest normal session TTL is therefore `7200` seconds.
- Laravel's `SessionGuard::$rememberDuration` is `576000` minutes (400 days). Nest remember TTL is `34560000` seconds.
- Admin, teacher, and student routes use `password.confirm:...,1`. The legacy login records an effective roughly three-hour confirmation. Nest treats a successful login as confirmation at the actual current time and grants a three-hour window; it never accepts a future confirmation timestamp.

Nest stores the actual confirmation timestamp and accepts it for `10800` seconds. The helper rejects future values and is used for confirmation checks. Tokens are independent opaque 256-bit bearer values; only their SHA-256 binary hash is persisted. Sessions additionally store a SHA-256 fingerprint of the stored legacy bcrypt credential, so a password change invalidates every prior session. Non-remember sessions slide for Laravel's 120-minute idle lifetime; remember sessions retain their configured absolute expiry.

Failed login limiting is MySQL-backed and shared across processes: only a SHA-256 fingerprint of socket-IP plus normalized identifier is stored, never the identifier or address itself. The table is migration-owned and expiry cleanup is bounded. Runtime, migration, and readiness MySQL clients use UTC explicitly so timestamp comparisons do not depend on the host timezone.
