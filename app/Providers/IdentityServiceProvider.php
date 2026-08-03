<?php

namespace App\Providers;

use App\Authorization\NestAuthorizationAdminClient;
use App\Authorization\NestAuthorizationGateway;
use App\Authorization\NestAuthorizationResponseDecoder;
use App\Auth\NestSessionGuard;
use App\Contracts\IdentityGateway;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use App\Identity\IdentityType;
use App\Identity\LegacyIdentityGateway;
use App\Identity\LocalIdentityProfileResolver;
use App\Identity\NestIdentityGateway;
use App\Identity\NestResponseDecoder;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\ServiceProvider;

final class IdentityServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $mode = IdentityConfiguration::mode(config('identity.mode'));
        IdentityConfiguration::assertSessionDriver($mode, (string) config('session.driver'), $this->app->environment('testing'));
        $baseUrl = $mode === IdentityMode::Nest ? IdentityConfiguration::nestBaseUrl(config('identity.nest.base_url')) : null;
        $connectTimeout = $mode === IdentityMode::Nest
            ? IdentityConfiguration::timeoutMilliseconds(config('identity.nest.connect_timeout_ms'), 'NEST_IDENTITY_CONNECT_TIMEOUT_MS')
            : 0;
        $requestTimeout = $mode === IdentityMode::Nest
            ? IdentityConfiguration::timeoutMilliseconds(config('identity.nest.request_timeout_ms'), 'NEST_IDENTITY_REQUEST_TIMEOUT_MS')
            : 0;

        $driver = $mode === IdentityMode::Nest ? 'nest-session' : 'session';
        foreach (['admin', 'teacher', 'student'] as $guard) {
            config(["auth.guards.{$guard}.driver" => $driver]);
        }

        $this->app->singleton(LocalIdentityProfileResolver::class);
        $this->app->singleton(NestResponseDecoder::class);
        $this->app->singleton(NestAuthorizationResponseDecoder::class);
        if ($mode === IdentityMode::Nest) {
            $this->app->singleton(NestAdminApiClient::class, fn ($app) => new NestAdminApiClient(
                $app->make(NestTokenStore::class),
                $baseUrl,
                $connectTimeout,
                $requestTimeout,
            ));
        }
        if ($mode === IdentityMode::Nest && config('identity.nest.runtime_authorization_enabled') === true) {
            $this->app->singleton(NestAuthorizationGateway::class, fn ($app) => new NestAuthorizationGateway(
                $app->make(NestTokenStore::class),
                $app->make(NestAuthorizationResponseDecoder::class),
                $baseUrl,
                $connectTimeout,
                $requestTimeout,
            ));
            $this->app->singleton(NestAuthorizationAdminClient::class, fn ($app) => new NestAuthorizationAdminClient(
                $app->make(NestTokenStore::class),
                $baseUrl,
                $connectTimeout,
                $requestTimeout,
            ));
        }
        $this->app->bind(IdentityGateway::class, function ($app) use ($mode, $baseUrl, $connectTimeout, $requestTimeout) {
            if ($mode === IdentityMode::Legacy) {
                return $app->make(LegacyIdentityGateway::class);
            }

            return new NestIdentityGateway(
                $app->make(NestTokenStore::class),
                $app->make(NestResponseDecoder::class),
                $app->make(LocalIdentityProfileResolver::class),
                $baseUrl,
                $connectTimeout,
                $requestTimeout,
            );
        });
    }

    public function boot(): void
    {
        Auth::extend('nest-session', function ($app, string $name) {
            $guard = new NestSessionGuard(
                IdentityType::fromGuard($name),
                $app->make(IdentityGateway::class),
                $app->make(LocalIdentityProfileResolver::class),
                $app['request'],
            );
            $app->refresh('request', $guard, 'setRequest');

            return $guard;
        });
    }
}
