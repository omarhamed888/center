<?php

namespace App\Authorization;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\NestTokenStore;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

final class NestAuthorizationGateway
{
    public function __construct(
        private readonly NestTokenStore $tokens,
        private readonly NestAuthorizationResponseDecoder $decoder,
        private readonly string $baseUrl,
        private readonly int $connectTimeoutMilliseconds,
        private readonly int $requestTimeoutMilliseconds,
    ) {}

    public function checkTrackFinancials(Request $request): bool
    {
        $token = $this->tokens->get($request);
        if ($token === null) {
            throw new NestAuthorizationSessionRejected;
        }

        try {
            $response = Http::acceptJson()
                ->asJson()
                ->withoutRedirecting()
                ->connectTimeout($this->connectTimeoutMilliseconds / 1000)
                ->timeout($this->requestTimeoutMilliseconds / 1000)
                ->withToken($token, 'Bearer')
                ->post($this->baseUrl.'/authorization/check', [
                    'resourceKey' => 'reports.track-financials',
                    'actionKey' => 'view',
                ]);

            return $this->decoder->decision($response);
        } catch (NestAuthorizationSessionRejected $exception) {
            $this->tokens->clear($request);

            throw $exception;
        } catch (ConnectionException) {
            throw new IdentityServiceUnavailable;
        } finally {
            unset($token);
        }
    }
}
