<?php

return [
    'mode' => env('API_MODE', 'legacy'),
    'nest' => [
        'base_url' => env('NEST_IDENTITY_BASE_URL'),
        'connect_timeout_ms' => env('NEST_IDENTITY_CONNECT_TIMEOUT_MS', 500),
        'request_timeout_ms' => env('NEST_IDENTITY_REQUEST_TIMEOUT_MS', 2000),
        'runtime_authorization_enabled' => env('NEST_RUNTIME_AUTHORIZATION_ENABLED', false),
        // Phase 8: Laravel admin settings pages may call Nest when API_MODE=nest and this is true.
        'runtime_settings_enabled' => env('NEST_RUNTIME_SETTINGS_ENABLED', false),
        // Phase 8: Laravel admin people pages may call Nest when API_MODE=nest and this is true.
        'runtime_people_enabled' => env('NEST_RUNTIME_PEOPLE_ENABLED', false),
        // Phase 8: Laravel admin groups pages may call Nest when API_MODE=nest and this is true.
        'runtime_groups_enabled' => env('NEST_RUNTIME_GROUPS_ENABLED', false),
        // Phase 8: Laravel admin exam pages may call Nest when API_MODE=nest and this is true.
        'runtime_exams_enabled' => env('NEST_RUNTIME_EXAMS_ENABLED', false),
        // Phase 8: Laravel admin financial pages may call Nest when API_MODE=nest and this is true.
        'runtime_financials_enabled' => env('NEST_RUNTIME_FINANCIALS_ENABLED', false),
        // Phase 8: Laravel admin report bridges may call Nest when API_MODE=nest and this is true.
        'runtime_reports_enabled' => env('NEST_RUNTIME_REPORTS_ENABLED', false),
        // Phase 8: student notifications list/mark-as-seen via Nest when API_MODE=nest and this is true.
        'runtime_integrations_enabled' => env('NEST_RUNTIME_INTEGRATIONS_ENABLED', false),
        'password_confirmation_ttl_seconds' => 10800,
    ],
];

