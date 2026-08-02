<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use LogicException;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        self::assertSafeProcessEnvironment();
        parent::setUp();

        self::assertSafeTestEnvironment();
    }

    /** @param array<string, string|false|null>|null $environment */
    public static function assertSafeProcessEnvironment(?array $environment = null): void
    {
        $environment ??= [
            'APP_ENV' => $_ENV['APP_ENV'] ?? $_SERVER['APP_ENV'] ?? getenv('APP_ENV'),
            'DB_CONNECTION' => $_ENV['DB_CONNECTION'] ?? $_SERVER['DB_CONNECTION'] ?? getenv('DB_CONNECTION'),
            'DB_DATABASE' => $_ENV['DB_DATABASE'] ?? $_SERVER['DB_DATABASE'] ?? getenv('DB_DATABASE'),
        ];

        if (($environment['APP_ENV'] ?? null) !== 'testing'
            || ($environment['DB_CONNECTION'] ?? null) !== 'sqlite'
            || ($environment['DB_DATABASE'] ?? null) !== ':memory:') {
            throw new LogicException('Legacy tests require process-level APP_ENV=testing with an in-memory SQLite database.');
        }
    }

    public static function assertSafeTestEnvironment(): void
    {
        if (app()->environment() !== 'testing'
            || config('database.default') !== 'sqlite'
            || config('database.connections.sqlite.database') !== ':memory:') {
            throw new LogicException('Legacy tests require APP_ENV=testing with an in-memory SQLite database.');
        }
    }
}
