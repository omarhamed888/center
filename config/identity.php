<?php

return [
    'mode' => env('API_MODE', 'legacy'),
    'nest' => [
        'base_url' => env('NEST_IDENTITY_BASE_URL'),
        'connect_timeout_ms' => env('NEST_IDENTITY_CONNECT_TIMEOUT_MS', 500),
        'request_timeout_ms' => env('NEST_IDENTITY_REQUEST_TIMEOUT_MS', 2000),
        'runtime_authorization_enabled' => env('NEST_RUNTIME_AUTHORIZATION_ENABLED', false),
        'password_confirmation_ttl_seconds' => 10800,
    ],
];
