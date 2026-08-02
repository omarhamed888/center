<?php

namespace App\Identity;

use App\Contracts\IdentityGateway;
use App\Identity\Exceptions\IdentityAuthenticationFailed;
use App\Identity\Exceptions\IdentityProtocolException;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

final class NestIdentityGateway implements IdentityGateway
{
    private const PASSWORD_CONFIRMATION_TTL_SECONDS = 10800;

    private const REQUEST_CACHE_KEY = 'identity.nest.authenticated_session';

    public function __construct(
        private readonly NestTokenStore $tokens,
        private readonly NestResponseDecoder $decoder,
        private readonly LocalIdentityProfileResolver $profiles,
        private readonly string $baseUrl,
        private readonly int $connectTimeoutMilliseconds,
        private readonly int $requestTimeoutMilliseconds,
    ) {}

    public function mode(): IdentityMode
    {
        return IdentityMode::Nest;
    }

    public function login(Request $request): IdentityLoginResult
    {
        $response = $this->send('POST', '/auth/login', null, [
            'identifier' => (string) $request->input('code'),
            'password' => (string) $request->input('password'),
            'remember' => false,
        ]);
        if ($response->status() === 401) {
            throw new IdentityAuthenticationFailed;
        }
        if ($response->status() !== 201) {
            throw new IdentityServiceUnavailable;
        }

        $login = $this->decoder->login($response);
        $token = $login['token'];
        try {
            $meResponse = $this->send('GET', '/auth/me', $token);
            if ($meResponse->status() === 401) {
                throw new IdentityAuthenticationFailed;
            }
            if ($meResponse->status() !== 200) {
                throw new IdentityServiceUnavailable;
            }

            $session = $this->decoder->me($meResponse);
            if ($session->principal != $login['principal']) {
                throw new IdentityProtocolException;
            }
            if ($this->profiles->resolve($session->principal) === null) {
                throw new IdentityAuthenticationFailed;
            }

            $request->session()->regenerate(true);
            $this->tokens->put($request, $token);
            $request->attributes->set(self::REQUEST_CACHE_KEY, $session);

            return new IdentityLoginResult($session->principal->type, IdentityMode::Nest);
        } catch (IdentityAuthenticationFailed|IdentityServiceUnavailable $exception) {
            $this->compensateLogout($token);

            throw $exception;
        } finally {
            unset($token, $login);
        }
    }

    public function current(Request $request): ?IdentitySession
    {
        if ($request->attributes->has(self::REQUEST_CACHE_KEY)) {
            $cached = $request->attributes->get(self::REQUEST_CACHE_KEY);

            return $cached instanceof IdentitySession ? $cached : null;
        }

        $token = $this->tokens->get($request);
        if ($token === null) {
            $request->attributes->set(self::REQUEST_CACHE_KEY, null);

            return null;
        }

        try {
            $response = $this->send('GET', '/auth/me', $token);
            if ($response->status() === 401) {
                $this->tokens->clear($request);
                $request->attributes->set(self::REQUEST_CACHE_KEY, null);

                return null;
            }
            if ($response->status() !== 200) {
                throw new IdentityServiceUnavailable;
            }

            $session = $this->decoder->me($response);
            $request->attributes->set(self::REQUEST_CACHE_KEY, $session);

            return $session;
        } finally {
            unset($token);
        }
    }

    public function confirmPassword(Request $request, string $password): IdentitySession
    {
        $token = $this->tokens->get($request);
        if ($token === null) {
            throw new IdentityAuthenticationFailed;
        }

        try {
            $response = $this->send('POST', '/auth/password/confirm', $token, ['password' => $password]);
            if ($response->status() === 401) {
                throw new IdentityAuthenticationFailed;
            }
            if ($response->status() !== 201) {
                throw new IdentityServiceUnavailable;
            }
            $confirmedAt = $this->decoder->confirmation($response);
            $request->attributes->remove(self::REQUEST_CACHE_KEY);
            $session = $this->current($request);
            $now = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
            if ($session === null
                || $session->confirmedAt === null
                || $session->confirmedAt > $now
                || ! $session->hasFreshPasswordConfirmation($now, self::PASSWORD_CONFIRMATION_TTL_SECONDS)
                || $session->confirmedAt->getTimestamp() !== $confirmedAt->getTimestamp()) {
                throw new IdentityProtocolException;
            }

            return $session;
        } finally {
            unset($token);
        }
    }

    public function logout(Request $request): void
    {
        $token = $this->tokens->get($request);
        try {
            if ($token === null) {
                return;
            }
            $response = $this->send('POST', '/auth/logout', $token);
            if ($response->status() !== 204 || $response->body() !== '') {
                throw new IdentityServiceUnavailable;
            }
        } finally {
            $this->tokens->clear($request);
            $request->attributes->remove(self::REQUEST_CACHE_KEY);
            unset($token);
        }
    }

    private function send(string $method, string $endpoint, ?string $token, array $payload = []): Response
    {
        $request = Http::acceptJson()
            ->asJson()
            ->withoutRedirecting()
            ->connectTimeout($this->connectTimeoutMilliseconds / 1000)
            ->timeout($this->requestTimeoutMilliseconds / 1000);
        if ($token !== null) {
            $request = $request->withToken($token, 'Bearer');
        }

        try {
            return match ($method) {
                'GET' => $request->get($this->baseUrl.$endpoint),
                'POST' => $request->post($this->baseUrl.$endpoint, $payload),
                default => throw new IdentityProtocolException,
            };
        } catch (ConnectionException) {
            throw new IdentityServiceUnavailable;
        }
    }

    private function compensateLogout(string $token): void
    {
        try {
            $this->send('POST', '/auth/logout', $token);
        } catch (IdentityServiceUnavailable) {
            // Best effort only: preserve the original controlled failure.
        }
    }
}
