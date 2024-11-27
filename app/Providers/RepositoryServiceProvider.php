<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Repositories\DBRegionsRepository;
use App\Repositories\DBBranchesRepository;
use App\Repositories\DBTypesRepository;

class RepositoryServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        $this->app->bind('RegionCrudRepository', function($app) {
            return new DBRegionsRepository();
        });
        $this->app->bind('BranchCrudRepository', function($app) {
            return new DBBranchesRepository();
        });
        $this->app->bind('TypeCrudRepository', function($app) {
            return new DBTypesRepository();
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
