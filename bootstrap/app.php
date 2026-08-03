<?php

use App\Identity\Exceptions\IdentityServiceUnavailable;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->alias([
            'guest' => \App\Http\Middleware\RedirectIfAuthenticated::class,
            'auth' => \App\Http\Middleware\Authenticate::class,
            'identity.password.confirm' => \App\Http\Middleware\IdentityPasswordConfirmationMiddleware::class,
            'authorization.track-financials' => \App\Http\Middleware\TrackFinancialsAuthorizationMiddleware::class,
            'LocaleMiddleware' => \App\Http\Middleware\LocaleMiddleware::class,
            'role' => \Spatie\Permission\Middleware\RoleMiddleware::class,
            'permission' => \Spatie\Permission\Middleware\PermissionMiddleware::class,
            'role_or_permission' => \Spatie\Permission\Middleware\RoleOrPermissionMiddleware::class,
            'Excel' => Maatwebsite\Excel\Facades\Excel::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->render(function (IdentityServiceUnavailable $exception, Request $request) {
            return $request->expectsJson()
                ? response()->json(['message' => 'Service unavailable.'], 503)
                : response()->view('errors.503', [], 503);
        });
    })->create();
