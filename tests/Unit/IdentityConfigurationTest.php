<?php

use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;

it('accepts only the two explicit identity modes', function () {
    expect(IdentityConfiguration::mode('legacy'))->toBe(IdentityMode::Legacy)
        ->and(IdentityConfiguration::mode('nest'))->toBe(IdentityMode::Nest);

    foreach (['', 'NEST', 'hybrid', null, true] as $invalid) {
        expect(fn () => IdentityConfiguration::mode($invalid))->toThrow(LogicException::class, 'API_MODE');
    }
});

it('accepts only exact loopback HTTP api v1 base urls', function () {
    expect(IdentityConfiguration::nestBaseUrl('http://127.0.0.1:3001/api/v1'))->toBe('http://127.0.0.1:3001/api/v1');

    foreach ([
        'https://127.0.0.1:3001/api/v1',
        'http://example.com:3001/api/v1',
        'http://localhost:3001/api/v1',
        'http://user@127.0.0.1:3001/api/v1',
        'http://127.0.0.1/api/v1',
        'http://127.0.0.1:0/api/v1',
        'http://127.0.0.1:3001/api/v1/',
        'http://127.0.0.1:3001/api/v1?debug=1',
        'http://127.0.0.1:3001/api/v1#fragment',
    ] as $invalid) {
        expect(fn () => IdentityConfiguration::nestBaseUrl($invalid))->toThrow(LogicException::class, 'loopback');
    }

    foreach ([null, ''] as $missing) {
        expect(fn () => IdentityConfiguration::nestBaseUrl($missing))->toThrow(LogicException::class, 'required');
    }
});

it('requires bounded integer timeout values', function () {
    expect(IdentityConfiguration::timeoutMilliseconds('500', 'TIMEOUT'))->toBe(500)
        ->and(IdentityConfiguration::timeoutMilliseconds(2000, 'TIMEOUT'))->toBe(2000);

    foreach ([true, false, null, '', '1.5', -1, 0, 10001] as $invalid) {
        expect(fn () => IdentityConfiguration::timeoutMilliseconds($invalid, 'TIMEOUT'))
            ->toThrow(LogicException::class, 'TIMEOUT');
    }
});

it('rejects unsafe Nest session drivers while preserving legacy behavior', function () {
    IdentityConfiguration::assertSessionDriver(IdentityMode::Legacy, 'cookie', false);
    IdentityConfiguration::assertSessionDriver(IdentityMode::Nest, 'file', false);
    IdentityConfiguration::assertSessionDriver(IdentityMode::Nest, 'array', true);

    expect(fn () => IdentityConfiguration::assertSessionDriver(IdentityMode::Nest, 'cookie', true))
        ->toThrow(LogicException::class, 'cookie session driver');
    expect(fn () => IdentityConfiguration::assertSessionDriver(IdentityMode::Nest, 'array', false))
        ->toThrow(LogicException::class, 'only for Nest identity tests');
});
