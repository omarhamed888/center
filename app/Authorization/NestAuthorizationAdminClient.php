<?php

namespace App\Authorization;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\NestTokenStore;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

final class NestAuthorizationAdminClient
{
    public function __construct(
        private readonly NestTokenStore $tokens,
        private readonly string $baseUrl,
        private readonly int $connectTimeoutMilliseconds,
        private readonly int $requestTimeoutMilliseconds,
    ) {}

    /** @return array<string, mixed> */
    public function get(Request $request, string $path, array $query = []): array
    {
        return $this->json($request, 'get', $path, $query, null);
    }

    /** @return array<string, mixed>|null */
    public function command(Request $request, string $command, array $body): ?array
    {
        $this->json($request, 'post', 'authorization/commands/'.$command, [], $body, [204]);

        return null;
    }

    /** @param list<int> $okStatuses */
    private function json(
        Request $request,
        string $method,
        string $path,
        array $query,
        ?array $body,
        array $okStatuses = [200],
    ): array {
        $token = $this->tokens->get($request);
        if ($token === null) {
            throw new NestAuthorizationSessionRejected;
        }

        try {
            $pending = Http::acceptJson()
                ->asJson()
                ->withoutRedirecting()
                ->connectTimeout($this->connectTimeoutMilliseconds / 1000)
                ->timeout($this->requestTimeoutMilliseconds / 1000)
                ->withToken($token, 'Bearer');

            $url = $this->baseUrl.'/'.ltrim($path, '/');
            $response = $body === null
                ? $pending->{$method}($url, $query)
                : $pending->{$method}($url, $body);

            if ($response->status() === 401) {
                throw new NestAuthorizationSessionRejected;
            }
            if ($response->status() === 403) {
                abort(403);
            }
            if (! in_array($response->status(), $okStatuses, true)) {
                if ($response->status() === 404) {
                    abort(404);
                }
                if ($response->status() === 409) {
                    abort(409, 'Conflict.');
                }
                throw new IdentityServiceUnavailable;
            }
            if ($response->status() === 204) {
                return [];
            }

            return $this->objectPayload($response);
        } catch (NestAuthorizationSessionRejected $exception) {
            $this->tokens->clear($request);

            throw $exception;
        } catch (ConnectionException) {
            throw new IdentityServiceUnavailable;
        } finally {
            unset($token);
        }
    }

    /** @return array<string, mixed> */
    private function objectPayload(Response $response): array
    {
        $contentType = strtolower((string) $response->header('Content-Type'));
        if (! str_starts_with($contentType, 'application/json')) {
            throw new IdentityServiceUnavailable;
        }

        try {
            $payload = json_decode($response->body(), true, 16, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new IdentityServiceUnavailable;
        }

        if (! is_array($payload) || array_is_list($payload)) {
            throw new IdentityServiceUnavailable;
        }

        return $payload;
    }
}
