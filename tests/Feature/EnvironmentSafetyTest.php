<?php

use Tests\TestCase;

it('starts from the deterministic non-production SQLite test baseline', function () {
    expect(app()->environment())->toBe('testing')
        ->and(config('database.default'))->toBe('sqlite')
        ->and(config('database.connections.sqlite.database'))->toBe(':memory:')
        ->and(config('cache.default'))->toBe('array')
        ->and(config('session.driver'))->toBe('array')
        ->and(config('queue.default'))->toBe('sync')
        ->and(config('mail.default'))->toBe('array');
});

it('rejects a MySQL test configuration before a test can use it', function () {
    config(['database.default' => 'mysql']);

    expect(fn () => TestCase::assertSafeTestEnvironment())
        ->toThrow(\LogicException::class, 'in-memory SQLite');
});

it('rejects inherited MySQL before application boot without changing process state', function () {
    $inherited = ['APP_ENV' => 'testing', 'DB_CONNECTION' => 'mysql', 'DB_DATABASE' => 'courses_nestjs_dev'];

    expect(fn () => TestCase::assertSafeProcessEnvironment($inherited))
        ->toThrow(\LogicException::class, 'process-level');
    expect($_ENV['DB_CONNECTION'])->toBe('sqlite')
        ->and($_ENV['DB_DATABASE'])->toBe(':memory:');
});
