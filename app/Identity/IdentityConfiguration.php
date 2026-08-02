<?php

namespace App\Identity;

use LogicException;

final class IdentityConfiguration
{
    public static function mode(mixed $value): IdentityMode
    {
        if (! is_string($value) || IdentityMode::tryFrom($value) === null) {
            throw new LogicException('API_MODE must be exactly legacy or nest.');
        }

        return IdentityMode::from($value);
    }

    public static function nestBaseUrl(mixed $value): string
    {
        if (! is_string($value) || $value === '') {
            throw new LogicException('NEST_IDENTITY_BASE_URL is required in Nest identity mode.');
        }

        $parts = parse_url($value);
        if ($parts === false) {
            throw new LogicException('NEST_IDENTITY_BASE_URL must be an exact HTTP loopback or HTTPS /api/v1 URL.');
        }

        $scheme = $parts['scheme'] ?? null;
        $host = $parts['host'] ?? null;
        $port = $parts['port'] ?? null;
        $loopbackHosts = ['127.0.0.1', '::1', '[::1]'];
        if (! in_array($scheme, ['http', 'https'], true)
            || ! is_string($host)
            || $host === ''
            || ($scheme === 'http' && ! in_array($host, $loopbackHosts, true))
            || ($scheme === 'http' && $port === null)
            || ($port !== null && ($port < 1 || $port > 65535))
            || ! in_array($parts['path'] ?? null, ['/api/v1', '/api/v1/'], true)
            || isset($parts['user'])
            || isset($parts['pass'])
            || isset($parts['query'])
            || isset($parts['fragment'])) {
            throw new LogicException('NEST_IDENTITY_BASE_URL must be an exact HTTP loopback or HTTPS /api/v1 URL.');
        }

        return rtrim($value, '/');
    }

    public static function timeoutMilliseconds(mixed $value, string $name): int
    {
        if (! is_int($value) && (! is_string($value) || ! preg_match('/\A[0-9]+\z/D', $value))) {
            throw new LogicException("{$name} must be an integer number of milliseconds.");
        }

        $timeout = (int) $value;
        if ($timeout < 1 || $timeout > 10000) {
            throw new LogicException("{$name} must be between 1 and 10000 milliseconds.");
        }

        return $timeout;
    }

    public static function assertSessionDriver(IdentityMode $mode, string $driver, bool $testing): void
    {
        if ($mode !== IdentityMode::Nest) {
            return;
        }
        if ($driver === 'cookie') {
            throw new LogicException('The cookie session driver is forbidden in Nest identity mode.');
        }
        if ($driver === 'array' && ! $testing) {
            throw new LogicException('The array session driver is allowed only for Nest identity tests.');
        }
    }
}
