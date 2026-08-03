<?php

namespace App\Http\Middleware;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Authorization\NestAuthorizationGateway;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Closure;
use Illuminate\Contracts\Container\Container;
use Illuminate\Http\Request;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Symfony\Component\HttpFoundation\Response;

final class TrackFinancialsAuthorizationMiddleware
{
    private const LEGACY_PERMISSION = 'View Track Financials Report';

    public function __construct(
        private readonly PermissionMiddleware $legacyPermission,
        private readonly Container $container,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $mode = IdentityConfiguration::mode(config('identity.mode'));
        $enabled = config('identity.nest.runtime_authorization_enabled') === true;
        if ($mode !== IdentityMode::Nest || ! $enabled) {
            return $this->legacyPermission->handle($request, $next, self::LEGACY_PERMISSION);
        }

        try {
            $allowed = $this->container->make(NestAuthorizationGateway::class)
                ->checkTrackFinancials($request);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        }

        abort_unless($allowed, 403);

        return $next($request);
    }
}
