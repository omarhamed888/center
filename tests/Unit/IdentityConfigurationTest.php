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

it('accepts normalized loopback HTTP and explicit HTTPS api v1 base urls', function () {
    expect(IdentityConfiguration::nestBaseUrl('http://127.0.0.1:3001/api/v1'))->toBe('http://127.0.0.1:3001/api/v1')
        ->and(IdentityConfiguration::nestBaseUrl('http://[::1]:3001/api/v1/'))->toBe('http://[::1]:3001/api/v1')
        ->and(IdentityConfiguration::nestBaseUrl('https://identity.example.com/api/v1'))->toBe('https://identity.example.com/api/v1')
        ->and(IdentityConfiguration::nestBaseUrl('https://identity.example.com:8443/api/v1/'))->toBe('https://identity.example.com:8443/api/v1');

    foreach ([
        'http://example.com:3001/api/v1',
        'http://localhost:3001/api/v1',
        'http://user@127.0.0.1:3001/api/v1',
        'http://127.0.0.1/api/v1',
        'http://127.0.0.1:0/api/v1',
        'http://127.0.0.1:3001/api/v1?debug=1',
        'http://127.0.0.1:3001/api/v1#fragment',
        'https://user@identity.example.com/api/v1',
        'https://identity.example.com/api/v1?debug=1',
        'https://identity.example.com/api/v1#fragment',
        'https://identity.example.com:0/api/v1',
        'ftp://identity.example.com:21/api/v1',
    ] as $invalid) {
        expect(fn () => IdentityConfiguration::nestBaseUrl($invalid))->toThrow(LogicException::class, 'HTTP loopback or HTTPS');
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
