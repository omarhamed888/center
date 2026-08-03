<?php

namespace App\Authorization;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use Illuminate\Http\Client\Response;
use JsonException;

final class NestAuthorizationResponseDecoder
{
    public function decision(Response $response): bool
    {
        if ($response->status() === 401) {
            throw new NestAuthorizationSessionRejected;
        }
        if (! in_array($response->status(), [200, 403], true)) {
            throw new IdentityServiceUnavailable;
        }

        $contentType = strtolower((string) $response->header('Content-Type'));
        if (! str_starts_with($contentType, 'application/json')) {
            throw new IdentityServiceUnavailable;
        }

        try {
            $payload = json_decode($response->body(), true, 8, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new IdentityServiceUnavailable;
        }

        if (! is_array($payload)
            || array_keys($payload) !== ['allowed']
            || ! is_bool($payload['allowed'])) {
            throw new IdentityServiceUnavailable;
        }
        if (($response->status() === 200) !== $payload['allowed']) {
            throw new IdentityServiceUnavailable;
        }

        return $payload['allowed'];
    }
}
