<?php

namespace App\NestApi;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\NestTokenStore;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

/**
 * Shared Laravel → Nest admin HTTP client for Phase 8 frontend switch.
 * Reuses NestTokenStore (session ciphertext); no second token store.
 */
final class NestAdminApiClient
{
    public function __construct(
        private readonly NestTokenStore $tokens,
        private readonly string $baseUrl,
        private readonly int $connectTimeoutMilliseconds,
        private readonly int $requestTimeoutMilliseconds,
    ) {}

    /** @return array<int|string, mixed> */
    public function get(Request $request, string $path, array $query = []): array
    {
        return $this->json($request, 'get', $path, $query, null);
    }

    /**
     * @param  list<int>  $okStatuses
     * @return array<int|string, mixed>
     */
    public function post(Request $request, string $path, array $body = [], array $okStatuses = [200, 201]): array
    {
        return $this->json($request, 'post', $path, [], $body, $okStatuses);
    }

    /**
     * @param  list<int>  $okStatuses
     * @return array<int|string, mixed>
     */
    public function put(Request $request, string $path, array $body = [], array $okStatuses = [200]): array
    {
        return $this->json($request, 'put', $path, [], $body, $okStatuses);
    }

    /**
     * @param  list<int>  $okStatuses
     * @return array<int|string, mixed>
     */
    public function delete(Request $request, string $path, array $okStatuses = [200, 204]): array
    {
        return $this->json($request, 'delete', $path, [], null, $okStatuses);
    }

    /** Authenticated bounded binary download; callers must whitelist forwarded response headers. */
    public function download(Request $request, string $path): Response
    {
        $token = $this->tokens->get($request);
        if ($token === null) {
            throw new NestAuthorizationSessionRejected;
        }

        try {
            $response = Http::accept('*/*')
                ->withoutRedirecting()
                ->connectTimeout($this->connectTimeoutMilliseconds / 1000)
                ->timeout($this->requestTimeoutMilliseconds / 1000)
                ->withToken($token, 'Bearer')
                ->get($this->baseUrl.'/'.ltrim($path, '/'));

            if ($response->status() === 401) {
                throw new NestAuthorizationSessionRejected;
            }
            if ($response->status() === 403) {
                abort(403);
            }
            if ($response->status() === 404) {
                abort(404);
            }
            if ($response->status() !== 200) {
                throw new IdentityServiceUnavailable;
            }

            return $response;
        } catch (NestAuthorizationSessionRejected $exception) {
            $this->tokens->clear($request);

            throw $exception;
        } catch (ConnectionException) {
            throw new IdentityServiceUnavailable;
        } finally {
            unset($token);
        }
    }

    /**
     * Multipart POST (e.g. exam-grades Excel import). JSON body helpers stay asJson-only.
     *
     * @param  array<string, scalar|null>  $fields
     * @param  array{name: string, filename: string, contents: string|resource, contentType?: string}  $file
     * @param  list<int>  $okStatuses
     * @return array<int|string, mixed>
     */
    public function postMultipart(Request $request, string $path, array $fields, array $file, array $okStatuses = [200, 201]): array
    {
        $token = $this->tokens->get($request);
        if ($token === null) {
            throw new NestAuthorizationSessionRejected;
        }

        try {
            $pending = Http::acceptJson()
                ->withoutRedirecting()
                ->connectTimeout($this->connectTimeoutMilliseconds / 1000)
                ->timeout($this->requestTimeoutMilliseconds / 1000)
                ->withToken($token, 'Bearer')
                ->attach(
                    $file['name'],
                    $file['contents'],
                    $file['filename'],
                    isset($file['contentType']) ? ['Content-Type' => $file['contentType']] : [],
                );

            foreach ($fields as $key => $value) {
                if ($value !== null) {
                    $pending = $pending->attach($key, (string) $value);
                }
            }

            $response = $pending->post($this->baseUrl.'/'.ltrim($path, '/'));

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

            return $this->arrayPayload($response);
        } catch (NestAuthorizationSessionRejected $exception) {
            $this->tokens->clear($request);

            throw $exception;
        } catch (ConnectionException) {
            throw new IdentityServiceUnavailable;
        } finally {
            unset($token);
        }
    }

    /**
     * @param  list<int>  $okStatuses
     * @return array<int|string, mixed>
     */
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

            return $this->arrayPayload($response);
        } catch (NestAuthorizationSessionRejected $exception) {
            $this->tokens->clear($request);

            throw $exception;
        } catch (ConnectionException) {
            throw new IdentityServiceUnavailable;
        } finally {
            unset($token);
        }
    }

    /** @return array<int|string, mixed> */
    private function arrayPayload(Response $response): array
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

        if (! is_array($payload)) {
            throw new IdentityServiceUnavailable;
        }

        return $payload;
    }
}
