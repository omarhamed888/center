<?php

namespace App\Identity;

use App\Identity\Exceptions\IdentityProtocolException;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Http\Client\Response;

final class NestResponseDecoder
{
    /** @return array{token: string, principal: IdentityPrincipal, expiresAt: DateTimeImmutable, confirmedAt: ?DateTimeImmutable} */
    public function login(Response $response): array
    {
        $payload = $this->jsonObject($response, ['token', 'tokenType', 'principal', 'expiresAt', 'confirmedAt']);
        if ($payload['tokenType'] !== 'Bearer' || ! is_string($payload['token']) || ! preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $payload['token'])) {
            throw new IdentityProtocolException;
        }

        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $expiresAt = $this->utcDate($payload['expiresAt']);
        $confirmedAt = $this->nullableUtcDate($payload['confirmedAt']);
        if ($expiresAt <= $now || ($confirmedAt !== null && $confirmedAt > $now)) {
            throw new IdentityProtocolException;
        }

        return [
            'token' => $payload['token'],
            'principal' => $this->principal($payload['principal']),
            'expiresAt' => $expiresAt,
            'confirmedAt' => $confirmedAt,
        ];
    }

    public function me(Response $response): IdentitySession
    {
        $payload = $this->jsonObject($response, ['principal', 'session']);
        if (! is_array($payload['session']) || ! $this->hasExactKeys($payload['session'], ['id', 'issuedAt', 'expiresAt', 'confirmedAt'])) {
            throw new IdentityProtocolException;
        }

        $session = $payload['session'];
        if (! is_string($session['id']) || ! preg_match('/\A[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/D', $session['id'])) {
            throw new IdentityProtocolException;
        }

        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $issuedAt = $this->utcDate($session['issuedAt']);
        $expiresAt = $this->utcDate($session['expiresAt']);
        $confirmedAt = $this->nullableUtcDate($session['confirmedAt']);
        if ($issuedAt > $now || $expiresAt <= $now || $expiresAt <= $issuedAt || ($confirmedAt !== null && $confirmedAt > $now)) {
            throw new IdentityProtocolException;
        }

        return new IdentitySession($session['id'], $this->principal($payload['principal']), $issuedAt, $expiresAt, $confirmedAt);
    }

    public function confirmation(Response $response): DateTimeImmutable
    {
        $payload = $this->jsonObject($response, ['confirmedAt']);
        $confirmedAt = $this->utcDate($payload['confirmedAt']);
        if ($confirmedAt > new DateTimeImmutable('now', new DateTimeZone('UTC'))) {
            throw new IdentityProtocolException;
        }

        return $confirmedAt;
    }

    /** @param list<string> $keys @return array<string, mixed> */
    private function jsonObject(Response $response, array $keys): array
    {
        $contentType = strtolower(trim(explode(';', (string) $response->header('Content-Type'), 2)[0]));
        $payload = $response->json();
        if ($contentType !== 'application/json' || ! is_array($payload) || array_is_list($payload) || ! $this->hasExactKeys($payload, $keys)) {
            throw new IdentityProtocolException;
        }

        return $payload;
    }

    private function principal(mixed $value): IdentityPrincipal
    {
        if (! is_array($value) || ! $this->hasExactKeys($value, ['type', 'id']) || ! is_string($value['type'] ?? null) || ! is_string($value['id'] ?? null)) {
            throw new IdentityProtocolException;
        }

        $type = IdentityType::tryFrom($value['type']);
        if ($type === null || ! $this->isCanonicalUint64($value['id'])) {
            throw new IdentityProtocolException;
        }

        return new IdentityPrincipal($type, $value['id']);
    }

    private function isCanonicalUint64(string $value): bool
    {
        if (! preg_match('/\A(?:0|[1-9][0-9]{0,19})\z/D', $value)) {
            return false;
        }

        $maximum = '18446744073709551615';

        return strlen($value) < strlen($maximum) || (strlen($value) === strlen($maximum) && strcmp($value, $maximum) <= 0);
    }

    private function nullableUtcDate(mixed $value): ?DateTimeImmutable
    {
        return $value === null ? null : $this->utcDate($value);
    }

    private function utcDate(mixed $value): DateTimeImmutable
    {
        if (! is_string($value) || ! preg_match('/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\z/D', $value)) {
            throw new IdentityProtocolException;
        }

        $date = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s.v\Z', $value, new DateTimeZone('UTC'));
        if ($date === false || $date->format('Y-m-d\TH:i:s.v\Z') !== $value) {
            throw new IdentityProtocolException;
        }

        return $date;
    }

    /** @param array<mixed> $value @param list<string> $keys */
    private function hasExactKeys(array $value, array $keys): bool
    {
        $actual = array_keys($value);
        sort($actual);
        sort($keys);

        return $actual === $keys;
    }
}
