<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Support\Providers\RouteServiceProvider as ServiceProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;

class RouteServiceProvider extends ServiceProvider
{
    /**
     * The path to your application's "home" route.
     *
     * Typically, users are redirected here after authentication.
     *
     * @var string
     */
    public const HOME = '/';
    public const ADMIN_PREFIX = 'admin';
    public const TEACHER_PREFIX = 'teacher';
    public const STUDENT_PREFIX = 'student';
    public const ADMIN_HOME = '/' . self::ADMIN_PREFIX . '/dashboard';
    public const TEACHER_HOME = '/' . self::TEACHER_PREFIX . '/dashboard';
    public const STUDENT_HOME = '/' . self::STUDENT_PREFIX . '/dashboard';

    /**
     * Define your route model bindings, pattern filters, and other route configuration.
     */
    public function boot(): void
    {
        $this->configureRateLimiting();

        $this->routes(function () {
            Route::middleware('api')
                ->prefix('api')
                ->group(base_path('routes/api.php'));

            Route::middleware('web')
                ->prefix(self::ADMIN_PREFIX)
                ->name(self::ADMIN_PREFIX . '.')
                ->namespace('App\Http\Controllers\Admin')
                ->group(base_path('routes/admin.php'));

            Route::middleware('web')
                ->prefix(self::TEACHER_PREFIX)
                ->name(self::TEACHER_PREFIX . '.')
                ->namespace('App\Http\Controllers\Admin')
                ->group(base_path('routes/teacher.php'));

            Route::middleware('web')
                ->prefix(self::STUDENT_PREFIX)
                ->name(self::STUDENT_PREFIX . '.')
                ->namespace('App\Http\Controllers\Admin')
                ->group(base_path('routes/student.php'));

            Route::middleware('web')
                ->group(base_path('routes/web.php'));
        });
    }

    /**
     * Configure the rate limiters for the application.
     */
    protected function configureRateLimiting(): void
    {
        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });
    }
}
