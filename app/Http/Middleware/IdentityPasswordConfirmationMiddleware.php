<?php

namespace App\Http\Middleware;

use App\Auth\NestSessionGuard;
use App\Identity\IdentityMode;
use Closure;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Contracts\Auth\Factory as AuthFactory;
use Illuminate\Contracts\Routing\ResponseFactory;
use Illuminate\Contracts\Routing\UrlGenerator;

final class IdentityPasswordConfirmationMiddleware
{
    public function __construct(
        private readonly AuthFactory $auth,
        private readonly ResponseFactory $responses,
        private readonly UrlGenerator $urls,
    ) {}

    public function handle($request, Closure $next, $redirectToRoute = null, $passwordTimeoutSeconds = null)
    {
        if (config('identity.mode') === IdentityMode::Legacy->value) {
            return (new RequirePassword($this->responses, $this->urls, config('auth.password_timeout')))
                ->handle($request, $next, $redirectToRoute, $passwordTimeoutSeconds);
        }

        $guard = $this->auth->guard((string) config('auth.defaults.guard'));
        $session = $guard instanceof NestSessionGuard ? $guard->identitySession() : null;
        $ttl = (int) config('identity.nest.password_confirmation_ttl_seconds', 10800);
        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        if ($session === null || ! $session->hasFreshPasswordConfirmation($now, $ttl)) {
            if ($request->expectsJson()) {
                return $this->responses->json(['message' => 'Password confirmation required.'], 423);
            }

            return $this->responses->redirectGuest($this->urls->route($redirectToRoute ?: 'password.confirm'));
        }

        return $next($request);
    }
}
