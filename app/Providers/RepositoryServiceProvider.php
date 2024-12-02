<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Repositories\DBDepartmentsRepository;

class RepositoryServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        $this->app->bind('DepartmentCrudRepository', function($app) {
            return new DBDepartmentsRepository();
        });
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        //
    }
}
