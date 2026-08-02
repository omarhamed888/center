<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use LogicException;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        self::assertSafeTestEnvironment();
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
